#include "shaadi/arranger.hpp"

#include <algorithm>
#include <cmath>
#include <random>

namespace shaadi::arranger {

namespace {
constexpr double kPi = 3.14159265358979323846;

bool is_position_valid(const geometry::VenueSpec& venue,
                       const geometry::Polygon& area,
                       const geometry::TableSpec& cand,
                       const std::vector<geometry::TableSpec>& placed,
                       double boundary_clearance_cm) {
    double foot_r = std::max(cand.width_cm, cand.length_cm) * 0.5 + 35.0;
    double full_r = foot_r + boundary_clearance_cm * 0.35;

    if (cand.x_cm - full_r < 0 || cand.y_cm - full_r < 0 ||
        cand.x_cm + full_r > venue.width_cm || cand.y_cm + full_r > venue.length_cm) {
        return false;
    }

    if (!area.empty() && !geometry::circle_inside_polygon({cand.x_cm, cand.y_cm}, foot_r, area)) {
        return false;
    }

    for (const auto& b : venue.boundaries) {
        if (b.is_hidden) continue;
        if ((b.boundary_type == "restricted" || b.boundary_type == "walkway") &&
            geometry::circle_intersects_polygon({cand.x_cm, cand.y_cm}, foot_r, b.poly)) {
            return false;
        }
    }

    for (const auto& obs : venue.obstacles) {
        if (obs.is_hidden || !obs.is_obstacle) continue;
        if (obs.is_circle) {
            if (std::hypot(cand.x_cm - obs.x_cm, cand.y_cm - obs.y_cm) < foot_r + obs.width_cm * 0.5) {
                return false;
            }
        } else {
            geometry::OBB box{{obs.x_cm, obs.y_cm}, obs.width_cm * 0.5, obs.length_cm * 0.5, obs.rotation_deg};
            if (geometry::circle_intersects_obb({cand.x_cm, cand.y_cm}, foot_r, box)) {
                return false;
            }
        }
    }

    for (const auto& other : placed) {
        double other_r = std::max(other.width_cm, other.length_cm) * 0.5 + 35.0;
        double min_dist = foot_r + other_r + std::min(cand.min_clearance_cm, other.min_clearance_cm) * 0.55;
        if (std::hypot(cand.x_cm - other.x_cm, cand.y_cm - other.y_cm) < min_dist) {
            return false;
        }
    }
    return true;
}

geometry::Polygon resolve_target_area(const geometry::VenueSpec& venue, const ArrangeRequest& req) {
    if (!req.target_area.empty()) return req.target_area;
    for (const auto& b : venue.boundaries) {
        if (!b.is_hidden && b.boundary_type == "usable" && !b.poly.empty()) {
            return b.poly;
        }
    }
    return {{{0, 0}, {venue.width_cm, 0}, {venue.width_cm, venue.length_cm}, {0, venue.length_cm}}};
}

void compute_bounds(const geometry::Polygon& area, double& min_x, double& max_x, double& min_y, double& max_y) {
    min_x = 1e9; max_x = -1e9; min_y = 1e9; max_y = -1e9;
    for (const auto& p : area.vertices) {
        min_x = std::min(min_x, p.x);
        max_x = std::max(max_x, p.x);
        min_y = std::min(min_y, p.y);
        max_y = std::max(max_y, p.y);
    }
}

ArrangeCandidate score_candidate(const std::string& name,
                                 const geometry::VenueSpec& venue,
                                 const std::vector<geometry::TableSpec>& locked,
                                 const std::vector<geometry::TableSpec>& newly_placed,
                                 int desired_tables) {
    ArrangeCandidate out;
    out.pattern_name = name;
    out.tables = locked;
    out.tables.insert(out.tables.end(), newly_placed.begin(), newly_placed.end());

    for (const auto& t : out.tables) {
        out.total_capacity += t.capacity;
        auto ch = geometry::generate_chairs_for_table(t);
        out.chairs.insert(out.chairs.end(), ch.begin(), ch.end());
    }

    // Comfort score based on average nearest-neighbor clearance
    double total_nn = 0.0;
    int nn_count = 0;
    for (size_t i = 0; i < newly_placed.size(); ++i) {
        double best = 1e9;
        for (size_t j = 0; j < out.tables.size(); ++j) {
            if (out.tables[j].id == newly_placed[i].id) continue;
            double d = std::hypot(newly_placed[i].x_cm - out.tables[j].x_cm,
                                  newly_placed[i].y_cm - out.tables[j].y_cm);
            best = std::min(best, d);
        }
        if (best < 1e8) {
            total_nn += std::min(1.0, best / (newly_placed[i].width_cm + newly_placed[i].min_clearance_cm + 90.0));
            nn_count++;
        }
    }
    out.comfort_score = nn_count > 0 ? (total_nn / nn_count) * 100.0 : 85.0;

    // Symmetry score around venue X-axis center
    double mid_x = venue.width_cm * 0.5;
    double sym_acc = 0.0;
    for (const auto& t : newly_placed) {
        double mirror_x = 2.0 * mid_x - t.x_cm;
        double best = 1e9;
        for (const auto& o : newly_placed) {
            best = std::min(best, std::hypot(mirror_x - o.x_cm, t.y_cm - o.y_cm));
        }
        sym_acc += std::max(0.0, 1.0 - best / 300.0);
    }
    out.symmetry_score = newly_placed.empty() ? 0.0 : (sym_acc / newly_placed.size()) * 100.0;

    double target_ratio = desired_tables > 0
                              ? std::min(1.0, static_cast<double>(newly_placed.size()) / desired_tables)
                              : (newly_placed.empty() ? 0.0 : 1.0);
    out.utilization_score = target_ratio * 100.0;
    out.overall_score = 0.45 * out.utilization_score + 0.30 * out.comfort_score + 0.25 * out.symmetry_score;
    return out;
}

std::vector<geometry::TableSpec> generate_grid(const geometry::VenueSpec& venue,
                                               const geometry::Polygon& area,
                                               const std::vector<geometry::TableSpec>& locked,
                                               const ArrangeRequest& req,
                                               int max_tables,
                                               bool staggered) {
    double min_x, max_x, min_y, max_y;
    compute_bounds(area, min_x, max_x, min_y, max_y);

    double step_x = req.table_width_cm + 70.0 + req.table_spacing_cm * 0.65;
    double step_y = req.table_length_cm + 70.0 + req.table_spacing_cm * 0.65;
    double pad = std::max(req.table_width_cm, req.table_length_cm) * 0.5 + 45.0;

    std::vector<geometry::TableSpec> placed;
    std::vector<geometry::TableSpec> all = locked;
    int row = 0;
    for (double y = min_y + pad; y <= max_y - pad && static_cast<int>(placed.size()) < max_tables; y += step_y, ++row) {
        double x_off = (staggered && (row % 2 == 1)) ? step_x * 0.5 : 0.0;
        for (double x = min_x + pad + x_off; x <= max_x - pad && static_cast<int>(placed.size()) < max_tables; x += step_x) {
            geometry::TableSpec t;
            t.id = "arr_" + std::to_string(placed.size() + 1);
            t.name = "Table " + std::to_string(locked.size() + placed.size() + 1);
            t.shape = req.shape;
            t.x_cm = x;
            t.y_cm = y;
            t.width_cm = req.table_width_cm;
            t.length_cm = req.table_length_cm;
            t.capacity = req.capacity_per_table;
            t.chair_spacing_cm = req.chair_spacing_cm;
            t.min_clearance_cm = req.table_spacing_cm;
            t.zone_id = req.zone_id;
            if (is_position_valid(venue, area, t, all, req.boundary_clearance_cm)) {
                placed.push_back(t);
                all.push_back(t);
            }
        }
    }
    return placed;
}

std::vector<geometry::TableSpec> generate_circular(const geometry::VenueSpec& venue,
                                                   const geometry::Polygon& area,
                                                   const std::vector<geometry::TableSpec>& locked,
                                                   const ArrangeRequest& req,
                                                   int max_tables) {
    double min_x, max_x, min_y, max_y;
    compute_bounds(area, min_x, max_x, min_y, max_y);
    double cx = (min_x + max_x) * 0.5;
    double cy = (min_y + max_y) * 0.5;
    double max_r = std::min(max_x - min_x, max_y - min_y) * 0.45;
    double ring_step = std::max(req.table_width_cm, req.table_length_cm) + 75.0 + req.table_spacing_cm * 0.6;

    std::vector<geometry::TableSpec> placed;
    std::vector<geometry::TableSpec> all = locked;
    for (double r = ring_step * 0.8; r <= max_r && static_cast<int>(placed.size()) < max_tables; r += ring_step) {
        int slots = std::max(4, static_cast<int>(std::floor((2.0 * kPi * r) / ring_step)));
        for (int k = 0; k < slots && static_cast<int>(placed.size()) < max_tables; ++k) {
            double ang = (2.0 * kPi * k) / slots;
            geometry::TableSpec t;
            t.id = "arr_" + std::to_string(placed.size() + 1);
            t.name = "Table " + std::to_string(locked.size() + placed.size() + 1);
            t.shape = req.shape;
            t.x_cm = cx + r * std::cos(ang);
            t.y_cm = cy + r * std::sin(ang);
            t.width_cm = req.table_width_cm;
            t.length_cm = req.table_length_cm;
            t.capacity = req.capacity_per_table;
            t.chair_spacing_cm = req.chair_spacing_cm;
            t.min_clearance_cm = req.table_spacing_cm;
            t.zone_id = req.zone_id;
            if (is_position_valid(venue, area, t, all, req.boundary_clearance_cm)) {
                placed.push_back(t);
                all.push_back(t);
            }
        }
    }
    return placed;
}

std::vector<geometry::TableSpec> generate_symmetrical(const geometry::VenueSpec& venue,
                                                      const geometry::Polygon& area,
                                                      const std::vector<geometry::TableSpec>& locked,
                                                      const ArrangeRequest& req,
                                                      int max_tables) {
    double min_x, max_x, min_y, max_y;
    compute_bounds(area, min_x, max_x, min_y, max_y);
    double mid_x = (min_x + max_x) * 0.5;
    double step_x = req.table_width_cm + 75.0 + req.table_spacing_cm * 0.65;
    double step_y = req.table_length_cm + 75.0 + req.table_spacing_cm * 0.65;
    double pad = std::max(req.table_width_cm, req.table_length_cm) * 0.5 + 45.0;

    std::vector<geometry::TableSpec> placed;
    std::vector<geometry::TableSpec> all = locked;
    for (double y = min_y + pad; y <= max_y - pad && static_cast<int>(placed.size()) < max_tables; y += step_y) {
        for (double dx = req.walkway_width_cm * 0.5 + pad;
             mid_x + dx <= max_x - pad && static_cast<int>(placed.size()) < max_tables;
             dx += step_x) {
            for (int side : {-1, 1}) {
                if (static_cast<int>(placed.size()) >= max_tables) break;
                geometry::TableSpec t;
                t.id = "arr_" + std::to_string(placed.size() + 1);
                t.name = "Table " + std::to_string(locked.size() + placed.size() + 1);
                t.shape = req.shape;
                t.x_cm = mid_x + side * dx;
                t.y_cm = y;
                t.width_cm = req.table_width_cm;
                t.length_cm = req.table_length_cm;
                t.capacity = req.capacity_per_table;
                t.chair_spacing_cm = req.chair_spacing_cm;
                t.min_clearance_cm = req.table_spacing_cm;
                t.zone_id = req.zone_id;
                if (is_position_valid(venue, area, t, all, req.boundary_clearance_cm)) {
                    placed.push_back(t);
                    all.push_back(t);
                }
            }
        }
    }
    return placed;
}

} // namespace

ArrangeResult arrange_tables(const geometry::VenueSpec& venue,
                             const std::vector<geometry::TableSpec>& locked_tables,
                             const ArrangeRequest& req) {
    ArrangeResult result;
    geometry::Polygon area = resolve_target_area(venue, req);

    int desired_tables = req.requested_tables;
    if (desired_tables <= 0 && req.target_guest_capacity > 0) {
        desired_tables = (req.target_guest_capacity + req.capacity_per_table - 1) / std::max(1, req.capacity_per_table);
    }
    if (desired_tables <= 0) desired_tables = 16;

    auto grid_pts = generate_grid(venue, area, locked_tables, req, desired_tables, false);
    auto stag_pts = generate_grid(venue, area, locked_tables, req, desired_tables, true);
    auto circ_pts = generate_circular(venue, area, locked_tables, req, desired_tables);
    auto sym_pts = generate_symmetrical(venue, area, locked_tables, req, desired_tables);

    result.alternatives.push_back(score_candidate("grid", venue, locked_tables, grid_pts, desired_tables));
    result.alternatives.push_back(score_candidate("clustered", venue, locked_tables, stag_pts, desired_tables));
    result.alternatives.push_back(score_candidate("circular", venue, locked_tables, circ_pts, desired_tables));
    result.alternatives.push_back(score_candidate("symmetrical", venue, locked_tables, sym_pts, desired_tables));

    // Sort alternatives by overall_score descending
    std::sort(result.alternatives.begin(), result.alternatives.end(),
              [](const ArrangeCandidate& a, const ArrangeCandidate& b) {
                  return a.overall_score > b.overall_score;
              });

    if (result.alternatives.empty() || result.alternatives.front().tables.size() == locked_tables.size()) {
        result.diagnostics = "No valid table positions found within usable area and clearances.";
    } else {
        result.diagnostics = "Generated " + std::to_string(result.alternatives.size()) + " scored layout alternatives.";
    }
    return result;
}

} // namespace shaadi::arranger
