# Phase 1 • Optional accounts

Guests can browse, filter, save, add fares, create rooms, vote and copy invitations without a session. Open **Saved → Sync across devices** or use the sync action in an existing room. Dismissal leaves guest state alone.

## Safe operation

Rust runs migrations automatically only on a non-hosted local database named `vibelens_test_` followed by 32 hexadecimal characters. The test harness creates a new random database and drops that database on completion. The personal database and hosted databases receive no schema changes on application startup. Databases with the original five migrations continue to support guest planning. The account endpoints return an explicit unavailable response there. A new blank non-test database now needs separate schema provisioning.

Before any future non-test rollout, obtain owner approval, back up the database, verify a restoration in isolation, review migrations 0006 and 0007 and use a controlled SQLx migration process. Do not run the SQL manually outside the migration ledger. No deployment or production migration is part of this phase.

## Email and identity

Set environment variables on the server process. The application does not read an environment file automatically. The template contains no secrets.

- `VL_MAIL_MODE=disabled` is the default. Missing or incomplete configuration disables registration, resend and password recovery. Existing verified users can still sign in on an enabled database.
- `VL_MAIL_MODE=capture` works only on an isolated test database. The in-memory transport retains at most 100 messages until read or process exit. The isolated runner consumes messages directly using its random service credential. Both web gateways reject capture requests. Never log the captured bodies. The test link points at the isolated Chrome preview on port 4193. Run `powershell.exe -NoProfile -File backend/api.ps1 webtest` for a local end-to-end exercise.
- `VL_MAIL_MODE=smtp` requires `VL_SITE_ORIGIN` (canonical HTTPS origin without trailing slash or path), `VL_SMTP_HOST` (implicit TLS relay, port 465), `VL_SMTP_FROM` (authorized sender), `VL_SMTP_USER` and `VL_SMTP_PASSWORD`. Set all five explicitly. No insecure fallback. Windows uses native TLS and Linux uses Rustls. SMTP is never selected by the disposable test runner.
- SMTP delivery runs on a worker with a bounded in-process queue. Failure logs contain no recipient, body, token or credentials. The generic UI response does not promise delivery. A crash can lose queued messages. Monitor failures, test real delivery in staging and use resend. No durable delivery or automatic retries are claimed.

Registration requests an email first. The recipient sets a password when verifying. Request links expire in 30 minutes. New links replace prior ones for the same purpose. Links use URL fragments, removed before rendering, and require form submission. Passwords use Argon2id. The database stores SHA-256 digests of random 256-bit reset, verification and session tokens. Reset clears sessions and queues a security notification. Unverified addresses are currently retained even after tokens expire. Decide a cleanup window before release.

Google sign-in remains disabled. The identity table reserves unique provider subjects. There is no OAuth dependency, callback or automatic account linking. Require verified ownership, explicit linking consent and reauthentication before implementing any provider. MFA is deferred pending enrollment and recovery design.

## Sessions and data

The Node and Vite gateways require exact origin, host, same-origin fetch metadata, JSON POST and the custom account action header. They discard caller authorization and forward only the parsed customer session through a dedicated internal header. Service authorization remains separate. Cookies use `__Host-vl`, Secure, HttpOnly, SameSite=Lax, Path=/ and a seven-day expiry. The Rust API listens on loopback and rejects raw browser cookies and origins. Use HTTPS outside loopback. Session revocation, password change and deletion are server-side.

PostgreSQL limits account traffic per client and credential attempts per normalized address. Only enable forwarded addresses behind a verified appending proxy. Otherwise clients share the last-hop address. Limits are 90 account requests per client, eight sign-ins per address, four registration/resends and four recovery requests per address in ten minutes. Account limits are separate from guest writes.

Sync is user-initiated. One revisioned snapshot contains saved venue IDs, applied return fares, area, category, budget and up to two comparison IDs. It does not upload location, search text, room secrets, participant keys or reviews. Merge combines saved IDs, asks about conflicting fares and plans and rejects stale writes. Keeping data separate does not upload anything. Replacing the device copy requires confirmation. Removing an item locally does not delete it from a subsequent union merge. Sign-out leaves local copies in place. Use the existing clear-device control on shared devices.

The original tab remains usable. A short-lived session-storage return record supports same-tab email navigation for up to 30 minutes. It includes the internal path (possibly an invitation), plan, search and Saved view. Only an email request creates this record. The client clears it on use, sign-in, sign-out or an explicit device-data clear. An active timer removes expired records, and reloading checks the original deadline. Browser suspension can delay removal. The email proof is sent only to its matching verification or reset endpoint and discarded when leaving that action. Do not use an external return URL. Browser storage denial, closing the tab, using a different browser and unsaved form input limit recovery. Account export covers the email, session inventory and synced snapshot. Deleting an account removes its dependent records. It does not delete independent guest contributions.

Room invitations are bearer links. A join link permits reading and joining. A private per-tab participant key controls that participant's edits. A separate view-only link permits reading only. Older rooms without a permission row keep their original join behavior. Room links expire after 48 hours. Anyone with the appropriate link can read nicknames, budgets, preferences and votes.

## Recorded design and release decisions

- Phase 3 has no artificial skeleton delay or travelling border. Morph only the custom Dropdown. Native selects stay native. Confetti applies once after a confirmed check-in publication and never under reduced motion.
- Phase 4 owner, business, contact, grievance and legal unknowns require `[TODO — REQUIRES OWNER / LEGAL COUNSEL INPUT]`. No compliance claim is approved.
