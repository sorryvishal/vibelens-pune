# VibeLens Pune • Pre-release engineering and risk review

**29 December 2026, Pune time · Local candidate on `pre-release-upgrade`**

**Release decision — keep public access paused.** The technical audit cannot establish permission to publish, delivery of real email, production recovery or legal compliance. No live account migration, release, credential change, outgoing test email or deployment took place.

## 1. Architecture and outcomes

| Phase | Evidence and outcome |
| --- | --- |
| 0 · Inspect | Read-only baseline preserved at `7c70e91`. The site had guest discovery, local saves, comparison, map handoff, structured reports and link-based group planning. The loopback API credential authenticated the gateway. No customer authentication was implied. No edits attributed to the audit itself. |
| 1 · Accounts | `30c7955` adds optional email verification, password setup, recovery, change, sessions, export, deletion and explicit sync with revision and conflict checks. Migrations 0006 and 0007 cover identity, account data and room permissions. Join and viewer links have different server permissions. Legacy invitations retain join behavior. TypeScript is pinned. See [account setup and limitations](AUTH.md). |
| 2 · Interface | `adb3fa9` standardizes Night, Sun, Foam and Paper, responsive spacing, typography, controls, focus and reduced motion. Titles follow views. A local 1200 × 630 social graphic, Open Graph and X tags and a configured gateway origin keep shared-plan details out of previews. |
| 3 · Motion | `99c52b3` adds CSS and Web Animations helpers, validation feedback and browser regression tests. Fifteen interactions fit existing controls. Five have no applicable UI or were expressly excluded. No artificial delay or animation package. |
| 4 · Risk and access | The local changes add accessible draft notices and credits, explain sharing, limit data transfers, isolate media, improve focus and contrast, and test both execution modes. No dependency or schema change. |

**Running path.** React 19, TypeScript 6.0.3, Vite 8 and CSS form the website. Local Vite and the Node pilot gateway use the same account proxy. The pilot gateway has an asset allowlist, short catalog cache, compression and separate public routes. A loopback Rust service uses Axum, Tokio and SQLx with PostgreSQL. The browser never needs a service token. The Dockerfile and Render blueprint describe a possible installation. They cannot verify current hosting, database vendor, region, subprocessors, TLS termination or provider logging. Neither Render nor Neon was contacted to inspect production.

**Access model.** Guests need no login to explore, compare, save locally, choose directions or participate via a join link. Optional accounts use passwords and emailed verification and recovery. Google sign-in is hidden and MFA is absent. A reserved identity table does not implement OAuth. Room permissions and per-member keys work independently of accounts. A forwarded invite grants access. A guest is not guaranteed anonymity.

## 2. Data, recipients and controls

| Flow | Data and destination | Lifetime and limits |
| --- | --- | --- |
| Browsing | Same-origin requests for catalog, details and check-ins. Search and ranking run in the page. Plan URLs can encode area, category, budget and comparison IDs. Copying a summary can include totals. | URLs can persist in history, messages and upstream logs. Social previews use a neutral public URL. Copying does not send a message. |
| Saving | `vibelens:tab:v1` holds venue IDs and applied return fares in local storage. A previous session-storage copy can be read for compatibility. | Until cleared or evicted. The clear action removes both copies and a pending account return. Sign-out leaves device data. Write failures have a visible warning. |
| Location | An explicit radius choice or Locate me requests a browser position. The local city index and distance calculations run in the page. No coordinates enter venue queries, room updates or account sync. | Clear distance or Turn off discards the reading. Browser permissions can outlive the page. Device location providers are outside this code. |
| Directions | Opening the section alone does not contact Google. Showing a map or route sends Google an IP address and destination. Routes add travel mode and the chosen origin. Device coordinates require an additional choice. Four decimal places can still identify a building. Motorbike directions open separately. | The frame receives no geolocation permission or referrer. Changing inputs hides the frame. Collapsing the section clears the start and device selection. Provider cookies and retention are outside app control. |
| Local review | A note and/or spend plus server time go to the local installation’s database. Other users of that installation can read them. | Latest 20 shown. No automatic local-review expiry verified. The public gateway excludes these records and blocks the observation route. |
| Pilot private note | Page memory only, up to 20 per venue. No publishing or database write. | Switching places within the page preserves the note. A full reload clears it. |
| Public check-in | An initially unchecked confirmation precedes publishing venue, time, seating, optional conversation, outdoor condition and spend. No free text, account or GPS required. | Up to 100 reports per venue from the last 30 days, latest 10 in details. Time and venue can identify a visitor. No self-service withdrawal. A reporting and removal route remains a release blocker. |
| Friends | Title, join and viewer codes, nickname, budget, optional area, category, atmosphere and vote. A tab-scoped member key is created on joining. | Rooms last 48 hours with up to 20 members. A key can survive reload or disappear on tab closure or storage denial. Recipients can make copies. |
| Account | Email, salted Argon2id hash, session and one-use token digests, rate buckets and an explicit sync snapshot. The snapshot contains saved IDs, fares, plan and comparison IDs. It excludes searches, precise location, room keys and reviews. | Seven-day session, 30-minute email links. Export and deletion cover the account. Guest contributions, local files, mail and backup copies have separate lifetimes. Unverified addresses currently lack automatic expiry. |
| Return after email | Requesting an email can save the view, search, plan and internal invitation path under `vl:account-return` in session storage. The link proof arrives in a fragment and goes only to the matching operation. | 30-minute maximum for reuse. Cleared on use, login, sign-out or device-data clear. Tab suspension can delay timer cleanup. |
| Operations | Network addresses reach the gateway. Guest limits use temporary counters. Account limits use client or address digests. Gateway events use fixed route groups, status, failure duration and p95 summaries per 100 requests. | Those event fields omit paths, codes, request bodies and email. Other logging layers remain unverified. Cleanup of expired rooms, reports, sessions, tokens and auth rate buckets is attempted at startup and hourly while running. Database expiry does not guarantee erasure from backups. |

