# Public pilot deployment

Use a separate Neon database and a Render Free Docker service. Keep the local database private.

1. Import render.yaml as a Blueprint and set DATABASE_URL privately in Render. Keep the connection string out of Git, client variables and logs. No visitor password is required.
2. The Rust process checks the database certificate, migrates the database and inserts missing venue listings. Only the local gateway receives the generated proxy token.
3. Check that /healthz, / and /api/venues return 200 without authentication. Confirm public details contain no private reviews and public writes return 405.
4. Deploy reviewed commits manually. The hosted gateway caches listing fields for one minute. Reviews written in the public UI stay in page memory until refresh.

Free services may sleep. Check the service and database quotas before increasing traffic.
