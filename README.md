# VibeLens Pune

A mobile-friendly outing planner for Pune. Pick an area, category and per-person budget. Compare venue estimates, enter a round-trip fare, check weekly hours, compare two places and plan with friends.

Vibe-coded by [@sorryvishal](https://github.com/sorryvishal) with **OpenAI Codex**. I shaped the features and design, and used Codex to write, debug and test the code.

[Local setup](#run-locally) · [Testing guide](docs/PILOT.md) · [Android](android/README.md) · [Releases](https://github.com/sorryvishal/vibelens-pune/releases) · [Security](SECURITY.md)

## Website preview

| Desktop | Mobile |
| --- | --- |
| [![Desktop home showing Pune venues](docs/desktop.png)](docs/desktop.png) | [![Mobile home with search and venue cards](docs/mobile.png)](docs/mobile.png) |

Home starts with a restaurant, a café and a theatre. **New mix** cycles through the catalog. Tap a heart to save a place, or choose a quick filter to browse one category. The screenshots show the repository build with the test catalog. Opening times reflect the moment the screenshots were taken. See [photo credits](#photo-credits) for image sources and licenses.

## What the numbers mean

An empty fare means unknown. Enter zero only for free travel. Venue estimates use half the listed price for two and are not minimum orders. The 12 dining listings and three cinemas are dated snapshots. Cinema prices remain unknown. Check the linked BookMyShow page for current screenings. Each record has its own source and check date. Icons mark places without photos.

## Repository

| Directory | Contents |
| --- | --- |
| [frontend](frontend) | React, TypeScript, responsive search and venue lists, budget logic and browser tests |
| [backend](backend) | Rust, Axum, SQLx, PostgreSQL migrations, venue seed and integration tests |
| [android](android) | Android client, build instructions and release checks |
| [docs](docs) | Website previews and a five-person usability test |
| [deploy](deploy) | Pilot web server, gateway and access tests |
| [.github/workflows](.github/workflows) | Checks for changes to the repository |

## Run locally

Use Node.js 24, stable Rust and PostgreSQL. The following example uses a POSIX shell and a dedicated local database named `vibelens_api`.

1. Create a PostgreSQL login named `vibelens` with a password and create the database with that login as owner. Use an empty database, never a production copy.
2. Install frontend dependencies with `npm ci --prefix frontend`. Set `VIBELENS_DB_PASSWORD` in your API shell using a secret manager. Set the same random `VIBELENS_PROXY_TOKEN` of at least 32 characters in both the API and web shells. Keep it outside Vite client variables.
3. Provision the empty database using a controlled SQLx migration process as described in [Safe operation](docs/AUTH.md#safe-operation). Run `cargo run --locked --manifest-path backend/Cargo.toml`. Startup applies migrations only in disposable test databases.
4. In a second shell run `psql -h 127.0.0.1 -U vibelens -d vibelens_api -v ON_ERROR_STOP=1 -f backend/seeds/pune.sql`, then `npm run dev`. Use the local address printed by Vite.

The PowerShell helpers use a preconfigured Windows PostgreSQL cluster. They are optional and do not provision a new machine.

## Checks

```sh
npm run lint
node frontend/tests/budget.mjs
node frontend/tests/nearby.mjs
node frontend/tests/outing.mjs
npm --prefix frontend run typecheck
node --test deploy/gateway.test.mjs frontend/tests/api.mjs frontend/tests/guestMerge.mjs frontend/tests/metadata.mjs frontend/tests/motion.mjs frontend/tests/privacy.mjs
npm --prefix frontend run build -- --mode pilot --outDir dist-pilot
node frontend/tests/pilot.mjs dist-pilot
cargo check --manifest-path backend/Cargo.toml --locked
```

The integration suite uses disposable databases. On the configured Windows setup use `./backend/api.ps1 test`. The browser suite `./backend/api.ps1 webtest` builds into a separate test directory. See the [release audit](docs/RELEASE-AUDIT.md) for verified commands, limits and open issues.

## Pilot

Automatic deployment is disabled in the Render blueprint. When the public pilot runs, anyone can read the venue catalog. The gateway blocks private observation access. Structured public check-ins require confirmation. Shared planning uses invitation links. Hosted private notes stay in page memory until refresh. [Account and sync](docs/AUTH.md) are optional and require a provisioned schema. Email delivery needs a configured relay. The Rust API uses an internal credential and listens only on loopback. Keep database credentials in Render environment settings.

Location is optional. Locate me requests one reading on demand. Distances are straight-line estimates from listing coordinates, including approximate cinema pins, sorted within each budget group. The pilot only ranks nearby venues within 15 km of the closest listing and rejects readings with uncertainty above 5 km. City names indicate the nearest listed Indian town within 25 km, not administrative boundaries. The offline city index uses names and rounded coordinates from [GeoNames cities15000](https://download.geonames.org/export/dump/), filtered to India excluding PPLX, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Only an explicit map or route action contacts Google. Google receives the destination, network address and, for routes, the selected start (device coordinates rounded to four decimals or a typed override). Bike routes open Google Maps separately. Applied fares and saved venue IDs survive refresh in local storage until cleared. Review drafts and starting points are never saved there.

Please read [SECURITY.md](SECURITY.md) before reporting issues.

## Photo credits

Builds copy only the public files listed in [the reviewed asset manifest](frontend/public-assets.json). The build and pilot test compare SHA-256 fingerprints. A change requires a rights and attribution check before updating the manifest. Keep the Docker and gateway allowlists in sync. The pilot serves six Wikimedia Commons photos and their smaller previews locally and crops them to fit with CSS. Each preview retains the original image licence. Four images show dining venues. Two show the malls that house cinemas, with the exterior and year identified on the card. The other nine listings use category icons. Historical photos may differ from the current storefront.

The optional `frontend/private-photos/` folder is excluded from Git. Only an explicit local private-preview build can include those files, under the ignored `frontend/dist-private/`. Never copy or serve a private or older build publicly. Produce a fresh pilot build in `dist-pilot` and run the artifact check above.

- [Roopali Restaurant, FC Road (2012)](https://commons.wikimedia.org/wiki/File:Roopali_Restaurant,_FC_Road.JPG) by Spandanbhatt94, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- [Coffee Good Luck in Pune (2025)](https://commons.wikimedia.org/wiki/File:Coffee_Good_Luck_in_Pune_(2025).jpg) by Djknusper, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Vaishali Restaurant, FC Road](https://commons.wikimedia.org/wiki/File:Vaishali_Restaurant,_FC_Road.JPG) by Spandanbhatt94, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- [Wadeshwar Indian restuarant, FC Raod (2012)](https://commons.wikimedia.org/wiki/File:Wadeshwar_Indian_restuarant,_FC_Raod.jpg) by Nehakale, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- [Mall R Deccan in Pune by Vaibhav Rane (2012)](https://commons.wikimedia.org/wiki/File:Mall_R_deccan_in_pune_by_vaibhav_rane.JPG) by Ranepictography, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- [Full view of The Pavillion Mall, Pune (2024)](https://commons.wikimedia.org/wiki/File:Full_view_of_The_Pavillion_Mall,_Pune.jpg) by DesiBoy101, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Planning and privacy

- Use **Copy plan link** for filters and comparison IDs. The URL can contain your budget. **Copy WhatsApp summary** also includes estimated totals. Neither action sends a message. Clear saved places and fares on shared devices.
- Weekly schedules come from the linked District listings. Hours are evaluated in Pune time and may change on holidays. An absent schedule stays unknown.
- Check-ins are public only after consent. They include seating, optional conversation and outdoor conditions, optional spend and submission time. Historical pilot observations and private notes never enter the public feed. The latest 100 reports from the last 30 days can be read. The display groups by local day type and time, prefers reports under two hours old and marks disagreements unknown. If none are recent, matching older reports show their count and number of distinct days. These are individual observations, never a live measurement.
- **Plan with friends** creates an unlisted join link. Anyone with it can read and join. A separate view-only link, when available, does not allow joining. Use nicknames only. The room uses a shared spending ceiling and common area and category filters. Atmosphere is a preference, never a guaranteed match. One vote per browser member key, up to 20 members. Access ends after 48 hours. Cleanup runs at startup and hourly while the service runs.
