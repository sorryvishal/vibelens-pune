# Free pilot deployment

Use a separate empty Neon Free database and a Render Free Docker web service. Keep the original local database private.

1. Create a Neon project and obtain its direct PostgreSQL connection string. Use a dedicated database for this service. The hosted Rust process enforces full TLS certificate and hostname verification.
2. Import the repository as a Render Blueprint using [render.yaml](../render.yaml). Confirm the web service is on Free. Set DATABASE_URL only in Render's secret settings. The service generates PILOT_PASSWORD. Never put either value in Git, browser code, issue reports or screenshots.
3. Check that the Docker build succeeds. The API migrates the new database and inserts missing venue listings at startup. It does not seed user reviews.
4. Confirm /healthz returns 200 and that unsigned requests to the home page and venue list require authentication. Use the username `pilot` and the generated password over HTTPS. Share access privately.
5. Verify the venue list, fare controls and a consented test review. All pilot users see shared reviews. Rotate the password to revoke group access. Keep auto-deployment off and deploy reviewed commits manually.

Free services have usage limits and may sleep. If startup fails, check provider health, connection settings and quota. Roll back to a known working image only if it is compatible with the current database schema. Do not roll back migrations by dropping tables.
