FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY deploy/account.mjs /deploy/account.mjs
COPY frontend/ ./
RUN npm run build -- --mode pilot

FROM rust:1-bookworm AS api
WORKDIR /api
COPY backend/ ./
RUN cargo build --release --features sqlx/tls-rustls-ring-webpki

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=ui /ui/dist ./dist
COPY --from=api /api/target/release/vibelens-api ./
COPY backend/migrations ./migrations
COPY deploy/server.mjs deploy/gateway.mjs deploy/account.mjs ./
USER node
CMD ["node","server.mjs"]
