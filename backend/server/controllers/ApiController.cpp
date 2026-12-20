#include "ApiController.hpp"
#include "shaadi/arranger.hpp"
#include "shaadi/geometry.hpp"
#include "shaadi/optimizer.hpp"

#include <sstream>

using namespace shaadi;

namespace {

geometry::TableShape parseShape(const std::string& s) {
    if (s == "square") return geometry::TableShape::Square;
    if (s == "rectangle") return geometry::TableShape::Rectangle;
    if (s == "oval") return geometry::TableShape::Oval;
    if (s == "polygon") return geometry::TableShape::Polygon;
    return geometry::TableShape::Round;
}

std::string shapeToString(geometry::TableShape sh) {
    switch (sh) {
        case geometry::TableShape::Square: return "square";
        case geometry::TableShape::Rectangle: return "rectangle";
        case geometry::TableShape::Oval: return "oval";
        case geometry::TableShape::Polygon: return "polygon";
        default: return "round";
    }
}

optimizer::RelType parseRelType(const std::string& s) {
    if (s == "must_sit_together") return optimizer::RelType::MustSitTogether;
    if (s == "prefer_together") return optimizer::RelType::PreferTogether;
    if (s == "must_nearby_tables") return optimizer::RelType::MustNearbyTables;
    if (s == "prefer_nearby_tables") return optimizer::RelType::PreferNearbyTables;
    if (s == "must_separate") return optimizer::RelType::MustSeparate;
    if (s == "must_not_share_table") return optimizer::RelType::MustNotShareTable;
    return optimizer::RelType::None;
}

geometry::VenueSpec parseVenue(const Json::Value& j) {
    geometry::VenueSpec v;
    v.width_cm = j.get("widthCm", 2438.4).asDouble();
    v.length_cm = j.get("lengthCm", 1828.8).asDouble();
    for (const auto& jb : j["boundaries"]) {
        geometry::BoundarySpec b;
        b.id = jb.get("id", "").asString();
        b.boundary_type = jb.get("boundaryType", "usable").asString();
        b.label = jb.get("label", "").asString();
        b.is_hidden = jb.get("isHidden", false).asBool();
        for (const auto& pt : jb["points"]) {
            b.poly.vertices.push_back({pt.get("x", 0.0).asDouble(), pt.get("y", 0.0).asDouble()});
        }
        v.boundaries.push_back(std::move(b));
    }
    for (const auto& jo : j["objects"]) {
        geometry::ObstacleSpec o;
        o.id = jo.get("id", "").asString();
        o.name = jo.get("name", "").asString();
        o.x_cm = jo.get("xCm", 0.0).asDouble();
        o.y_cm = jo.get("yCm", 0.0).asDouble();
        o.width_cm = jo.get("widthCm", 100.0).asDouble();
        o.length_cm = jo.get("lengthCm", 100.0).asDouble();
        o.rotation_deg = jo.get("rotationDeg", 0.0).asDouble();
        o.is_circle = (jo.get("shape", "rectangle").asString() == "circle");
        o.is_obstacle = jo.get("isObstacle", true).asBool();
        o.is_hidden = jo.get("isHidden", false).asBool();
        v.obstacles.push_back(std::move(o));
    }
    return v;
}

std::vector<geometry::TableSpec> parseTables(const Json::Value& arr) {
    std::vector<geometry::TableSpec> out;
    for (const auto& jt : arr) {
        geometry::TableSpec t;
        t.id = jt.get("id", "").asString();
        t.name = jt.get("name", "Table").asString();
        t.shape = parseShape(jt.get("shape", "round").asString());
        t.x_cm = jt.get("xCm", 0.0).asDouble();
        t.y_cm = jt.get("yCm", 0.0).asDouble();
        t.width_cm = jt.get("widthCm", 152.4).asDouble();
        t.length_cm = jt.get("lengthCm", 152.4).asDouble();
        t.rotation_deg = jt.get("rotationDeg", 0.0).asDouble();
        t.capacity = jt.get("capacity", 8).asInt();
        t.chair_spacing_cm = jt.get("chairSpacingCm", 15.0).asDouble();
        t.min_clearance_cm = jt.get("minClearanceCm", 91.4).asDouble();
        t.is_accessible = jt.get("isAccessible", false).asBool();
        t.is_locked = jt.get("isLocked", false).asBool();
        t.is_hidden = jt.get("isHidden", false).asBool();
        t.zone_id = jt.get("zoneId", "").asString();
        out.push_back(std::move(t));
    }
    return out;
}

optimizer::OptimizeRequest parseOptimizeReq(const Json::Value& j) {
    optimizer::OptimizeRequest req;
    req.tables = parseTables(j["tables"]);
    for (const auto& jc : j["chairs"]) {
        geometry::ChairSpec c;
        c.id = jc.get("id", "").asString();
        c.table_id = jc.get("tableId", "").asString();
        c.label = jc.get("label", "").asString();
        c.chair_type = jc.get("chairType", "standard").asString();
        c.x_cm = jc.get("xCm", 0.0).asDouble();
        c.y_cm = jc.get("yCm", 0.0).asDouble();
        c.is_accessible = jc.get("isAccessible", false).asBool();
        c.is_locked = jc.get("isLocked", false).asBool();
        req.chairs.push_back(std::move(c));
    }
    for (const auto& jg : j["guests"]) {
        optimizer::GuestSpec g;
        g.id = jg.get("id", "").asString();
        g.full_name = jg.get("fullName", "").asString();
        g.family_id = jg.get("familyId", "").asString();
        g.age_category = jg.get("ageCategory", "adult").asString();
        g.rsvp_status = jg.get("rsvpStatus", "confirmed").asString();
        g.needs_wheelchair = jg.get("needsWheelchair", false).asBool();
        g.needs_elderly_comfort = jg.get("needsElderlyComfort", false).asBool();
        g.is_vip = jg.get("isVip", false).asBool();
        g.preferred_zone_id = jg.get("preferredZoneId", "").asString();
        g.guardian_guest_id = jg.get("guardianGuestId", "").asString();
        for (const auto& gid : jg["groupIds"]) g.group_ids.push_back(gid.asString());
        req.guests.push_back(std::move(g));
    }
    for (const auto& jr : j["relationships"]) {
        optimizer::RelationshipSpec r;
        r.id = jr.get("id", "").asString();
        r.source_type = jr.get("sourceType", "guest").asString();
        r.source_id = jr.get("sourceId", "").asString();
        r.target_type = jr.get("targetType", "guest").asString();
        r.target_id = jr.get("targetId", "").asString();
        r.rel_type = parseRelType(jr.get("relType", "none").asString());
        r.is_hard_constraint = jr.get("isHardConstraint", true).asBool();
        r.weight = jr.get("weight", 1.0).asDouble();
        req.relationships.push_back(std::move(r));
    }
    for (const auto& ja : j["existingAssignments"]) {
        optimizer::AssignmentSpec a;
        a.guest_id = ja.get("guestId", "").asString();
        a.chair_id = ja.get("chairId", "").asString();
        a.table_id = ja.get("tableId", "").asString();
        a.is_locked = ja.get("isLocked", false).asBool();
        req.existing_assignments.push_back(std::move(a));
    }
    req.incremental_mode = j.get("incrementalMode", false).asBool();
    return req;
}

Json::Value serializeOptimizeResult(const optimizer::OptimizeResult& res) {
    Json::Value out;
    out["feasible"] = res.feasible;
    out["satisfactionScore"] = res.satisfaction_score;
    out["changedAssignments"] = res.changed_assignments;
    Json::Value assigns(Json::arrayValue);
    for (const auto& a : res.assignments) {
        Json::Value ja;
        ja["guestId"] = a.guest_id;
        ja["chairId"] = a.chair_id;
        ja["tableId"] = a.table_id;
        ja["isLocked"] = a.is_locked;
        assigns.append(ja);
    }
    out["assignments"] = assigns;

    Json::Value unass(Json::arrayValue);
    for (const auto& u : res.unassigned_guest_ids) unass.append(u);
    out["unassignedGuestIds"] = unass;

    Json::Value diags(Json::arrayValue);
    for (const auto& d : res.diagnostics) diags.append(d);
    out["diagnostics"] = diags;

    Json::Value viols(Json::arrayValue);
    for (const auto& v : res.violations) {
        Json::Value jv;
        jv["rule"] = v.rule;
        jv["severity"] = v.severity;
        jv["message"] = v.message;
        viols.append(jv);
    }
    out["violations"] = viols;
    return out;
}

} // namespace

