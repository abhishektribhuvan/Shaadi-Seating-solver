FROM drogonframework/drogon:latest AS builder

WORKDIR /app
COPY . .

RUN cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SERVER=ON && \
    cmake --build build -j$(nproc) && \
    ctest --test-dir build --output-on-failure

FROM drogonframework/drogon:latest
WORKDIR /app
COPY --from=builder /app/build/shaadi_server /usr/local/bin/shaadi_server
COPY --from=builder /app/migrations /app/migrations

EXPOSE 8080
CMD ["shaadi_server"]
