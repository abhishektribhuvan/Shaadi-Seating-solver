#include "shaadi/geometry.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

namespace shaadi::geometry {

namespace {
constexpr double kPi = 3.14159265358979323846;

double deg_to_rad(double deg) { return deg * kPi / 180.0; }

void project_points(const std::vector<Vec2>& pts, const Vec2& axis, double& out_min, double& out_max) {
    out_min = std::numeric_limits<double>::infinity();
    out_max = -std::numeric_limits<double>::infinity();
    for (const auto& p : pts) {
        double proj = p.x * axis.x + p.y * axis.y;
        out_min = std::min(out_min, proj);
        out_max = std::max(out_max, proj);
    }
}
} // namespace

double Polygon::signed_area() const {
    if (vertices.size() < 3) return 0.0;
    double area = 0.0;
    for (size_t i = 0; i < vertices.size(); ++i) {
        const auto& a = vertices[i];
        const auto& b = vertices[(i + 1) % vertices.size()];
        area += (a.x * b.y - b.x * a.y);
    }
    return 0.5 * area;
}

Vec2 Polygon::centroid() const {
    if (vertices.empty()) return {};
    double cx = 0.0, cy = 0.0;
    for (const auto& v : vertices) {
        cx += v.x;
        cy += v.y;
    }
    return {cx / static_cast<double>(vertices.size()), cy / static_cast<double>(vertices.size())};
}

std::vector<Vec2> OBB::corners() const {
    double r = deg_to_rad(rotation_deg);
    double c = std::cos(r);
    double s = std::sin(r);
    Vec2 ax{c * half_w, s * half_w};
    Vec2 ay{-s * half_l, c * half_l};
    return {
        {center.x - ax.x - ay.x, center.y - ax.y - ay.y},
        {center.x + ax.x - ay.x, center.y + ax.y - ay.y},
        {center.x + ax.x + ay.x, center.y + ax.y + ay.y},
        {center.x - ax.x + ay.x, center.y - ax.y + ay.y},
    };
}

bool point_in_polygon(const Vec2& p, const Polygon& poly) {
    if (poly.vertices.size() < 3) return false;
    bool inside = false;
    size_t n = poly.vertices.size();
    for (size_t i = 0, j = n - 1; i < n; j = i++) {
        const auto& vi = poly.vertices[i];
        const auto& vj = poly.vertices[j];
        bool intersect = ((vi.y > p.y) != (vj.y > p.y)) &&
                         (p.x < (vj.x - vi.x) * (p.y - vi.y) / (vj.y - vi.y + 1e-12) + vi.x);
        if (intersect) inside = !inside;
    }
    return inside;
}

double point_to_segment_dist(const Vec2& p, const Vec2& a, const Vec2& b) {
    double dx = b.x - a.x;
    double dy = b.y - a.y;
    double len_sq = dx * dx + dy * dy;
    if (len_sq < 1e-9) return std::hypot(p.x - a.x, p.y - a.y);
    double t = std::clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len_sq, 0.0, 1.0);
    return std::hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

bool circle_inside_polygon(const Vec2& center, double radius, const Polygon& poly) {
    if (!point_in_polygon(center, poly)) return false;
    size_t n = poly.vertices.size();
    for (size_t i = 0, j = n - 1; i < n; j = i++) {
        if (point_to_segment_dist(center, poly.vertices[j], poly.vertices[i]) < radius) {
            return false;
        }
    }
    return true;
}

bool circle_intersects_polygon(const Vec2& center, double radius, const Polygon& poly) {
    if (point_in_polygon(center, poly)) return true;
    size_t n = poly.vertices.size();
    for (size_t i = 0, j = n - 1; i < n; j = i++) {
        if (point_to_segment_dist(center, poly.vertices[j], poly.vertices[i]) < radius) {
            return true;
        }
    }
    return false;
}

bool obb_intersects_obb(const OBB& a, const OBB& b) {
    auto ca = a.corners();
    auto cb = b.corners();
    std::vector<Vec2> axes;
    axes.reserve(4);
    for (int i = 0; i < 2; ++i) {
        Vec2 ea{ca[i + 1].x - ca[i].x, ca[i + 1].y - ca[i].y};
        double la = std::hypot(ea.x, ea.y);
        if (la > 1e-9) axes.push_back({-ea.y / la, ea.x / la});

        Vec2 eb{cb[i + 1].x - cb[i].x, cb[i + 1].y - cb[i].y};
        double lb = std::hypot(eb.x, eb.y);
        if (lb > 1e-9) axes.push_back({-eb.y / lb, eb.x / lb});
    }
    for (const auto& ax : axes) {
        double min_a, max_a, min_b, max_b;
        project_points(ca, ax, min_a, max_a);
        project_points(cb, ax, min_b, max_b);
        if (max_a < min_b || max_b < min_a) return false;
    }
    return true;
}

bool circle_intersects_obb(const Vec2& center, double radius, const OBB& box) {
    double r = deg_to_rad(-box.rotation_deg);
    double c = std::cos(r);
    double s = std::sin(r);
    double dx = center.x - box.center.x;
    double dy = center.y - box.center.y;
    double lx = dx * c - dy * s;
    double ly = dx * s + dy * c;
    double cx = std::clamp(lx, -box.half_w, box.half_w);
    double cy = std::clamp(ly, -box.half_l, box.half_l);
    return std::hypot(lx - cx, ly - cy) < radius;
}

double table_footprint_radius(const TableSpec& t, bool include_clearance) {
    double base = std::max(t.width_cm, t.length_cm) * 0.5 + 35.0; // include chair ring
    if (include_clearance) base += t.min_clearance_cm * 0.5;
    return base;
}

std::vector<ChairSpec> generate_chairs_for_table(const TableSpec& t, Vec2 stage_pos) {
    std::vector<ChairSpec> chairs;
    int count = std::max(1, t.capacity);
    double offset = 28.0 + std::max(0.0, (t.chair_spacing_cm - 15.0) * 0.4);
    double rad = deg_to_rad(t.rotation_deg);
    double cs = std::cos(rad);
    double sn = std::sin(rad);

    auto rot_pt = [&](double lx, double ly) -> Vec2 {
        return {t.x_cm + lx * cs - ly * sn, t.y_cm + lx * sn + ly * cs};
    };

    double dx_s = stage_pos.x - t.x_cm;
    double dy_s = stage_pos.y - t.y_cm;
    double world_stage_ang = std::atan2(dy_s, dx_s);

    if (t.shape == TableShape::Round || t.shape == TableShape::Oval) {
        double rx = t.width_cm * 0.5 + offset;
        double ry = t.length_cm * 0.5 + offset;
        if (t.stage_facing_only) {
            double center_ang = world_stage_ang + kPi;
            double span = kPi * 0.92;
            for (int i = 0; i < count; ++i) {
                double param = (count == 1) ? 0.0 : (static_cast<double>(i) / (count - 1) - 0.5);
                double w_ang = center_ang + param * span;
                double l_ang = w_ang - rad;
                Vec2 w = rot_pt(rx * std::cos(l_ang), ry * std::sin(l_ang));
                double deg = std::fmod((w_ang * 180.0 / kPi) - 90.0 + 360.0, 360.0);
                chairs.push_back({
                    t.id + "_ch_" + std::to_string(i + 1),
                    t.id,
                    t.name + "-" + std::to_string(i + 1),
                    "standard",
                    w.x, w.y, 45.0, 45.0, deg,
                    t.is_accessible && i == 0,
                    false,
                });
            }
            return chairs;
        }
        for (int i = 0; i < count; ++i) {
            double ang = (2.0 * kPi * i) / count - kPi * 0.5;
            Vec2 w = rot_pt(rx * std::cos(ang), ry * std::sin(ang));
            double deg = std::fmod((ang * 180.0 / kPi) + 90.0 + t.rotation_deg + 360.0, 360.0);
            chairs.push_back({
                t.id + "_ch_" + std::to_string(i + 1),
                t.id,
                t.name + "-" + std::to_string(i + 1),
                "standard",
                w.x,
                w.y,
                45.0,
                45.0,
                deg,
                t.is_accessible && i == 0,
                false,
            });
        }
        return chairs;
    }

    // Square / Rectangle
    double hw = t.width_cm * 0.5;
    double hl = t.length_cm * 0.5;
    double perim = 2.0 * (t.width_cm + t.length_cm);
    double lens[4] = {t.width_cm, t.length_cm, t.width_cm, t.length_cm};
    double rots[4] = {0.0, 90.0, 180.0, 270.0};
    int alloc[4] = {0, 0, 0, 0};
    double frac[4] = {0, 0, 0, 0};
    int sum = 0;
    for (int e = 0; e < 4; ++e) {
        double raw = (lens[e] / perim) * count;
        alloc[e] = static_cast<int>(std::floor(raw));
        frac[e] = raw - alloc[e];
        sum += alloc[e];
    }
    int rem = count - sum;
    while (rem > 0) {
        int best = 0;
        for (int e = 1; e < 4; ++e) {
            if (frac[e] > frac[best]) best = e;
        }
        alloc[best]++;
        frac[best] = -1.0;
        rem--;
    }

    int idx = 0;
    for (int e = 0; e < 4; ++e) {
        for (int j = 0; j < alloc[e]; ++j) {
            double param = (j + 0.5) / alloc[e] - 0.5;
            double lx = 0.0, ly = 0.0;
            if (e == 0) { lx = param * t.width_cm; ly = -(hl + offset); }
            else if (e == 1) { lx = hw + offset; ly = param * t.length_cm; }
            else if (e == 2) { lx = -param * t.width_cm; ly = hl + offset; }
            else { lx = -(hw + offset); ly = -param * t.length_cm; }
            Vec2 w = rot_pt(lx, ly);
            chairs.push_back({
                t.id + "_ch_" + std::to_string(idx + 1),
                t.id,
                t.name + "-" + std::to_string(idx + 1),
                "standard",
                w.x,
                w.y,
                45.0,
                45.0,
                std::fmod(rots[e] + t.rotation_deg + 360.0, 360.0),
                t.is_accessible && idx == 0,
                false,
            });
            idx++;
        }
    }
    return chairs;
}

std::vector<ValidationIssue> validate_layout(const VenueSpec& venue,
                                             const std::vector<TableSpec>& tables) {
    std::vector<ValidationIssue> issues;

    std::vector<const BoundarySpec*> usable;
    std::vector<const BoundarySpec*> restricted;
    for (const auto& b : venue.boundaries) {
        if (b.is_hidden) continue;
        if (b.boundary_type == "usable") usable.push_back(&b);
        else if (b.boundary_type == "restricted" || b.boundary_type == "walkway") {
            restricted.push_back(&b);
        }
    }

    for (const auto& t : tables) {
        if (t.is_hidden) continue;
        double r = table_footprint_radius(t, false);
        if (t.x_cm - r < 0 || t.y_cm - r < 0 ||
            t.x_cm + r > venue.width_cm || t.y_cm + r > venue.length_cm) {
            issues.push_back({"oob_" + t.id, "error", t.name + " extends outside venue boundary", {t.id}});
        }

        if (!usable.empty()) {
            bool in_usable = std::any_of(usable.begin(), usable.end(), [&](const BoundarySpec* b) {
                return circle_inside_polygon({t.x_cm, t.y_cm}, r * 0.85, b->poly);
            });
            if (!in_usable) {
                issues.push_back({"usable_" + t.id, "warning", t.name + " is outside usable seating area", {t.id}});
            }
        }

        for (const auto* rb : restricted) {
            if (circle_intersects_polygon({t.x_cm, t.y_cm}, r * 0.85, rb->poly)) {
                issues.push_back({"restr_" + t.id + "_" + rb->id, "error",
                                  t.name + " overlaps " + rb->boundary_type + " (" + rb->label + ")",
                                  {t.id, rb->id}});
            }
        }

        for (const auto& obs : venue.obstacles) {
            if (obs.is_hidden || !obs.is_obstacle) continue;
            bool hit = false;
            if (obs.is_circle) {
                hit = std::hypot(t.x_cm - obs.x_cm, t.y_cm - obs.y_cm) < (r + obs.width_cm * 0.5);
            } else {
                OBB box{{obs.x_cm, obs.y_cm}, obs.width_cm * 0.5, obs.length_cm * 0.5, obs.rotation_deg};
                hit = circle_intersects_obb({t.x_cm, t.y_cm}, r, box);
            }
            if (hit) {
                issues.push_back({"obs_" + t.id + "_" + obs.id, "error",
                                  t.name + " collides with obstacle " + obs.name, {t.id, obs.id}});
            }
        }
    }

    for (size_t i = 0; i < tables.size(); ++i) {
        if (tables[i].is_hidden) continue;
        for (size_t j = i + 1; j < tables.size(); ++j) {
            if (tables[j].is_hidden) continue;
            double min_d = table_footprint_radius(tables[i], true) +
                           table_footprint_radius(tables[j], false);
            double d = std::hypot(tables[i].x_cm - tables[j].x_cm, tables[i].y_cm - tables[j].y_cm);
            if (d < min_d) {
                issues.push_back({"clr_" + tables[i].id + "_" + tables[j].id, "warning",
                                  tables[i].name + " & " + tables[j].name + " violate clearance",
                                  {tables[i].id, tables[j].id}});
            }
        }
    }

    return issues;
}

} // namespace shaadi::geometry
