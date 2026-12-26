# EV Companion

[![CI](https://github.com/ww3carla/ev-companion/actions/workflows/ci.yml/badge.svg)](https://github.com/ww3carla/ev-companion/actions/workflows/ci.yml)

A mobile app that tracks what charging an electric car really costs, and finds the cheapest time to plug in. It works offline, needs no account and keeps all data on the phone.

Built with Expo SDK 58, React Native, strict TypeScript, Expo Router, SQLite, Zod and Reanimated.

<p>
  <img src="docs/screenshots/home.jpg" width="200" alt="Home: battery level, estimated range and this month's charging cost">
  <img src="docs/screenshots/planner.jpg" width="200" alt="Planner: start at 22:00 and the amount saved compared with starting now">
  <img src="docs/screenshots/insights.jpg" width="200" alt="Insights: monthly totals and a six-month spending chart">
  <img src="docs/screenshots/charging.jpg" width="200" alt="Charging journal with month filters">
</p>

## What it does

- **Charging planner:** given a tariff, a target level and a departure time, it finds the cheapest start, shows the saving and can set a local reminder.
- **Charging journal:** add, edit and filter sessions by month, with the native date picker.
- **Insights:** monthly totals, average price per kWh and a six-month chart.
- **Backup:** export to JSON and restore it after a preview. An invalid file never changes existing data.
- **Demo mode:** realistic sample data, kept in memory and separate from personal data.

## Engineering highlights

- **Data that survives upgrades.** Numbered SQLite migrations each run in one transaction. The move from JSON rows to real columns validates every old record first and rolls back if one is invalid.
- **Fast with a long history.** Totals are computed in SQL and the journal uses keyset pagination. In a desktop benchmark with 10,000 sessions, loading screen data went from hundreds of milliseconds to about 2 ms ([details](docs/decisions/0003-query-in-sql.md)).
- **An exact planner, without brute force.** Cost can only reach its minimum at a few start times, so the planner checks those instead of every minute ([details](docs/decisions/0004-planner-candidates.md)).
- **No rounding surprises.** Money is stored as integer bani and energy as integer Wh ([details](docs/decisions/0002-integer-units.md)).
- **Tested at several levels.** Unit tests, component tests, repository tests against real SQL, and Maestro flows on an Android emulator ([details](docs/testing.md)).

## Architecture

```mermaid
flowchart LR
  Screens[Screens<br/>src/features] --> State[Context and query hooks<br/>src/state]
  State --> Repo{{Repository interface<br/>src/data}}
  Repo --> SQLite[(SQLite<br/>personal data)]
  Repo --> Memory[(In memory<br/>demo data)]
  Screens --> Domain[Pure logic and Zod schemas<br/>src/domain]
  Repo --> Domain
```

Screens never contain SQL, and the domain code does not depend on React. After every save, open screens run their queries again. The reasoning behind the main choices is in [docs/decisions](docs/decisions).

## Try it

<img src="docs/screenshots/demo.gif" width="240" alt="Demo: from Home to the charging plan, then monthly insights">

On Android, download the signed APK from [Releases](https://github.com/ww3carla/ev-companion/releases) and choose **Explore demo**. It needs a 64-bit ARM phone, which covers most current models. Android asks you to allow installs from your browser, because the app is not on Google Play.

## Run it from source

You need Node 22.13+ or 24.3+ and [Expo Go](https://expo.dev/go) on a phone in the same Wi-Fi network.

```sh
npm ci
npm start
```

Scan the QR code, then choose **Explore demo**. In Windows PowerShell, use `npm.cmd` if `npm` is blocked.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run bench
```

GitHub Actions runs formatting, type checks, lint, tests and an iOS bundle export on every pull request. The Android end-to-end workflow is started manually.

## Known limits

- The planner assumes constant charging power and one uninterrupted charge. It does not know weekend tariffs.
- Battery level is entered by hand. The app does not connect to the car.
- Exported backups are not encrypted.
- Scrolling and query times have not been measured on an iPhone yet.
