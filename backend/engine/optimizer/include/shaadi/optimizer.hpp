#pragma once

#include "shaadi/geometry.hpp"
#include <string>
#include <unordered_map>
#include <vector>

namespace shaadi::optimizer {

struct GuestSpec {
    std::string id;
    std::string full_name;
    std::string family_id;
    std::string age_category = "adult"; // infant, child, teen, adult, elderly
    std::string rsvp_status = "confirmed"; // confirmed, pending, declined
    bool needs_wheelchair = false;
    bool needs_elderly_comfort = false;
    bool is_vip = false;
    std::string preferred_zone_id;
    std::string guardian_guest_id;
    std::vector<std::string> group_ids;
};

enum class RelType {
    MustSitTogether,
    PreferTogether,
    MustNearbyTables,
    PreferNearbyTables,
    MustSeparate,
    MustNotShareTable,
    None
};

struct RelationshipSpec {
    std::string id;
    std::string source_type; // "guest", "family", "group"
    std::string source_id;
    std::string target_type;
    std::string target_id;
    RelType rel_type = RelType::None;
    bool is_hard_constraint = true;
    double weight = 1.0;
};

struct AssignmentSpec {
    std::string guest_id;
    std::string chair_id;
    std::string table_id;
    bool is_locked = false;
};

struct OptimizeRequest {
    std::vector<GuestSpec> guests;
    std::vector<RelationshipSpec> relationships;
    std::vector<geometry::TableSpec> tables;
    std::vector<geometry::ChairSpec> chairs;
    std::vector<AssignmentSpec> existing_assignments;
    bool incremental_mode = false;
    double nearby_table_threshold_cm = 450.0;
    int max_sa_iterations = 2500;
};

struct ConstraintViolation {
    std::string rule;
    std::string severity; // "error" | "warning"
    std::string message;
    std::vector<std::string> guest_ids;
    std::vector<std::string> table_ids;
};

struct OptimizeResult {
    bool feasible = false;
    double satisfaction_score = 0.0;
    std::vector<AssignmentSpec> assignments;
    std::vector<std::string> unassigned_guest_ids;
    std::vector<ConstraintViolation> violations;
    std::vector<std::string> diagnostics;
    int changed_assignments = 0;
};

OptimizeResult optimize_seating(const OptimizeRequest& req);
std::vector<ConstraintViolation> validate_seating(const OptimizeRequest& req,
                                                  const std::vector<AssignmentSpec>& assignments);

} // namespace shaadi::optimizer
