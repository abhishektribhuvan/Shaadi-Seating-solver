#include "shaadi/optimizer.hpp"

#include <algorithm>
#include <cmath>
#include <numeric>
#include <random>
#include <unordered_set>

namespace shaadi::optimizer {

namespace {

class DSU {
public:
    explicit DSU(size_t n) : parent(n), sz(n, 1) {
        std::iota(parent.begin(), parent.end(), 0);
    }
    size_t find(size_t x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
    void unite(size_t a, size_t b) {
        a = find(a);
        b = find(b);
        if (a == b) return;
        if (sz[a] < sz[b]) std::swap(a, b);
        parent[b] = a;
        sz[a] += sz[b];
    }
private:
    std::vector<size_t> parent;
    std::vector<size_t> sz;
};

std::vector<size_t> expand_entity(const std::string& type,
                                  const std::string& id,
                                  const std::vector<GuestSpec>& guests,
                                  const std::unordered_map<std::string, size_t>& guest_idx) {
    std::vector<size_t> out;
    if (type == "guest") {
        auto it = guest_idx.find(id);
        if (it != guest_idx.end()) out.push_back(it->second);
    } else if (type == "family") {
        for (size_t i = 0; i < guests.size(); ++i) {
            if (guests[i].family_id == id) out.push_back(i);
        }
    } else if (type == "group") {
        for (size_t i = 0; i < guests.size(); ++i) {
            if (std::find(guests[i].group_ids.begin(), guests[i].group_ids.end(), id) != guests[i].group_ids.end()) {
                out.push_back(i);
            }
        }
    }
    return out;
}

} // namespace

std::vector<ConstraintViolation> validate_seating(const OptimizeRequest& req,
                                                  const std::vector<AssignmentSpec>& assignments) {
    std::vector<ConstraintViolation> violations;
    std::unordered_map<std::string, size_t> guest_idx;
    for (size_t i = 0; i < req.guests.size(); ++i) guest_idx[req.guests[i].id] = i;

    std::unordered_map<std::string, const geometry::TableSpec*> table_map;
    for (const auto& t : req.tables) table_map[t.id] = &t;

    std::unordered_map<std::string, const geometry::ChairSpec*> chair_map;
    for (const auto& c : req.chairs) chair_map[c.id] = &c;

    std::unordered_map<std::string, std::string> guest_table;
    std::unordered_map<std::string, std::string> guest_chair;
    std::unordered_map<std::string, int> chair_counts;
    std::unordered_map<std::string, int> table_counts;

    for (const auto& a : assignments) {
        if (!chair_map.contains(a.chair_id)) {
            violations.push_back({"chair_exists", "error", "Guest assigned to non-existent chair " + a.chair_id, {a.guest_id}, {a.table_id}});
            continue;
        }
        chair_counts[a.chair_id]++;
        table_counts[a.table_id]++;
        guest_table[a.guest_id] = a.table_id;
        guest_chair[a.guest_id] = a.chair_id;

        auto git = guest_idx.find(a.guest_id);
        if (git != guest_idx.end()) {
            const auto& g = req.guests[git->second];
            const auto* ch = chair_map[a.chair_id];
            const auto* tbl = table_map.contains(a.table_id) ? table_map[a.table_id] : nullptr;
            if (g.needs_wheelchair && !ch->is_accessible && (!tbl || !tbl->is_accessible)) {
                violations.push_back({"accessibility", "error", g.full_name + " requires an accessible chair/table", {g.id}, {a.table_id}});
            }
            if (!g.preferred_zone_id.empty() && tbl && !tbl->zone_id.empty() && tbl->zone_id != g.preferred_zone_id) {
                violations.push_back({"zone_mismatch", "warning", g.full_name + " is outside preferred zone", {g.id}, {a.table_id}});
            }
        }
    }

    for (const auto& [cid, cnt] : chair_counts) {
        if (cnt > 1) {
            violations.push_back({"chair_capacity", "error", "Chair " + cid + " has multiple guests", {}, {}});
        }
    }
    for (const auto& [tid, cnt] : table_counts) {
        auto it = table_map.find(tid);
        if (it != table_map.end() && cnt > it->second->capacity) {
            violations.push_back({"table_capacity", "error", it->second->name + " exceeds capacity", {}, {tid}});
        }
    }

    // Check relationships
    for (const auto& rel : req.relationships) {
        auto srcs = expand_entity(rel.source_type, rel.source_id, req.guests, guest_idx);
        auto dsts = expand_entity(rel.target_type, rel.target_id, req.guests, guest_idx);
        for (size_t si : srcs) {
            for (size_t di : dsts) {
                if (si == di) continue;
                const auto& g1 = req.guests[si];
                const auto& g2 = req.guests[di];
                if (!guest_table.contains(g1.id) || !guest_table.contains(g2.id)) continue;
                const auto& t1 = guest_table[g1.id];
                const auto& t2 = guest_table[g2.id];

                if (rel.rel_type == RelType::MustSitTogether && t1 != t2) {
                    violations.push_back({"must_together", "error", g1.full_name + " and " + g2.full_name + " must sit together", {g1.id, g2.id}, {t1, t2}});
                } else if ((rel.rel_type == RelType::MustNotShareTable || rel.rel_type == RelType::MustSeparate) && t1 == t2) {
                    violations.push_back({"conflict", "error", g1.full_name + " and " + g2.full_name + " must not share a table", {g1.id, g2.id}, {t1}});
                } else if (rel.rel_type == RelType::MustNearbyTables && t1 != t2 && table_map.contains(t1) && table_map.contains(t2)) {
                    double d = std::hypot(table_map[t1]->x_cm - table_map[t2]->x_cm,
                                          table_map[t1]->y_cm - table_map[t2]->y_cm);
                    if (d > req.nearby_table_threshold_cm) {
                        violations.push_back({"must_nearby", "error", g1.full_name + " and " + g2.full_name + " must sit at nearby tables", {g1.id, g2.id}, {t1, t2}});
                    }
                }
            }
        }
    }

    // Children with guardian check
    for (const auto& g : req.guests) {
        if ((g.age_category == "child" || g.age_category == "infant") && !g.guardian_guest_id.empty()) {
            if (guest_table.contains(g.id) && guest_table.contains(g.guardian_guest_id)) {
                if (guest_table[g.id] != guest_table[g.guardian_guest_id]) {
                    violations.push_back({"child_guardian", "error", g.full_name + " must sit with guardian", {g.id, g.guardian_guest_id}, {}});
                }
            }
        }
    }

    return violations;
}

OptimizeResult optimize_seating(const OptimizeRequest& req) {
    OptimizeResult res;

    // Filter active confirmed/pending guests
    std::vector<GuestSpec> active_guests;
    for (const auto& g : req.guests) {
        if (g.rsvp_status != "declined") active_guests.push_back(g);
    }
    size_t G = active_guests.size();
    size_t T = req.tables.size();

    std::unordered_map<std::string, size_t> guest_idx;
    for (size_t i = 0; i < G; ++i) guest_idx[active_guests[i].id] = i;

    std::unordered_map<std::string, size_t> table_idx;
    for (size_t t = 0; t < T; ++t) table_idx[req.tables[t].id] = t;

    // Map chairs per table
    std::vector<std::vector<size_t>> table_chairs(T);
    std::unordered_map<std::string, size_t> chair_idx;
    for (size_t c = 0; c < req.chairs.size(); ++c) {
        chair_idx[req.chairs[c].id] = c;
        auto it = table_idx.find(req.chairs[c].table_id);
        if (it != table_idx.end()) table_chairs[it->second].push_back(c);
    }

    size_t total_chairs = 0;
    size_t accessible_chairs = 0;
    int max_table_cap = 0;
    for (size_t t = 0; t < T; ++t) {
        int cap = std::min(req.tables[t].capacity, static_cast<int>(table_chairs[t].size()));
        total_chairs += cap;
        max_table_cap = std::max(max_table_cap, cap);
        for (size_t ci : table_chairs[t]) {
            if (req.chairs[ci].is_accessible || req.tables[t].is_accessible) accessible_chairs++;
        }
    }

    size_t wheelchair_guests = std::count_if(active_guests.begin(), active_guests.end(),
                                             [](const GuestSpec& g) { return g.needs_wheelchair; });

    if (G > total_chairs) {
        res.diagnostics.push_back("Not enough physical chairs (" + std::to_string(total_chairs) +
                                  ") for " + std::to_string(G) + " guests.");
    }
    if (wheelchair_guests > accessible_chairs) {
        res.diagnostics.push_back("Not enough accessible chairs (" + std::to_string(accessible_chairs) +
                                  ") for " + std::to_string(wheelchair_guests) + " wheelchair guests.");
    }

    // Phase 1: DSU for must_sit_together & child-guardian
    DSU dsu(G);
    std::vector<std::vector<bool>> conflict(G, std::vector<bool>(G, false));
    std::vector<std::vector<double>> affinity(G, std::vector<double>(G, 0.0));

    for (size_t i = 0; i < G; ++i) {
        if ((active_guests[i].age_category == "child" || active_guests[i].age_category == "infant") &&
            !active_guests[i].guardian_guest_id.empty()) {
            auto it = guest_idx.find(active_guests[i].guardian_guest_id);
            if (it != guest_idx.end()) dsu.unite(i, it->second);
        }
        for (size_t j = i + 1; j < G; ++j) {
            if (!active_guests[i].family_id.empty() && active_guests[i].family_id == active_guests[j].family_id) {
                affinity[i][j] = affinity[j][i] += 4.0;
            }
            for (const auto& gid : active_guests[i].group_ids) {
                if (std::find(active_guests[j].group_ids.begin(), active_guests[j].group_ids.end(), gid) !=
                    active_guests[j].group_ids.end()) {
                    affinity[i][j] = affinity[j][i] += 2.5;
                }
            }
        }
    }

    for (const auto& rel : req.relationships) {
        auto srcs = expand_entity(rel.source_type, rel.source_id, active_guests, guest_idx);
        auto dsts = expand_entity(rel.target_type, rel.target_id, active_guests, guest_idx);
        for (size_t si : srcs) {
            for (size_t di : dsts) {
                if (si == di) continue;
                if (rel.rel_type == RelType::MustSitTogether) {
                    dsu.unite(si, di);
                } else if (rel.rel_type == RelType::MustNotShareTable || rel.rel_type == RelType::MustSeparate) {
                    conflict[si][di] = conflict[di][si] = true;
                } else if (rel.rel_type == RelType::PreferTogether) {
                    affinity[si][di] = affinity[di][si] += 6.0 * rel.weight;
                }
            }
        }
    }

    // Build Super-Nodes
    std::unordered_map<size_t, std::vector<size_t>> groups_map;
    for (size_t i = 0; i < G; ++i) groups_map[dsu.find(i)].push_back(i);

    struct SuperNode {
        std::vector<size_t> members;
        bool needs_wheelchair = false;
        int locked_table = -1;
    };
    std::vector<SuperNode> nodes;
    for (auto& [root, members] : groups_map) {
        SuperNode sn;
        sn.members = std::move(members);
        for (size_t m : sn.members) {
            if (active_guests[m].needs_wheelchair) sn.needs_wheelchair = true;
        }
        // Check internal conflicts
        for (size_t a = 0; a < sn.members.size(); ++a) {
            for (size_t b = a + 1; b < sn.members.size(); ++b) {
                if (conflict[sn.members[a]][sn.members[b]]) {
                    res.diagnostics.push_back("Impossible constraint: " +
                        active_guests[sn.members[a]].full_name + " and " +
                        active_guests[sn.members[b]].full_name +
                        " are required to both sit together and not share a table.");
                    res.feasible = false;
                    return res;
                }
            }
        }
        if (static_cast<int>(sn.members.size()) > max_table_cap) {
            res.diagnostics.push_back("Impossible constraint: Mandatory together-group of size " +
                std::to_string(sn.members.size()) + " exceeds max table capacity (" +
                std::to_string(max_table_cap) + ").");
            res.feasible = false;
            return res;
        }
        nodes.push_back(std::move(sn));
    }

    // Preserve locked & previous assignments
    std::vector<int> prev_table(G, -1);
    std::vector<bool> is_locked_guest(G, false);
    std::vector<int> locked_chair(G, -1);
    for (const auto& a : req.existing_assignments) {
        auto git = guest_idx.find(a.guest_id);
        auto tit = table_idx.find(a.table_id);
        auto cit = chair_idx.find(a.chair_id);
        if (git != guest_idx.end() && tit != table_idx.end()) {
            prev_table[git->second] = static_cast<int>(tit->second);
            if (a.is_locked && cit != chair_idx.end()) {
                is_locked_guest[git->second] = true;
                locked_chair[git->second] = static_cast<int>(cit->second);
            }
        }
    }

    // Map guest -> supernode index
    std::vector<size_t> guest_node(G, 0);
    for (size_t ni = 0; ni < nodes.size(); ++ni) {
        for (size_t m : nodes[ni].members) {
            guest_node[m] = ni;
            if (is_locked_guest[m]) nodes[ni].locked_table = prev_table[m];
        }
    }

    // MRV order: locked first, then wheelchair, then largest groups
    std::vector<size_t> order(nodes.size());
    std::iota(order.begin(), order.end(), 0);
    std::sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        if ((nodes[a].locked_table >= 0) != (nodes[b].locked_table >= 0))
            return nodes[a].locked_table >= 0;
        if (nodes[a].needs_wheelchair != nodes[b].needs_wheelchair)
            return nodes[a].needs_wheelchair;
        return nodes[a].members.size() > nodes[b].members.size();
    });