The only first-party website session cookie found was `__Host-vl`, host-only at path `/` with Secure, HttpOnly and SameSite=Lax. The gateway checks same-origin POST, request context, a custom header and bounded JSON. Guest API fetches omit credentials. Same-origin browser navigation or asset requests may still include the cookie. The proxy issues or expires a single constrained cookie only for expected account actions. See [cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).

The website uses system fonts and local artwork. No advertising, remote analytics, external webfonts, payment processing or booking flow was found. Venue, showtime and credit links require user action. Google Maps is optional. SMTP is disabled by default. Configured mail uses a bounded in-memory queue. Capture is for isolated tests only. No speculative tracking banner, refund flow or legal basis was added.


## 3. Findings and implemented fixes

| Priority | Evidence and impact | Response |
| --- | --- | --- |
| High · publication | Account data, public check-ins and room preferences lacked in-product operator, rights and storage notices. Sharing a link can disclose budgets, nicknames and preferences. | Added draft Privacy, Cookies and storage, Terms and public credits to the main views. Contextual links appear in accounts, rooms and check-ins. Copy controls describe sharing. A real redress process remains outstanding. |
| High · accounts | Guest API calls inherited credentials by default. A link token could accompany unrelated requests. The pending return record lacked active expiry in an open tab. | Guest fetches omit credentials. Proofs are action-specific, stripped from the URL and discarded on leaving the form. Return records reject expired, malformed and external destinations. Added expiry, blocked-storage and cross-tab tests. |
| High · gateway | Upstream cookie attributes and forwarded addresses crossed a trust boundary. An invitation can be discoverable if indexed. | The account proxy reconstructs a constrained cookie and validates address syntax. Pilot headers discourage indexing and cross-origin reuse of API, invitation and query responses. Local headers disable DNS prefetch and framing. A leaked URL still grants access. Verify actual edge settings against [OWASP’s header guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html). |
| High · media | A regular local build could include private preview media. Filenames alone cannot detect a replacement photo. | The normal, test and pilot builds copy named, fingerprinted public assets. Private builds and screenshots have separate ignored destinations. The Docker context lists the reviewed media. The pilot checks final bytes. Never distribute old private output. |
| High · location | Having a location available could implicitly select it for directions. | Destination only by default. The user separately selects a device origin. The disclosure explains what leaves the page before loading. Requests were intercepted locally. Live provider behavior remains untested. |
| Medium · content | Blank reviews, future-dated reports and an older conversation report under a newer seating timestamp could mislead people. | Reject empty reviews on client and server. Enforce a 30-day window and exclude future posts on both sides. Show a time range when recent evidence differs in age. Older evidence reports counts and distinct days. Missing and conflicting values stay unknown. |
| Medium · keyboard | Escape could close two dialogs. Some controls lacked clear state, and a sticky close button covered text. Confirmation controls could lose focus when replaced. | Escape dismisses only the top sheet or pending clear action. Focus returns on dismissal. Named controls, live status and error messages, programmatic field associations and a separate title strip improve keyboard access. |
| Medium · color | Chrome measured 2.37:1 on the dark review placeholder and 1.06:1 on the device-origin control. A mobile comparison action showed white text on mint. | Updated theme colors for placeholders, input borders, location, comparison and selected states. Added regression checks for these screens. |

