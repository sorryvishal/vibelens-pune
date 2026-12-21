# Public pilot deployment

Use a separate Neon database and a Render Free Docker service. Keep the local database private.

1. Import render.yaml as a Blueprint and set DATABASE_URL privately in Render. Keep the connection string out of Git, client variables and logs. No visitor password is required.
2. The Rust process checks the database certificate, migrates the database and inserts missing venue listings. Only the local gateway receives the generated proxy token.
3. Check that /healthz, / and /api/venues return 200 without authentication. Confirm public details contain no private reviews and the private observations write path returns 405.
4. Deploy reviewed commits manually. The hosted gateway caches listing fields for one minute. Reviews written in the public UI stay in page memory until refresh.

Free services may sleep. Check the service and database quotas before increasing traffic.

## Local stress test

Build with `npm --prefix frontend run build -- --mode pilot`, start the local Rust API on 127.0.0.1:8787 with the seeded local database, then run `node deploy/stress.mjs`. The test uses the local proxy token from the environment or the Windows VibeLens token file. It listens only on loopback and takes no target URL.

Each run checks gzip, identity, HEAD and cache headers. It then sends 1,088 warm requests across 4, 16 and 48 concurrent clients and 96 uncached health checks at concurrency 8. The health check exercises a simple PostgreSQL query. The mixed test uses a cached venue catalog and does not measure production capacity, browser rendering, slow networks or cold starts.