    std::vector<int> node_table(nodes.size(), -1);
    std::vector<int> table_used(T, 0);
    std::vector<std::vector<size_t>> table_guests(T);

    auto can_place_node_at = [&](size_t ni, size_t t) -> bool {
        int cap = std::min(req.tables[t].capacity, static_cast<int>(table_chairs[t].size()));
        if (table_used[t] + static_cast<int>(nodes[ni].members.size()) > cap) return false;
        if (nodes[ni].needs_wheelchair && !req.tables[t].is_accessible) {
            bool has_acc_chair = std::any_of(table_chairs[t].begin(), table_chairs[t].end(),
                                             [&](size_t ci) { return req.chairs[ci].is_accessible; });
            if (!has_acc_chair) return false;
        }
        for (size_t m : nodes[ni].members) {
            for (size_t og : table_guests[t]) {
                if (conflict[m][og]) return false;
            }
        }
        return true;
    };

    // Phase 2: Greedy + MRV initial assignment
    for (size_t ni : order) {
        if (nodes[ni].locked_table >= 0) {
            size_t t = static_cast<size_t>(nodes[ni].locked_table);
            if (can_place_node_at(ni, t)) {
                node_table[ni] = static_cast<int>(t);
                table_used[t] += static_cast<int>(nodes[ni].members.size());
                for (size_t m : nodes[ni].members) table_guests[t].push_back(m);
                continue;
            }
        }

        int best_t = -1;
        double best_score = -1e9;
        for (size_t t = 0; t < T; ++t) {
            if (!can_place_node_at(ni, t)) continue;
            double sc = 0.0;
            for (size_t m : nodes[ni].members) {
                for (size_t og : table_guests[t]) sc += affinity[m][og];
                if (!active_guests[m].preferred_zone_id.empty() &&
                    active_guests[m].preferred_zone_id == req.tables[t].zone_id) {
                    sc += 5.0;
                }
                if (req.incremental_mode && prev_table[m] == static_cast<int>(t)) {
                    sc += 12.0; // Minimize churn!
                }
            }
            if (sc > best_score) {
                best_score = sc;
                best_t = static_cast<int>(t);
            }
        }

        if (best_t >= 0) {
            node_table[ni] = best_t;
            table_used[best_t] += static_cast<int>(nodes[ni].members.size());
            for (size_t m : nodes[ni].members) table_guests[best_t].push_back(m);
        }
    }

