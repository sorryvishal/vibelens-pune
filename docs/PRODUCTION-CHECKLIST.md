# VibeLens website readiness review

## 27 December 2026 · Current local verification

This section supersedes earlier results below. The baseline includes existing uncommitted work on 398414d. Changes were tested in isolated builds, with randomly named PostgreSQL databases and loopback Chrome. The running preview was left alone. No schema changes.

- **Shared plans.** Before the fix, a test submitted a vote for a venue without a price and received HTTP 200. The Rust handler now checks a priced venue against the submitting member and other members' venue limits, areas and categories inside the room lock. Invalid updates receive 422. Updating preferences clears an incompatible personal vote. Private fares are client-only. Other people's total costs cannot be guaranteed.
- **Privacy.** Room and check-in reads use explicit SQL field lists. Direct gateway traffic ignores forwarded IPs by default. Behind a proxy, see [deployment notes](../deploy/README.md) before allowing public traffic. Three public JPEG previews use the same credits as the detail photos. The pilot artifact test checks the permitted images against public originals and rejects private paths.
- **Freshness and UX.** The integration test caught a new report failing to appear immediately because the page clock could trail the server timestamp by a refresh interval. Summaries now use at least the response receipt time and continue to reject future reports. Storage errors are visible from Home. Existing menu, hours, location and uncertainty rules remain.
- **Recovery.** A fresh local custom-format backup restored into an isolated database in one transaction. Counts for all five application tables and successful migrations matched. A checksum of ordered venue rows matched. Ownership, grants, off-device recovery and recovery time objectives were outside this drill.
- **Regression checks.** 69 HTTP checks, 7 gateway/client tests, budget, outing, location, TypeScript, lint, pilot and local builds, 34 menu checks and the end-to-end browser/database suite passed. The pilot browser suite passed at 320, 500, 838 and 1366 CSS pixels. No physical phone or screen reader was tested.

### Comparable load runs

Three runs per version. Each run includes 1,224 mixed warm reads and 96 uncached health probes. The load mix retained full-size photos to keep comparisons consistent. Each version had zero errors. Median of the three per-run p95s in milliseconds follows, with ranges in parentheses.

| Workload | Before | After |
|---|---:|---:|
| 4 concurrent | 5.1 (3.7–10.5) | 4.5 (3.5–4.7) |
| 16 concurrent | 13.5 (10.4–84.2) | 12.2 (11.1–14.1) |
| 48 concurrent | 32.3 (28–96.4) | 26.2 (23.1–32.6) |
| Database health | 34.4 (24.7–65.7) | 30.4 (29.8–37.3) |

Short runs on one laptop varied widely. No production throughput or latency improvement is inferred. The three card assets together dropped from 1,048,861 to 299,321 bytes. Gateway Brotli entry JS changed from 82,933 to 83,205 bytes. No field LCP, INP or CLS measurement.

### Release gates

1. Retain a last-known-good application build. On an isolated staging copy verify proxy identity handling, cross-user rate limits and the public artifact allowlist. Never upload the ordinary private preview.
2. Run an authorized hosted recovery exercise, then verify real device accessibility and cold-load performance. For a failed release restore the previous compatible application build, check health, catalog, room updates and consented check-ins. Never automatically restore old data over newer writes.
3. Confirm venue-specific evidence gaps in [the venue register](VENUE-SOURCES.md). Keep uncertain schedules and third-party prices labelled.
4. Keep bounded GET retries and member upserts. Creation and check-in POSTs are not automatically replayed. Manual duplicates after lost responses still need a durable idempotency design. Add cross-instance rate limits and coordinated invalidation before replicating the server. Introduce queues or tracing if workload or incident evidence warrants them.

## Earlier baseline and decisions

Local review of the working tree based on 398414d. The browser filters 15 places in memory. The pilot Node gateway serves a public projection from a loopback Rust API backed by PostgreSQL. The local preview has additional private capabilities. Only the pilot build is a candidate for distribution.

## Performance

| # | Item | Decision and evidence |
|---|---|---|
| 1 | Redis | Defer. The gateway already shares in-flight catalog reads and caches the projection for 60 seconds. Reconsider if multiple instances overload the database. |
| 2 | Search debounce | Skip. Typing filters a small array with no request per keystroke. A delay would slow feedback. |
| 3 | Lazy images | Added native deferral to listing images. Keep featured images eager. Also split city lookup out of startup until a usable location reading. |
| 4 | WebP | Deferred. The three credited JPEGs total about 1.05 MB. Compare resize and encoding quality on these originals before changing formats and credit metadata. Never convert the restricted set for distribution. |
| 5 | Pagination | Defer for the catalog. Ranking, filters and comparison use the whole set. Detail reports and recent check-ins already have limits. Move filtering and ordering server-side before paging a larger catalog. |
| 6 | N+1 queries | No per-card read found. The list comes from one catalog query. Details and reports load on demand. Check query plans again with representative growth. |
| 7 | Brotli | Added quality 6 alongside gzip for reusable text over 512 bytes. Negotiate per client and vary by encoding. Avoid compressing images or private dynamic responses. |

