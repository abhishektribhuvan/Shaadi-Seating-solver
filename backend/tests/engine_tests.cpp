#include "shaadi/arranger.hpp"
#include "shaadi/geometry.hpp"
#include "shaadi/optimizer.hpp"

#include <cassert>
#include <iostream>

using namespace shaadi::geometry;
using namespace shaadi::arranger;
using namespace shaadi::optimizer;

void test_geometry() {
    Polygon sq{{{0, 0}, {1000, 0}, {1000, 1000}, {0, 1000}}};
    assert(point_in_polygon({500, 500}, sq));
    assert(!point_in_polygon({1200, 500}, sq));
    assert(circle_inside_polygon({500, 500}, 100, sq));
    assert(!circle_inside_polygon({40, 500}, 100, sq));

    OBB a{{100, 100}, 50, 50, 0};
    OBB b{{170, 100}, 50, 50, 45};
    OBB c{{300, 300}, 50, 50, 0};
    assert(obb_intersects_obb(a, b));
    assert(!obb_intersects_obb(a, c));

    TableSpec t;
    t.id = "t1";
    t.name = "Table 1";
    t.shape = TableShape::Round;
    t.x_cm = 500;
    t.y_cm = 500;
    t.capacity = 8;
    auto chairs = generate_chairs_for_table(t);
    assert(chairs.size() == 8);

    std::cout << "[PASS] test_geometry\n";
}

void test_arranger() {
    VenueSpec venue;
    venue.width_cm = 2400;
    venue.length_cm = 1800;
    venue.obstacles.push_back({"stage", "Stage", 1200, 150, 600, 220, 0, false, true, false});

    TableSpec locked;
    locked.id = "locked_1";
    locked.name = "VIP Locked";
    locked.x_cm = 400;
    locked.y_cm = 400;
    locked.capacity = 8;
    locked.is_locked = true;

    ArrangeRequest req;
    req.requested_tables = 10;
    req.capacity_per_table = 8;

    auto res = arrange_tables(venue, {locked}, req);
    assert(!res.alternatives.empty());
    assert(res.alternatives.front().tables.size() > 1);
    // Locked table preserved
    assert(res.alternatives.front().tables.front().id == "locked_1");

    std::cout << "[PASS] test_arranger (best pattern=" << res.alternatives.front().pattern_name
              << ", tables=" << res.alternatives.front().tables.size() << ")\n";
}

void test_optimizer_and_impossibility() {
    // 1. Impossibility test: must sit together AND must not share table
    OptimizeRequest bad;
    bad.tables = {{"t1", "T1", TableShape::Round, 500, 500, 150, 150, 0, 8}};
    bad.chairs = generate_chairs_for_table(bad.tables[0]);
    bad.guests = {{"g1", "Aarav", "f1"}, {"g2", "Rohan", "f2"}};
    bad.relationships = {
        {"r1", "guest", "g1", "guest", "g2", RelType::MustSitTogether, true, 1.0},
        {"r2", "guest", "g1", "guest", "g2", RelType::MustNotShareTable, true, 1.0},
    };
    auto bad_res = optimize_seating(bad);
    assert(!bad_res.feasible);
    assert(!bad_res.diagnostics.empty());

    // 2. 400-guest, 50-table scale test
    OptimizeRequest big;
    for (int i = 0; i < 50; ++i) {
        TableSpec t;
        t.id = "t_" + std::to_string(i);
        t.name = "Table " + std::to_string(i + 1);
        t.x_cm = 200 + (i % 10) * 200;
        t.y_cm = 200 + (i / 10) * 250;
        t.capacity = 8;
        t.is_accessible = (i < 5);
        big.tables.push_back(t);
        auto ch = generate_chairs_for_table(t);
        big.chairs.insert(big.chairs.end(), ch.begin(), ch.end());
    }
    for (int g = 0; g < 400; ++g) {
        GuestSpec gs;
        gs.id = "g_" + std::to_string(g);
        gs.full_name = "Guest " + std::to_string(g);
        gs.family_id = "fam_" + std::to_string(g / 4);
        gs.needs_wheelchair = (g < 4);
        big.guests.push_back(gs);
    }
    auto big_res = optimize_seating(big);
    assert(big_res.feasible);
    assert(big_res.assignments.size() == 400);

    // 3. Incremental reoptimization: add 5 guests, keep churn minimal
    big.existing_assignments = big_res.assignments;
    big.incremental_mode = true;
    // Add 1 extra table for the 5 new guests
    TableSpec extra;
    extra.id = "t_extra";
    extra.name = "Extra Table";
    extra.x_cm = 2200;
    extra.y_cm = 1500;
    extra.capacity = 8;
    big.tables.push_back(extra);
    auto ech = generate_chairs_for_table(extra);
    big.chairs.insert(big.chairs.end(), ech.begin(), ech.end());
    for (int k = 0; k < 5; ++k) {
        big.guests.push_back({"g_new_" + std::to_string(k), "New Guest", "fam_new"});
    }
    auto inc_res = optimize_seating(big);
    assert(inc_res.feasible);
    assert(inc_res.assignments.size() == 405);
    assert(inc_res.changed_assignments <= 10);

    std::cout << "[PASS] test_optimizer_and_impossibility (400+5 guests, churn="
              << inc_res.changed_assignments << ")\n";
}

int main() {
    test_geometry();
    test_arranger();
    test_optimizer_and_impossibility();
    std::cout << "All C++20 engine tests passed!\n";
    return 0;
}
