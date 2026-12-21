# VibeLens Pune

A mobile-friendly outing planner for Pune. Pick an area, category and per-person budget. Compare venue estimates, enter a round-trip fare, explore a route and write a review.

Vibe-coded by [@sorryvishal](https://github.com/sorryvishal) with **OpenAI Codex**. I shaped the features and design, and used Codex to write, debug and test the code.

## What the numbers mean

An empty fare means unknown. Enter zero only for free travel. Venue estimates use half the listed price for two and are not minimum orders. The 12 listings in the seed are a dated snapshot. Each record has its own source and check date. Illustrations do not depict actual interiors.

## Repository

| Directory | Contents |
| --- | --- |
| [frontend](frontend) | React, TypeScript, Mint UI, budget logic and browser tests |
| [backend](backend) | Rust, Axum, SQLx, PostgreSQL migrations, venue seed and integration tests |
| [deploy](deploy) | Pilot web server, gateway and access tests |
| [.github/workflows](.github/workflows) | Checks for changes to the repository |

## Run locally

Use Node.js 24, stable Rust and PostgreSQL. The following example uses a POSIX shell and a dedicated local database named `vibelens_api`.

1. Create a PostgreSQL login named `vibelens` with a password and create the database with that login as owner. Use an empty database, never a production copy.
2. Install frontend dependencies with `npm ci --prefix frontend`. Set `VIBELENS_DB_PASSWORD` in your API shell using a secret manager. Set the same random `VIBELENS_PROXY_TOKEN` of at least 32 characters in both the API and web shells. Keep it outside Vite client variables.
3. Run `cargo run --locked --manifest-path backend/Cargo.toml`. The API applies pending migrations.
4. In a second shell run `psql -h 127.0.0.1 -U vibelens -d vibelens_api -v ON_ERROR_STOP=1 -f backend/seeds/pune.sql`, then `npm run dev`. Use the local address printed by Vite.

The PowerShell helpers use a preconfigured Windows PostgreSQL cluster. They are optional and do not provision a new machine.

## Checks

```sh
npm run lint
node frontend/tests/budget.mjs
node --test deploy/gateway.test.mjs
npm --prefix frontend run build -- --mode pilot
cargo check --manifest-path backend/Cargo.toml --locked
```

The integration suite uses disposable databases. On the configured Windows setup use `./backend/api.ps1 test`. For the browser suite use `npm run build` followed by `./backend/api.ps1 webtest`.

## Pilot

See [deployment instructions](deploy/README.md). The web service serves the built interface and forwards selected requests to Rust over loopback. Only pilot participants should have the shared password. They can read each other's reviews. The database records submission time automatically. Avoid personal information.

Location is optional. The browser requests one reading on load. Distances are straight-line estimates from the District listing coordinates, sorted within each budget group. The pilot only ranks nearby venues within 15 km of the closest listing and rejects readings with uncertainty above 5 km. City names indicate the nearest listed Indian town within 25 km, not administrative boundaries. The offline city index uses names and rounded coordinates from [GeoNames cities15000](https://download.geonames.org/export/dump/), filtered to India excluding PPLX, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Only an explicit map or route action contacts Google. Google receives the destination, network address and, for routes, the selected start (device coordinates rounded to four decimals or a typed override). Bike routes open Google Maps separately. Applied fares and saved venue IDs survive refresh within the same tab using session storage. Review drafts and starting points are never saved there.

Please read [SECURITY.md](SECURITY.md) before reporting issues.

## Photo credits

The pilot includes two Wikimedia Commons thumbnails, served locally and cropped to fit with CSS. The images retain their respective licenses. Other listings use illustrations.

- [Coffee Good Luck in Pune (2025)](https://commons.wikimedia.org/wiki/File:Coffee_Good_Luck_in_Pune_(2025).jpg) by Djknusper, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Vaishali Restaurant, FC Road](https://commons.wikimedia.org/wiki/File:Vaishali_Restaurant,_FC_Road.JPG) by Spandanbhatt94, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
