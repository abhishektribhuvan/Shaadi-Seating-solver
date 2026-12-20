cmake_minimum_required(VERSION 3.20)
project(shaadi_seating_backend LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

option(BUILD_SERVER "Build Drogon HTTP REST server" ON)

add_library(shaadi_geometry STATIC
    engine/geometry/src/geometry.cpp
)
target_include_directories(shaadi_geometry PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/engine/geometry/include
)

add_library(shaadi_arranger STATIC
    engine/arranger/src/arranger.cpp
)
target_include_directories(shaadi_arranger PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/engine/arranger/include
)
target_link_libraries(shaadi_arranger PUBLIC shaadi_geometry)

add_library(shaadi_optimizer STATIC
    engine/optimizer/src/optimizer.cpp
)
target_include_directories(shaadi_optimizer PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/engine/optimizer/include
)
target_link_libraries(shaadi_optimizer PUBLIC shaadi_geometry)

enable_testing()
add_executable(engine_tests tests/engine_tests.cpp)
target_link_libraries(engine_tests PRIVATE shaadi_geometry shaadi_arranger shaadi_optimizer)
add_test(NAME EngineTests COMMAND engine_tests)

if(BUILD_SERVER)
    find_package(Drogon CONFIG REQUIRED)
    add_executable(shaadi_server
        server/main.cpp
        server/controllers/ApiController.cpp
    )
    target_include_directories(shaadi_server PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/server
    )
    target_link_libraries(shaadi_server PRIVATE
        Drogon::Drogon
        shaadi_geometry
        shaadi_arranger
        shaadi_optimizer
    )
endif()