    // Fallback pass for remaining unassigned groups into nearest suitable partially-filled table
    for (size_t ni : order) {
        if (node_table[ni] >= 0) continue;
        int fallback_t = -1;
        double best_sc = -1e9;
        for (size_t t = 0; t < T; ++t) {
            int cap = std::min(req.tables[t].capacity, static_cast<int>(table_chairs[t].size()));
            if (table_used[t] + static_cast<int>(nodes[ni].members.size()) > cap) continue;
            bool has_conf = false;
            for (size_t m : nodes[ni].members) {
                for (size_t og : table_guests[t]) {
                    if (conflict[m][og]) { has_conf = true; break; }
                }
                if (has_conf) break;
            }
            if (has_conf) continue;
            double sc = -req.tables[t].y_cm * 0.01;
            if (table_used[t] > 0 && table_used[t] < cap) sc += 3.0;
            for (size_t m : nodes[ni].members) {
                for (size_t og : table_guests[t]) sc += affinity[m][og];
            }
            if (sc > best_sc) {
                best_sc = sc;
                fallback_t = static_cast<int>(t);
            }
        }
        if (fallback_t >= 0) {
            node_table[ni] = fallback_t;
            table_used[fallback_t] += static_cast<int>(nodes[ni].members.size());
            for (size_t m : nodes[ni].members) table_guests[fallback_t].push_back(m);
        }
    }

