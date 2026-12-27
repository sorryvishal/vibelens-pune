# VibeLens audit action plan

Starting point is the existing uncommitted readiness work on 398414d. Preserve that work. Use installed tools, synthetic test inputs and loopback only. No credential access, deployment or photo distribution.

| Order | Priority | Deliverable | Acceptance check | Status |
|---|---|---|---|---|
| 1 | P0 | Distance and coverage | Separate unknown pins from radius matches, handle coarse readings and test all seeded categories | Unit checks passed. Three approximate pins checked. See [branch evidence](VENUE-SOURCES.md). |
| 2 | P0 | Evidence | Distinguish a dated schedule from live opening, and one visit from a recurring pattern | Unit checks passed. Earlier schedules labelled as scheduled. Historical reports count distinct IST dates. |
| 3 | P1 | Browser support | Fetch, cancellation and timeout work without newer AbortSignal helpers | Four request tests passed, including a simulated legacy browser. |
| 4 | P1 | Group costs | Include private return fares in personal affordability, avoid claiming a group total and expose more voting options | Chrome verified ₹250 + ₹80 exceeds ₹300, ₹250 + ₹50 fits, all four choices accessible, no fare field transmitted. |
| 5 | P1 | Release safeguards | Verify pilot contents, tests, lint, type checking, responsive interactions and CI coverage | Passed locally. Added pilot artifact and Chrome checks to the workflow. Hosted execution pending. |
| 6 | P2 | Release preparation | Record verification gaps, owners and criteria for a later controlled pilot | Follow-up gates recorded below. External verification pending. |

## Changes to the plan after verification

- The original seed lacked three cinema pins. The 26 December update adds approximate points. Missing pins remain outside the within-radius count. Flag boundary cases using the location accuracy, and withhold matches when the reading is as broad as the requested radius.
- Same-day checks use the IST date. Older schedules are labelled as scheduled, missing or invalid dates remain unknown. Scheduled now reflects weekly hours, including historical schedules. It does not verify live openings or holidays. Avoid deriving an expiry threshold from synthetic tests.
- Group membership still shares the entered limit. The private calculation checks the joined member's budget and blocks a new over-budget vote. An existing vote can be removed. Other members' travel costs are unknown. Do not send individual fares to resolve this.
- Chrome revealed 557 px content in a 500 px viewport after a menu closed. Constrained quick menus and added the failing width to the permanent test set. The harness uses explicit iframe widths because Chrome enforced a minimum window size.
- The credential-based suite was excluded. Added a separate pilot test using fake API responses, a simulated location, a fresh Chrome profile and loopback delivery. This covers the UI contract only.

## Verification log

Passed local TypeScript, lint, git diff whitespace check, budget, nearby, outing, four client and two gateway tests. The new pilot suite passed at 320, 500, 838 and 1366 CSS pixels, including menu bounds, Escape focus, radius changes, cost edits and voting. The pilot entry measured 86.39 kB gzip. This is a build size, not a latency result.

To repeat without touching private preview output, run from the root with existing dependencies and Chrome installed.

```powershell
node frontend/tests/budget.mjs
node frontend/tests/nearby.mjs
node frontend/tests/outing.mjs
node --test deploy/gateway.test.mjs frontend/tests/api.mjs
npm.cmd run lint
# Use an already installed TypeScript compiler
tsc -p frontend
npm.cmd --prefix frontend run build -- --mode pilot --outDir dist/audit-public
node frontend/tests/pilot.mjs dist/audit-public
```

The standalone compiler was available in the local npm cache. It is not pinned in the project. Ordinary npm run build creates the private local dist and replaces its contents. Never distribute it. The pilot check compares three public images byte for byte and rejects unexpected files and private path references.

## Remaining gates in priority order

1. **P0 · Catalog maintainer.** Confirm the R Deccan entrance and conflicting Wadeshwar opening time. Recheck third-party prices in person. The [26 December sources](VENUE-SOURCES.md) cover 15 branches. The seed refresh preserves manual values. Move name-based pins to stable identifiers in a later schema revision.
2. **P1 · Field pilot.** Get permission and record attribution for each restricted photo before expanding the public allowlist. Collect observations across independent Pune dates. Ask five testers to distinguish unknown, scheduled and reported states, calculate a total and remove an over-budget vote. Record failures anonymously. Review whether dates, seating and price evidence support a recurring pattern before defining thresholds.
3. **P1 · Engineering.** Pin TypeScript when package changes are permitted and require the separate compiler check in CI. Run existing PostgreSQL and full website suites on an isolated authorized database. Confirm migration, recovery and concurrent room updates. Check actual Android devices, screen readers, keyboard access, contrast, zoom and reduced motion. Verify the hosted CI runner has Chrome before release.
4. **P1 · Privacy and reliability.** Before a shared pilot, test proxy address trust, throttling and expiry through the authorized staging path. Specify room revocation, check-in deletion, moderation and retention. Test lost acknowledgements and duplicate submissions before deciding on durable request keys. Keep shared totals unconfirmed unless members can explicitly confirm affordability.
5. **P2 · Operations before public release.** Agree acceptable data loss and downtime, restore an isolated backup, rehearse rollback against compatible migrations and verify logging redaction. Define incident owner and escalation. Measure cold starts and sustained reads and writes independently. Collect mobile and desktop LCP, INP and CLS with consent. Make infrastructure decisions from measured bottlenecks only.
