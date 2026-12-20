#pragma once

#include "shaadi/geometry.hpp"
#include <string>
#include <vector>

namespace shaadi::arranger {

enum class ArrangePattern {
    Grid,
    RowsColumns,
    Circular,
    Symmetrical,
    Clustered,
    Optimized
};

struct ArrangeRequest {
    geometry::TableShape shape = geometry::TableShape::Round;
    double table_width_cm = 152.4;
    double table_length_cm = 152.4;
    int capacity_per_table = 8;
    int requested_tables = 0;       // if > 0, place up to requested_tables
    int target_guest_capacity = 0;  // if > 0, place enough tables for capacity
    double table_spacing_cm = 91.4;
    double chair_spacing_cm = 15.0;
    double boundary_clearance_cm = 90.0;
    double walkway_width_cm = 150.0;
    ArrangePattern pattern = ArrangePattern::Grid;
    std::string zone_id;
    geometry::Polygon target_area;  // optional; if empty uses usable boundary or venue rect
};

struct ArrangeCandidate {
    std::string pattern_name;
    std::vector<geometry::TableSpec> tables;
    std::vector<geometry::ChairSpec> chairs;
    int total_capacity = 0;
    double comfort_score = 0.0;
    double symmetry_score = 0.0;
    double utilization_score = 0.0;
    double overall_score = 0.0;
};

struct ArrangeResult {
    std::vector<ArrangeCandidate> alternatives;
    std::string diagnostics;
};

ArrangeResult arrange_tables(const geometry::VenueSpec& venue,
                             const std::vector<geometry::TableSpec>& locked_tables,
                             const ArrangeRequest& req);

} // namespace shaadi::arranger
