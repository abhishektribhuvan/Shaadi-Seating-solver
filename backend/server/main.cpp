#include <drogon/drogon.h>
#include <cstdlib>
#include <iostream>

int main() {
    const char* port_env = std::getenv("PORT");
    uint16_t port = port_env ? static_cast<uint16_t>(std::atoi(port_env)) : 8080;

    const char* pg_host = std::getenv("PGHOST");
    const char* pg_port = std::getenv("PGPORT");
    const char* pg_db = std::getenv("PGDATABASE");
    const char* pg_user = std::getenv("PGUSER");
    const char* pg_pass = std::getenv("PGPASSWORD");

    auto& app = drogon::app();
    app.addListener("0.0.0.0", port);

    if (pg_host && pg_db && pg_user) {
        std::string conn =
            std::string("host=") + pg_host +
            " port=" + (pg_port ? pg_port : "5432") +
            " dbname=" + pg_db +
            " user=" + pg_user +
            " password=" + (pg_pass ? pg_pass : "");
        app.createDbClient("postgresql", pg_host,
                           static_cast<unsigned short>(pg_port ? std::atoi(pg_port) : 5432),
                           pg_db, pg_user, pg_pass ? pg_pass : "", 4, "", "default");
        std::cout << "[ShaadiServer] Configured PostgreSQL client for " << pg_host << "/" << pg_db << "\n";
    }

    // Global CORS post-handling advice
    app.registerPostHandlingAdvice([](const drogon::HttpRequestPtr&, const drogon::HttpResponsePtr& resp) {
        resp->addHeader("Access-Control-Allow-Origin", "*");
        resp->addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        resp->addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    });

    std::cout << "[ShaadiServer] Listening on 0.0.0.0:" << port << "\n";
    app.run();
    return 0;
}