void ApiController::health(const drogon::HttpRequestPtr&,
                           std::function<void(const drogon::HttpResponsePtr&)>&& cb) {
    Json::Value j;
    j["status"] = "ok";
    j["service"] = "shaadi-seating-solver-cpp20";
    cb(drogon::HttpResponse::newHttpJsonResponse(j));
}

void ApiController::optionsCors(const drogon::HttpRequestPtr&,
                                std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                const std::string&) {
    auto resp = drogon::HttpResponse::newHttpResponse();
    resp->setStatusCode(drogon::k204NoContent);
    cb(resp);
}

void ApiController::createEvent(const drogon::HttpRequestPtr& req,
                                std::function<void(const drogon::HttpResponsePtr&)>&& cb) {
    auto json = req->getJsonObject();
    std::string name = json ? json->get("name", "Untitled Wedding").asString() : "Untitled Wedding";
    try {
        auto db = drogon::app().getDbClient();
        auto res = db->execSqlSync("INSERT INTO events (name) VALUES ($1) RETURNING id, name, display_unit", name);
        Json::Value out;
        out["id"] = res[0]["id"].as<std::string>();
        out["name"] = res[0]["name"].as<std::string>();
        out["unit"] = res[0]["display_unit"].as<std::string>();
        cb(drogon::HttpResponse::newHttpJsonResponse(out));
    } catch (const std::exception& e) {
        Json::Value err;
        err["error"] = e.what();
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k500InternalServerError);
        cb(resp);
    }
}

