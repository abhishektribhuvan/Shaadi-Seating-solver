#pragma once

#include <string>
#include <vector>

namespace shaadi::geometry {

struct Vec2 {
    double x = 0.0;
    double y = 0.0;
};

struct Polygon {
    std::vector<Vec2> vertices;

    bool empty() const { return vertices.size() < 3; }
    double signed_area() const;
    Vec2 centroid() const;
};

struct OBB {
    Vec2 center;
    double half_w = 0.0;
    double half_l = 0.0;
    double rotation_deg = 0.0;

    std::vector<Vec2> corners() const;
};

enum class TableShape { Round, Square, Rectangle, Oval, Polygon };

struct TableSpec {
    std::string id;
    std::string name;
    TableShape shape = TableShape::Round;
    double x_cm = 0.0;
    double y_cm = 0.0;
    double width_cm = 152.4;
    double length_cm = 152.4;
    double rotation_deg = 0.0;
    int capacity = 8;
    double chair_spacing_cm = 15.0;
    double min_clearance_cm = 91.4;
    bool is_accessible = false;
    bool stage_facing_only = false;
    bool is_locked = false;
    bool is_hidden = false;
    std::string zone_id;
    std::vector<Vec2> custom_polygon;
};

struct ChairSpec {
    std::string id;
    std::string table_id;
    std::string label;
    std::string chair_type = "standard";
    double x_cm = 0.0;
    double y_cm = 0.0;
    double width_cm = 45.0;
    double length_cm = 45.0;
    double rotation_deg = 0.0;
    bool is_accessible = false;
    bool stage_facing_only = false;
    bool is_locked = false;
};

struct ObstacleSpec {
    std::string id;
    std::string name;
    double x_cm = 0.0;
    double y_cm = 0.0;
    double width_cm = 100.0;
    double length_cm = 100.0;
    double rotation_deg = 0.0;
    bool is_circle = false;
    bool is_obstacle = true;
    bool is_hidden = false;
};

struct BoundarySpec {
    std::string id;
    std::string boundary_type; // "outer", "usable", "restricted", "walkway"
    std::string label;
    Polygon poly;
    bool is_hidden = false;
};

struct VenueSpec {
    double width_cm = 2438.4;
    double length_cm = 1828.8;
    std::vector<BoundarySpec> boundaries;
    std::vector<ObstacleSpec> obstacles;
};

struct ValidationIssue {
    std::string id;
    std::string severity; // "error" | "warning"
    std::string message;
    std::vector<std::string> object_ids;
};

// Core geometry primitives
bool point_in_polygon(const Vec2& p, const Polygon& poly);
double point_to_segment_dist(const Vec2& p, const Vec2& a, const Vec2& b);
bool circle_inside_polygon(const Vec2& center, double radius, const Polygon& poly);
bool circle_intersects_polygon(const Vec2& center, double radius, const Polygon& poly);
bool obb_intersects_obb(const OBB& a, const OBB& b);
bool circle_intersects_obb(const Vec2& center, double radius, const OBB& box);

// Chair generation & footprint helpers
double table_footprint_radius(const TableSpec& t, bool include_clearance = true);
std::vector<ChairSpec> generate_chairs_for_table(const TableSpec& t,
                                                 Vec2 stage_pos = {1219.2, 160.0});
std::vector<ValidationIssue> validate_layout(const VenueSpec& venue,
                                             const std::vector<TableSpec>& tables);

} // namespace shaadi::geometry
