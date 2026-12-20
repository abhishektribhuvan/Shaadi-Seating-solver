#pragma once

#include <drogon/HttpController.h>

class ApiController : public drogon::HttpController<ApiController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(ApiController::health, "/api/health", drogon::Get);
    ADD_METHOD_TO(ApiController::optionsCors, "/api/{path}", drogon::Options);
    ADD_METHOD_TO(ApiController::createEvent, "/api/events", drogon::Post);
    ADD_METHOD_TO(ApiController::listEvents, "/api/events", drogon::Get);
    ADD_METHOD_TO(ApiController::getLayout, "/api/events/{1}/layout", drogon::Get);
    ADD_METHOD_TO(ApiController::saveVenue, "/api/events/{1}/venue", drogon::Put, drogon::Post);
    ADD_METHOD_TO(ApiController::arrangeTables, "/api/events/{1}/arrange-tables", drogon::Post);
    ADD_METHOD_TO(ApiController::assignGuests, "/api/events/{1}/assign-guests", drogon::Post);
    ADD_METHOD_TO(ApiController::optimizeAll, "/api/events/{1}/optimize", drogon::Post);
    ADD_METHOD_TO(ApiController::validateAll, "/api/events/{1}/validate", drogon::Post);
    ADD_METHOD_TO(ApiController::updateAssignments, "/api/events/{1}/assignments", drogon::Put);
    METHOD_LIST_END

    void health(const drogon::HttpRequestPtr& req,
                std::function<void(const drogon::HttpResponsePtr&)>&& cb);
    void optionsCors(const drogon::HttpRequestPtr& req,
                     std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                     const std::string& path);
    void createEvent(const drogon::HttpRequestPtr& req,
                     std::function<void(const drogon::HttpResponsePtr&)>&& cb);
    void listEvents(const drogon::HttpRequestPtr& req,
                    std::function<void(const drogon::HttpResponsePtr&)>&& cb);
    void getLayout(const drogon::HttpRequestPtr& req,
                   std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                   const std::string& eventId);
    void saveVenue(const drogon::HttpRequestPtr& req,
                   std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                   const std::string& eventId);
    void arrangeTables(const drogon::HttpRequestPtr& req,
                       std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                       const std::string& eventId);
    void assignGuests(const drogon::HttpRequestPtr& req,
                      std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                      const std::string& eventId);
    void optimizeAll(const drogon::HttpRequestPtr& req,
                     std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                     const std::string& eventId);
    void validateAll(const drogon::HttpRequestPtr& req,
                     std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                     const std::string& eventId);
    void updateAssignments(const drogon::HttpRequestPtr& req,
                           std::function<void(const drogon::HttpResponsePtr&)>&& cb,
                           const std::string& eventId);
};