void ApiController::listEvents(const drogon::HttpRequestPtr&,
                               std::function<void(const drogon::HttpResponsePtr&)>&& cb) {
    try {
        auto db = drogon::app().getDbClient();
        auto res = db->execSqlSync("SELECT id, name, display_unit, created_at FROM events ORDER BY created_at DESC LIMIT 50");
        Json::Value arr(Json::arrayValue);
        for (const auto& row : res) {
            Json::Value item;
            item["id"] = row["id"].as<std::string>();
            item["name"] = row["name"].as<std::string>();
            item["unit"] = row["display_unit"].as<std::string>();
            arr.append(item);
        }
        cb(drogon::HttpResponse::newHttpJsonResponse(arr));
    } catch (const std::exception& e) {
        Json::Value err;
        err["error"] = e.what();
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k500InternalServerError);
        cb(resp);
    }
}

void ApiController::getLayout(const drogon::HttpRequestPtr&,
                              std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                              const std::string& eventId) {
    try {
        auto db = drogon::app().getDbClient();
        auto res = db->execSqlSync("SELECT snapshot FROM layout_versions WHERE event_id = $1::uuid ORDER BY created_at DESC LIMIT 1", eventId);
        if (res.empty()) {
            Json::Value empty;
            empty["eventId"] = eventId;
            empty["snapshot"] = Json::Value(Json::nullValue);
            cb(drogon::HttpResponse::newHttpJsonResponse(empty));
            return;
        }
        Json::CharReaderBuilder builder;
        Json::Value snap;
        std::string raw = res[0]["snapshot"].as<std::string>();
        std::istringstream iss(raw);
        std::string errs;
        Json::parseFromStream(builder, iss, &snap, &errs);
        cb(drogon::HttpResponse::newHttpJsonResponse(snap));
    } catch (const std::exception& e) {
        Json::Value err;
        err["error"] = e.what();
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k500InternalServerError);
        cb(resp);
    }
}

void ApiController::saveVenue(const drogon::HttpRequestPtr& req,
                              std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                              const std::string& eventId) {
    auto json = req->getJsonObject();
    if (!json) {
        auto resp = drogon::HttpResponse::newHttpResponse();
        resp->setStatusCode(drogon::k400BadRequest);
        cb(resp);
        return;
    }
    try {
        auto db = drogon::app().getDbClient();
        Json::StreamWriterBuilder w;
        std::string bodyStr = Json::writeString(w, *json);
        db->execSqlSync(
            "INSERT INTO layout_versions (event_id, version_name, snapshot) VALUES ($1::uuid, 'autosave', $2::jsonb)",
            eventId, bodyStr);
        Json::Value ok;
        ok["saved"] = true;
        cb(drogon::HttpResponse::newHttpJsonResponse(ok));
    } catch (const std::exception& e) {
        Json::Value err;
        err["error"] = e.what();
        auto resp = drogon::HttpResponse::newHttpJsonResponse(err);
        resp->setStatusCode(drogon::k500InternalServerError);
        cb(resp);
    }
}