The technical benchmarks are [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and the [WAI modal-dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). The suite checks ordinary text and placeholders at 4.5:1, qualifying large text and icons at 3:1, and sampled field edges and focus against a halo at 3:1. It checks computed colors and samples rendered backgrounds with foreground paint temporarily suppressed in test Chrome. Sampling cannot certify every state or assistive technology.

### Content and source rights

**30 December follow-up.** The [branch ledger](VENUE-SOURCES.md) now records five operator schedule checks and one complete menu recheck. Wadeshwar confirms a 07:00 start on FC Road. The [photo register](../README.md#photo-credits) now covers four dining venues and two mall exteriors. The measurements and original findings below describe the earlier three-image build. Nine listings still lack an approved photograph.

The checked listings cover 12 food or café venues and three cinemas. No invented testimonials, synthetic star ratings or prefilled public check-ins were identified in the shipped seed and UI. This review did not authenticate visitor reports or inspect live private records.

- The [venue ledger](VENUE-SOURCES.md) and `frontend/src/venues.ts` record the 26 December 2026 branch review. Theobroma and TRYST link venue menus. Ten other menus use third-party examples. Dine-in prices remain uncertain. Estimates typically use half the listed price for two. Unknown travel stays unknown. Wadeshwar’s opening hour is disputed. Older schedules describe regular hours. Cinema pins are approximate and R Deccan sources disagree. Regular cinema hours and ticket prices remain unknown. No venue data was rewritten during this phase.
- [Roopali](https://commons.wikimedia.org/wiki/File:Roopali_Restaurant,_FC_Road.JPG) and [Vaishali](https://commons.wikimedia.org/wiki/File:Vaishali_Restaurant,_FC_Road.JPG) are credited to Spandanbhatt94, 2012, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Goodluck](https://commons.wikimedia.org/wiki/File:Coffee_Good_Luck_in_Pune_%282025%29.jpg) is credited to Djknusper, 2025, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Detail and credit links disclose source, licence, resizing and cropping. Preserve the applicable share-alike terms for derivatives. Detail images have descriptive alternatives, duplicate thumbnails use empty alternatives, and category marks are decorative.
- The pin SVG, inline icons and brand social PNG are local artwork. A digest verifies file identity only. Confirm ownership, trademarks and rights outside the listed licences before publishing. The 12 permission-pending photographs were not opened, copied, inspected or used in the tests. Withhold them unless rights are documented.
- The local India city index credits [GeoNames](https://www.geonames.org/export/) under [CC BY 4.0](https://www.geonames.org/about.html). Names and rounded coordinates derive from cities15000 with PPLX omitted. Retain the exact source snapshot and licence on refresh. Third-party menus, venue text and linked services require their own rights review.


## 4. Release blockers and decisions

**Audience assumption.** Pune, Maharashtra, India is the product’s target. This does not establish the operator’s domicile, legal status, customer age range, infrastructure locations or applicable law. The notices in [Notices.tsx](../frontend/src/Notices.tsx) are visible drafts. Each unresolved field group displays `[TODO — REQUIRES OWNER / LEGAL COUNSEL INPUT]`. The following are review questions for qualified counsel and the operator. They are not a compliance opinion.

1. **Identify the operator and build a real complaints path.** Confirm business identity, address, contact, grievance arrangements, supported languages, age scope, rights requests, correction, withdrawal, removal, moderation and appeals. Test an actual removal and response process for a check-in and a shared room before inviting public submissions. A consent box alone does not settle a legal basis or enable withdrawal.
2. **Approve a data lifecycle.** Document a purpose and lawful ground for every flow in section 2. Set retention periods for unverified emails, inactive accounts, local reviews, mail, logs, backups and exports. Cover children, processors, locations, transfers and incidents. Verify deletions in isolated restores. No guessed retention or automatic purge of pending registrations was introduced.
3. **Check the law effective on the launch date.** India’s [DPDP commencement notification, G.S.R. 843(E), page 2](https://upload.indiacode.nic.in/showfile?actid=AC_CEN_45_0_00003_2023-22_1763464807080&filename=c56ceae6c383460ca69577428d36828b.pdf&type=hindinotification#page=2) sets separate stages. The [Act’s commencement notes](https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf#page=5) place sections 3–5, most of section 6 and sections 7–17 in the 18-month group from 13 November 2025. This points to May 2027 under that schedule. The one-year stage covers section 6(9) and section 27(1)(d). Recheck subsequent changes, the [2025 Rules](https://upload.indiacode.nic.in/showfile?actid=AC_CEN_45_0_00003_2023-22_1763464807080&filename=dpdprules2025.pdf&type=rule) and [MeitY’s corrections and notifications](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa). Review the transitional IT Act regime, including section 43A and the [2011 SPDI Rules, including passwords](https://meity.gov.in/sites/upload_files/dit/files/GSR313E_10511%281%29.pdf#page=2), for this operator. Do not assume every provision already applies or that there are no present duties.
4. **Classify public contributions and operating duties.** Determine whether any [Intermediary Rules](https://www.meity.gov.in/static/uploads/2026/03/0b576f2071694b52e4cd6bb1b6dfab1e.pdf) duties apply to the operator and these submissions. Determine coverage under the [CERT-In directions and FAQs](https://www.cert-in.org.in/Directions70B.jsp), including incident notification and ICT log requirements. Reconcile any required logging with data minimization. Establish an incident contact and run a response exercise before release.
5. **Review public claims and accessibility.** Check listings, rights, affiliations, consent language and cancellation statements against the actual offering. Review the [Consumer Protection Act 2019](https://www.indiacode.nic.in/bitstream/123456789/15256/1/a2019-35.pdf) and [CCPA dark-pattern guidelines](https://consumeraffairs.gov.in/public/upload/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%2C%202023_1732705993.pdf) where applicable. Determine the service’s obligations under the [Rights of Persons with Disabilities Act 2016](https://www.indiacode.nic.in/bitstream/123456789/19015/1/rpwd_act_2016.pdf), especially sections 40, 42 and 46, and current rules and standards. Identify any relevant Maharashtra requirements once the entity and operations are known.
6. **Before any deployment.** Confirm who hosts and processes data, TLS and proxy trust boundaries, provider access-log redaction, retention and recovery. Rehearse backup, isolated restore, controlled SQLx migration and rollback. Validate email delivery, provider-side permissions, Google Maps terms and cookies on an authorized staging service. Hosted startup can apply the guarded venue seed, so compare the target database and manual edits before enabling it. The current work did not start any hosted service.


## 5. All 20 motion decisions

Paths in the table are relative to `frontend/src/`. Shared styling is in `motion/motion.css`. The operating system controls reduced motion through CSS and cleanup of active Web Animations in `motion/effects.ts`. See the [motion verification notes](MOTION.md).

| # | Interaction | Component and trigger |
|---|---|---|
| 1 | 3D tilt | App.tsx discovery cards and Explore covers, mouse on a fine pointer. Leave and cancel reset the pose. |
| 2 | Number pop | App.tsx filtered count and per-person totals. NumberPop exposes only the final value to assistive technology. Unknown totals stay static. |
| 3 | Text swap | Community.tsx check-in and clipboard status, App.tsx nearby status. Swap hides the old visual copy from readers. |
| 4 | Confetti | Community.tsx CheckIn after a successful publication response only. No feedback burst on failure, validation, copy or review. |
| 5 | Gooey plus | Skipped — N/A. No expanding plus launcher. |
| 6 | Icon swap | App.tsx mobile comparison toggle, plus and check in a fixed button. |
| 7 | Success check | App.tsx review confirmation and Community.tsx successful clipboard copy. |
| 8 | Avatar hover | Skipped — N/A. No avatar group. |
| 9 | Card stack | Skipped — N/A. Cards form grids and lists. |
| 10 | Error shake | motion/validation.tsx FeedbackForm on the first native invalid field in App, Account, Friends and Community. A server error alone does not identify an invalid field. |
| 11 | Clear dissolve | App.tsx homepage clear control. The input clears and retains focus immediately. |
| 12 | Skeleton reveal | App.tsx LoadingPlaces and results. Render data as soon as available. No minimum delay. |
| 13 | Text reveal | App.tsx Home, Explore, Saved and comparison selection headings. Reveal groups masks by rendered line. |
| 14 | Shimmer text | App.tsx loading places and venue, Friends.tsx opening room. LoadingText uses a moving mask over clipped text. |
| 15 | Border shimmer | Skipped — N/A. Travelling outlines excluded by design. |
| 16 | Menu morph | App.tsx custom Dropdown. Pivot follows opening direction and alignment. Native selects stay native. |
| 17 | Toast | Skipped — N/A. Feedback is inline. |
| 18 | Save heart | App.tsx discovery, Explore and detail saves. Particles start on save only. |
| 19 | Arrow hover | App.tsx See all and Details arrows on fine pointers. Translation increases visual spacing without reflow. |
| 20 | Checkbox | Community.tsx check-in consent. Check retains the native checkbox, keyboard behavior and required validation. |


## 6. Verification ledger

Final local results on Windows 11. Node v26.15.1 ran the checks. Vite v8.4.4 produced the builds. The repository targets Node 24 in CI. Rust used the existing local toolchain, shared ignored build cache and offline Cargo cache. The PowerShell helper opens its configured loopback maintenance connection and the harness provisions random disposable test databases. No personal or hosted application schema was migrated. Real service credentials and test link contents are omitted.

| Command | Result on the candidate |
| --- | --- |
| `npm.cmd run lint` | Passed. Oxlint reported no remaining errors or warnings. |
| `npm.cmd --prefix frontend run typecheck` | Passed. Pinned TypeScript, no emit. |
| `$env:VL_TEST_BUILD='1'` then `npm.cmd run build` then `Remove-Item Env:VL_TEST_BUILD` | Passed. Production-mode build isolated to `frontend/dist-test`, 46 modules. The ordinary `dist` directory was left alone. |
| `node --test frontend/tests/motion.mjs frontend/tests/metadata.mjs deploy/gateway.test.mjs frontend/tests/api.mjs frontend/tests/guestMerge.mjs frontend/tests/privacy.mjs` | 29 passed, 0 failed. Includes motion primitives, palette, metadata, proxy, auth boundaries, API retries, conflict resolution, blocked storage, expiring returns, media fingerprint mismatch and both build configurations. |
| `node frontend/tests/budget.mjs` | Passed budget checks. |
| `node frontend/tests/nearby.mjs` | Passed 12 dining pins, three cinema pins, missing data, radius boundaries, uncertainty and city cases. |
| `node frontend/tests/outing.mjs` | Passed all 12 dining records, schedule refresh safeguards, plan links, split shifts, overnight hours, conflicts, evidence ages and future reports. |
| `cargo check --manifest-path backend/Cargo.toml --locked` | Passed. |
| `cargo test --manifest-path backend/Cargo.toml --locked` | Exited successfully with **zero Rust unit cases**. The executable HTTP tests below provide the behavioral coverage. |
| `powershell.exe -NoProfile -File backend/api.ps1 test` | 75 HTTP checks passed, including restart, database outage and recovery, empty-review rejection and public evidence boundaries. |
| `node --test backend/tests/auth.mjs` | One integration runner passed. Isolated tokens, authentication, limits, sync, deletion, room permissions and disabled email. No live mail sent. |
| `powershell.exe -NoProfile -File backend/api.ps1 webtest` | Passed isolated database and Chrome integration. 34 custom menu checks, 0 failures. The accessibility totals below count occurrences, not unique UI components. |
| `npm.cmd --prefix frontend run build -- --mode pilot --outDir dist-pilot` then `node frontend/tests/pilot.mjs dist-pilot` | Passed asset allowlist and SHA-256 checks, three credited originals, three previews, the pin and social image. All 11 widths passed. Private notes at 390 and 1280 caused no application write, appeared in neither browser storage area and disappeared after reload. |
| `powershell.exe -NoProfile -File backend/api.ps1 stress` | Two isolated loopback runs passed. See timings below. |
| `graphify update .` | Local code graph refreshed. It skipped unclassified files and found no symbols in two test scripts. Those scripts ran directly. No remote semantic extraction. |
| `git diff --check` and `git status -sb` | No diff whitespace errors. The intended Phase 4 files remain local and uncommitted. Test build directories and screenshots are ignored. |

### Browser results

- Actual Chrome integration covered discovery, filters, empty results, dates, menu examples, costs and missing fares, storage and reload, comparison, directions interception, form validation, failed and successful writes, reading and joining rooms, voting, view-only access from a second tab, email capture, verification, failed login, sync, sign-out, recovery and reset. Change-password and delete confirmations were opened by keyboard and cancelled in the UI. Backend account mutations were tested against disposable records.
- Main width checks used 320, 360, 390, 430, 587, 768, 838, 1280 and 1440 CSS pixels. The pilot also ran at 500 and 1366. Additional landscape, theme, keyboard, reduced-motion, mouse tilt, error and reload states ran in the integrated suite. The three initially measured placeholder rectangles matched the loaded cards. This does not establish a site-wide layout-shift score or a 60 FPS guarantee.
- Final sample covered 36 states, 833 accessibility-tree name checks, 556 sequential Tab steps and 1,619 solid-surface contrast checks including 88 field edges and 31 focus comparisons. The suite counted 321 complex or transient cases. It sampled 120 of those at 1,315 visible background points. The remaining 201 were outside that pixel sample. No failing assertion remained. Checks repeat some elements. Contrast was also corrected for the light mobile wordmark after it measured as low as 1.42:1 in a rendered sample.
- Earlier failed runs exposed nested Escape dismissal, low contrast and a title collision. The test harness also needed real Enter input, single-control dialog support and handling for wrapped links and collapsed disclosures. These were fixed before the final run. Screenshots in the ignored `frontend/test-output/` directory include light and dark mobile comparison states, the 320 px comparison and scrolled room sheets at 360 and 838 px.

### Local measurements and limits

Each read workload used 72, 288 and 864 requests at concurrency 4, 16 and 48 respectively. Both runs had **0 errors in 1,224 requests per run**, plus 96 uncached health requests per run. The first and final builds differed. The samples are not a controlled performance comparison.

| Local measurement | Earlier p95 | Final p95 |
| --- | ---: | ---: |
| 4 concurrent | 5.0 ms | 4.9 ms |
| 16 concurrent | 15.5 ms | 8.3 ms |
| 48 concurrent | 33.7 ms | 21.3 ms |
| Uncached Rust and PostgreSQL health | 25.8 ms | 23.3 ms |

The public card images totalled 299,321 bytes versus 1,048,861 for the three full images. The final pilot gateway served the main JavaScript at 318,304 bytes uncompressed, 99,230 gzip and 93,004 Brotli. Loopback reads and a warm cache cannot establish WAN latency, sustained load limits, account write capacity or cold starts.

**Unverified.** No Docker executable was available. The Linux container build, Node 24 CI, hosted PostgreSQL, live SMTP, email clients, actual external maps, provider cookies, TLS and trusted forwarding, real social crawlers, backup restoration and rollback were not exercised. The private preview build was intentionally excluded. No real GPS, physical phone, Android APK, touch-device performance, Safari, Firefox, forced-colors device, full zoom matrix, screen-reader session, user study, legal review, live visitor data audit or independent penetration test was performed. No claim of production readiness or legal compliance follows from this suite.


## 7. File inventory

Phase 0 was read-only. The first three lists come from adjacent Git checkpoints. The final list combines tracked edits and new non-ignored files against `99c52b3`. Paths are repository-relative. Generated builds, ignored graph data and test artifacts are excluded.

### Phase 1 · 7c70e91 to 30c7955 (34 files)

```text
.dockerignore
.env.example
.github/workflows/checks.yml
.gitignore
Dockerfile
backend/Cargo.lock
backend/Cargo.toml
backend/api.ps1
backend/migrations/0006_accounts.sql
backend/migrations/0007_account_data.sql
backend/src/auth.rs
backend/src/auth/mail.rs
backend/src/main.rs
backend/src/routes.rs
backend/src/routes/social.rs
backend/tests/api.mjs
backend/tests/auth.mjs
deploy/account.mjs
deploy/gateway.mjs
deploy/gateway.test.mjs
deploy/server.mjs
deploy/stress.mjs
docs/AUTH.md
frontend/package-lock.json
frontend/package.json
frontend/src/Account.tsx
frontend/src/App.tsx
frontend/src/Friends.tsx
frontend/src/account.css
frontend/src/auth.ts
frontend/src/guestMerge.ts
frontend/tests/browser.mjs
frontend/tests/guestMerge.mjs
frontend/vite.config.js
```

### Phase 2 · 30c7955 to adb3fa9 (21 files)

```text
deploy/gateway.mjs
deploy/gateway.test.mjs
frontend/index.html
frontend/public/social-preview.png
frontend/src/Account.tsx
frontend/src/App.tsx
frontend/src/Community.tsx
frontend/src/Friends.tsx
frontend/src/MapPanel.tsx
frontend/src/account.css
frontend/src/depth.css
frontend/src/metadata.ts
frontend/src/mint.css
frontend/src/mobile.css
frontend/src/sections.css
frontend/src/sunset.css
frontend/src/tokens.css
frontend/src/upgrade.css
frontend/tests/browser.mjs
frontend/tests/metadata.mjs
frontend/tests/pilot.mjs
```

### Phase 3 · adb3fa9 to 99c52b3 (16 files)

```text
docs/MOTION.md
frontend/src/Account.tsx
frontend/src/App.tsx
frontend/src/Community.tsx
frontend/src/Friends.tsx
frontend/src/depth.css
frontend/src/mint.css
frontend/src/motion/Feedback.tsx
frontend/src/motion/effects.ts
frontend/src/motion/motion.css
frontend/src/motion/spring.ts
frontend/src/motion/validation.tsx
frontend/src/sections.css
frontend/src/sunset.css
frontend/tests/browser.mjs
frontend/tests/motion.mjs
```

### Phase 4 · working tree after 99c52b3 (32 files)

```text
.dockerignore
.github/workflows/checks.yml
.gitignore
README.md
backend/src/routes.rs
backend/src/routes/social.rs
backend/tests/api.mjs
deploy/account.mjs
deploy/gateway.mjs
deploy/gateway.test.mjs
docs/AUTH.md
docs/RELEASE-AUDIT.md
frontend/public-assets.json
frontend/src/Account.tsx
frontend/src/App.tsx
frontend/src/Community.tsx
frontend/src/Friends.tsx
frontend/src/MapPanel.tsx
frontend/src/Notices.tsx
frontend/src/api.ts
frontend/src/auth.ts
frontend/src/notices.css
frontend/src/outing.ts
frontend/src/tokens.css
frontend/tests/accessibility.mjs
frontend/tests/api.mjs
frontend/tests/browser.mjs
frontend/tests/metadata.mjs
frontend/tests/outing.mjs
frontend/tests/pilot.mjs
frontend/tests/privacy.mjs
frontend/vite.config.js
```

### Additional read-only evidence for the final review

The Phase 4 files above contain the direct edits. These additional inputs informed the review and checks. Tool-generated dependency internals and historical file-open logs are excluded. The earlier lists establish changed paths, not a reconstruction of every editor read in prior sessions.

```text
AGENTS.md
.env.example
Dockerfile
package.json
render.yaml
backend/Cargo.toml
backend/api.ps1
backend/migrations/0001_initial.sql
backend/migrations/0002_optional_crowd.sql
backend/migrations/0003_hours.sql
backend/migrations/0004_checkins.sql
backend/migrations/0005_rooms.sql
backend/migrations/0006_accounts.sql
backend/migrations/0007_account_data.sql
backend/seeds/pune.sql
backend/src/auth.rs
backend/src/auth/mail.rs
backend/src/main.rs
backend/tests/auth.mjs
deploy/README.md
deploy/server.mjs
deploy/stress.mjs
docs/MOTION.md
docs/VENUE-SOURCES.md
frontend/index.html
frontend/package.json
frontend/tsconfig.json
frontend/public/goodluck.jpg
frontend/public/goodluck-card.jpg
frontend/public/pin.svg
frontend/public/roopali.jpg
frontend/public/roopali-card.jpg
frontend/public/social-preview.png
frontend/public/vaishali.jpg
frontend/public/vaishali-card.jpg
frontend/src/account.css
frontend/src/depth.css
frontend/src/metadata.ts
frontend/src/mint.css
frontend/src/mobile.css
frontend/src/motion/motion.css
frontend/src/motion/validation.tsx
frontend/src/nearby.ts
frontend/src/sections.css
frontend/src/sunset.css
frontend/src/upgrade.css
frontend/src/useNearby.ts
frontend/src/venues.ts
frontend/tests/budget.mjs
frontend/tests/guestMerge.mjs
frontend/tests/motion.mjs
frontend/tests/nearby.mjs
```

The phase requirements came from the supplied VibeLens pre-release specification and subsequent owner decisions. The three draft notices, source credits and inventory are included in this handoff. The owner and counsel items in section 4 remain open.