    // Phase 3: Simulated Annealing refinement over unlocked Super-Nodes
    auto eval_total = [&]() -> double {
        double score = 0.0;
        for (size_t t = 0; t < T; ++t) {
            const auto& gs = table_guests[t];
            for (size_t i = 0; i < gs.size(); ++i) {
                if (!active_guests[gs[i]].preferred_zone_id.empty() &&
                    active_guests[gs[i]].preferred_zone_id == req.tables[t].zone_id) {
                    score += 5.0;
                }
                if (req.incremental_mode && prev_table[gs[i]] == static_cast<int>(t)) {
                    score += 10.0;
                }
                for (size_t j = i + 1; j < gs.size(); ++j) {
                    score += affinity[gs[i]][gs[j]];
                }
            }
        }
        return score;
    };

    std::mt19937 rng(42);
    double cur_score = eval_total();
    if (T > 1 && !nodes.empty()) {
        double temp = 10.0;
        for (int iter = 0; iter < req.max_sa_iterations; ++iter) {
            size_t ni = rng() % nodes.size();
            if (nodes[ni].locked_table >= 0 || node_table[ni] < 0) continue;
            size_t old_t = static_cast<size_t>(node_table[ni]);
            size_t new_t = rng() % T;
            if (old_t == new_t) continue;
            if (!can_place_node_at(ni, new_t)) continue;

            // Apply tentative move
            table_used[old_t] -= static_cast<int>(nodes[ni].members.size());
            table_used[new_t] += static_cast<int>(nodes[ni].members.size());
            for (size_t m : nodes[ni].members) {
                auto& v = table_guests[old_t];
                v.erase(std::remove(v.begin(), v.end(), m), v.end());
                table_guests[new_t].push_back(m);
            }
            node_table[ni] = static_cast<int>(new_t);

            double nxt = eval_total();
            double delta = nxt - cur_score;
            std::uniform_real_distribution<double> u01(0.0, 1.0);
            if (delta >= 0.0 || u01(rng) < std::exp(delta / std::max(0.05, temp))) {
                cur_score = nxt;
            } else {
                // Revert
                table_used[new_t] -= static_cast<int>(nodes[ni].members.size());
                table_used[old_t] += static_cast<int>(nodes[ni].members.size());
                for (size_t m : nodes[ni].members) {
                    auto& v = table_guests[new_t];
                    v.erase(std::remove(v.begin(), v.end(), m), v.end());
                    table_guests[old_t].push_back(m);
                }
                node_table[ni] = static_cast<int>(old_t);
            }
            temp *= 0.998;
        }
    }