## User experience

| # | Item | Decision and evidence |
|---|---|---|
| 8 | Skeletons | Added place placeholders with an accessible loading status only while awaiting data. |
| 9 | Optimistic UI | Saves already update locally. Keep shared writes pending until acknowledged to avoid indicating a failed post succeeded. |
| 10 | Layout stability | Reserved media and placeholder space. No field CLS measurement. Content length and result count can still change height. |
| 11 | Responsive layouts | Retained breakpoints. Browser checks include narrow phones, landscape and desktop. |
| 12 | Empty states | Kept reset, edit and retry paths. Room refresh errors now clear on recovery independently of write errors. |
| 13 | Transitions | Existing menu transitions and reduced motion tested. No added wait for animation. |

## Security

| # | Item | Decision and evidence |
|---|---|---|
| 14 | Argon2id | No user passwords in this login-free flow. |
| 15 | Server secrets | Proxy credentials and database access stay server-side. Public route and field allowlists remain. Tests exercise filtering. Keep invite links private. |
| 16 | RBAC | No account roles. Existing room links confer access. Revisit authorization before adding privileged actions. |
| 17 | SQL injection prevention | Reviewed SQLx parameter binding in request handlers. Retain bound values. This inspection is not an exhaustive security audit. |
| 18 | Rate limiting | Existing per-process write limits. Added Retry-After for gateway throttling. Verify proxy handling of forwarded addresses before exposure. Limits reset on restart and are independent across replicas. |
| 19 | Secure cookies | No session cookies. Member identity is tab-scoped in sessionStorage. Revisit cookie flags and CSRF controls if sessions are introduced. |

## Scaling

| # | Item | Decision and evidence |
|---|---|---|
| 20 | Horizontal scaling | Defer until sustained demand. Budget aggregate database connections and coordinate rate limits first. |
| 21 | Job queues | Existing periodic expiry work is small. No demonstrated durable background job backlog. |
| 22 | Stateless servers | PostgreSQL holds durable shared data. Cache and limiter state remain process-local. No claim of replica equivalence. |
| 23 | Load balancing | No second instance to balance locally. |
| 24 | Circuit breakers | Defer. Existing upstream deadlines and bounded retries plus new cancellation and serialized room polling limit repeated work. Measure sustained upstream failures first. |
| 25 | Idempotency | Membership updates already upsert by room and member. Client never replays writes automatically. A manually repeated create or check-in after a lost response can still duplicate data. Durable deduplication needs a request key and retention policy. |

## Reliability

| # | Item | Decision and evidence |
|---|---|---|
| 26 | Backups | Unverified. Define acceptable data loss and recovery time and rehearse an isolated restore before release. Test database recreation does not prove recovery. |
| 27 | Structured logs | Added gateway 5xx JSON with fixed route family, status and duration. Exclude raw URLs, invite codes, bodies and credentials. |
| 28 | OpenTelemetry | Deferred. Local timing and failure logs answer the current questions without an exporter or new dependencies. |
| 29 | API timeouts | Existing gateway 8 s and browser 9 s per attempt. GET may retry twice. Added cancellation during reads and backoff, and scheduled room polling after completion. |
| 30 | Integration tests | Extended gateway, browser and client tests. Added a loopback stress path using the disposable database harness. |
| 31 | Automated rollback | Deferred. Deployment is suspended. Rehearse a previous build against compatible migrations before enabling any automatic rollback. |
| 32 | p95 latency | Local measurements below. No production objective or capacity claim. |

## Reproduction and limits

With existing dependencies and local PostgreSQL, run `npm.cmd --prefix frontend run build -- --mode pilot` before `./backend/api.ps1 stress`. Inspect frontend/dist before any distribution. The tested pilot contained only goodluck.jpg, roopali.jpg and vaishali.jpg as photos. Ordinary `npm.cmd run build` restores a private preview and must stay local.

Vite reported 133.44 kB gzip for the original pilot entry and 85.40 kB after splitting. Location lookup adds 48.20 kB gzip on demand. Actual gateway entry sizes were 84,568 bytes gzip and 79,780 bytes Brotli. The split reduces startup work for users who do not use distance.

| Final loopback run | Requests | p95 |
|---|---:|---:|
| Warm mixed reads, 4 concurrent | 72 | 17 ms |
| Warm mixed reads, 16 concurrent | 288 | 48 ms |
| Warm mixed reads, 48 concurrent | 864 | 126.5 ms |
| Uncached database health checks | 96 | 107.5 ms |

Zero mixed-read errors. These short runs include cached assets and catalog reads on the same laptop. Health checks use a trivial query. They exclude production network latency, sustained writes and cold starts. No before/after latency claim.

Other checks run with `./backend/api.ps1 test`, `./backend/api.ps1 webtest`, `node --test deploy/gateway.test.mjs frontend/tests/api.mjs`, the budget, nearby and outing scripts in frontend/tests, lint and the installed TypeScript checker. Browser tests use simulated conditions. Real devices and hosted configuration still need separate verification.