void ApiController::arrangeTables(const drogon::HttpRequestPtr& req,
                                  std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                  const std::string&) {
    auto json = req->getJsonObject();
    if (!json) {
        auto resp = drogon::HttpResponse::newHttpResponse();
        resp->setStatusCode(drogon::k400BadRequest);
        cb(resp);
        return;
    }

    auto venue = parseVenue((*json)["venue"]);
    auto allTables = parseTables((*json)["tables"]);
    std::vector<geometry::TableSpec> locked;
    for (const auto& t : allTables) {
        if (t.is_locked) locked.push_back(t);
    }

    arranger::ArrangeRequest areq;
    const auto& opts = (*json)["options"];
    areq.shape = parseShape(opts.get("shape", "round").asString());
    areq.table_width_cm = opts.get("tableWidthCm", 152.4).asDouble();
    areq.table_length_cm = opts.get("tableLengthCm", 152.4).asDouble();
    areq.capacity_per_table = opts.get("capacityPerTable", 8).asInt();
    areq.requested_tables = opts.get("requestedTables", 0).asInt();
    areq.target_guest_capacity = opts.get("targetGuestCapacity", 0).asInt();
    areq.table_spacing_cm = opts.get("tableSpacingCm", 91.4).asDouble();
    areq.walkway_width_cm = opts.get("walkwayWidthCm", 152.4).asDouble();
    areq.zone_id = opts.get("zoneId", "").asString();

    auto res = arranger::arrange_tables(venue, locked, areq);

    Json::Value out;
    out["diagnostics"] = res.diagnostics;
    Json::Value alts(Json::arrayValue);
    for (const auto& cand : res.alternatives) {
        Json::Value jc;
        jc["patternName"] = cand.pattern_name;
        jc["totalCapacity"] = cand.total_capacity;
        jc["comfortScore"] = cand.comfort_score;
        jc["symmetryScore"] = cand.symmetry_score;
        jc["utilizationScore"] = cand.utilization_score;
        jc["overallScore"] = cand.overall_score;

        Json::Value jtbls(Json::arrayValue);
        for (const auto& t : cand.tables) {
            Json::Value jt;
            jt["id"] = t.id;
            jt["name"] = t.name;
            jt["shape"] = shapeToString(t.shape);
            jt["xCm"] = t.x_cm;
            jt["yCm"] = t.y_cm;
            jt["widthCm"] = t.width_cm;
            jt["lengthCm"] = t.length_cm;
            jt["capacity"] = t.capacity;
            jt["isLocked"] = t.is_locked;
            jt["zoneId"] = t.zone_id;
            jtbls.append(jt);
        }
        jc["tables"] = jtbls;
        alts.append(jc);
    }
    out["alternatives"] = alts;
    cb(drogon::HttpResponse::newHttpJsonResponse(out));
}

void ApiController::assignGuests(const drogon::HttpRequestPtr& req,
                                 std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                 const std::string&) {
    auto json = req->getJsonObject();
    if (!json) {
        auto resp = drogon::HttpResponse::newHttpResponse();
        resp->setStatusCode(drogon::k400BadRequest);
        cb(resp);
        return;
    }
    auto oreq = parseOptimizeReq(*json);
    auto ores = optimizer::optimize_seating(oreq);
    cb(drogon::HttpResponse::newHttpJsonResponse(serializeOptimizeResult(ores)));
}

void ApiController::optimizeAll(const drogon::HttpRequestPtr& req,
                                std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                const std::string&) {
    auto json = req->getJsonObject();
    if (!json) {
        auto resp = drogon::HttpResponse::newHttpResponse();
        resp->setStatusCode(drogon::k400BadRequest);
        cb(resp);
        return;
    }
    auto oreq = parseOptimizeReq(*json);
    auto ores = optimizer::optimize_seating(oreq);
    cb(drogon::HttpResponse::newHttpJsonResponse(serializeOptimizeResult(ores)));
}

void ApiController::validateAll(const drogon::HttpRequestPtr& req,
                                std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                const std::string&) {
    auto json = req->getJsonObject();
    if (!json) {
        auto resp = drogon::HttpResponse::newHttpResponse();
        resp->setStatusCode(drogon::k400BadRequest);
        cb(resp);
        return;
    }
    auto venue = parseVenue((*json)["venue"]);
    auto tables = parseTables((*json)["tables"]);
    auto geoIssues = geometry::validate_layout(venue, tables);

    auto oreq = parseOptimizeReq(*json);
    auto seatViols = optimizer::validate_seating(oreq, oreq.existing_assignments);

    Json::Value out;
    Json::Value issues(Json::arrayValue);
    for (const auto& gi : geoIssues) {
        Json::Value j;
        j["source"] = "geometry";
        j["severity"] = gi.severity;
        j["message"] = gi.message;
        issues.append(j);
    }
    for (const auto& sv : seatViols) {
        Json::Value j;
        j["source"] = "seating";
        j["severity"] = sv.severity;
        j["message"] = sv.message;
        issues.append(j);
    }
    out["issues"] = issues;
    out["valid"] = issues.empty();
    cb(drogon::HttpResponse::newHttpJsonResponse(out));
}

void ApiController::updateAssignments(const drogon::HttpRequestPtr& req,
                                      std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                                      const std::string& eventId) {
    assignGuests(req, std::move(cb), eventId);
}