    // Phase 4: Assign guests to individual chairs at their assigned table
    std::unordered_set<size_t> used_chairs;
    for (size_t t = 0; t < T; ++t) {
        // First honour locked chairs
        for (size_t g : table_guests[t]) {
            if (is_locked_guest[g] && locked_chair[g] >= 0) {
                size_t ci = static_cast<size_t>(locked_chair[g]);
                used_chairs.insert(ci);
                res.assignments.push_back({active_guests[g].id, req.chairs[ci].id, req.tables[t].id, true});
            }
        }
        // Assign remaining guests at table t
        for (size_t g : table_guests[t]) {
            if (is_locked_guest[g] && locked_chair[g] >= 0) continue;
            int chosen = -1;
            for (size_t ci : table_chairs[t]) {
                if (used_chairs.contains(ci)) continue;
                if (active_guests[g].needs_wheelchair && req.chairs[ci].is_accessible) {
                    chosen = static_cast<int>(ci);
                    break;
                }
            }
            if (chosen < 0) {
                for (size_t ci : table_chairs[t]) {
                    if (!used_chairs.contains(ci)) {
                        chosen = static_cast<int>(ci);
                        break;
                    }
                }
            }
            if (chosen >= 0) {
                used_chairs.insert(static_cast<size_t>(chosen));
                res.assignments.push_back({active_guests[g].id, req.chairs[chosen].id, req.tables[t].id, false});
                if (prev_table[g] >= 0 && prev_table[g] != static_cast<int>(t)) {
                    res.changed_assignments++;
                }
            } else {
                res.unassigned_guest_ids.push_back(active_guests[g].id);
            }
        }
    }

    for (size_t ni = 0; ni < nodes.size(); ++ni) {
        if (node_table[ni] < 0) {
            for (size_t m : nodes[ni].members) res.unassigned_guest_ids.push_back(active_guests[m].id);
        }
    }

    res.violations = validate_seating(req, res.assignments);
    res.feasible = res.unassigned_guest_ids.empty() &&
                   std::none_of(res.violations.begin(), res.violations.end(),
                                [](const ConstraintViolation& v) { return v.severity == "error"; });
    double assigned_ratio = G > 0 ? static_cast<double>(res.assignments.size()) / G : 1.0;
    res.satisfaction_score = std::clamp(assigned_ratio * 80.0 + std::min(20.0, cur_score * 0.5), 0.0, 100.0);
    return res;
}

} // namespace shaadi::optimizer
