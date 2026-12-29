# ARKILO: your edge in your FPL mini-league

**A free, open-source Fantasy Premier League assistant, with a full interface in English and Arabic.**

ARKILO is a static site on GitHub Pages. GitHub Actions refreshes the data on a schedule. There is no backend to run and no paid API, and it needs no account. Type your FPL team ID and get a captain pick, a transfer plan and a mini-league strategy, each with a plain-language reason.

**Live app:** https://h2ssanali.github.io/fpl-edge/ · **العربية:** [README.ar.md](README.ar.md)

[![Deploy](https://github.com/h2ssanali/fpl-edge/actions/workflows/deploy.yml/badge.svg)](https://github.com/h2ssanali/fpl-edge/actions/workflows/deploy.yml)
[![CI](https://github.com/h2ssanali/fpl-edge/actions/workflows/ci.yml/badge.svg)](https://github.com/h2ssanali/fpl-edge/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

<p align="center">
  <img src="docs/screenshots/home.png" width="200" alt="Home screen: deadline countdown and team ID entry">
  <img src="docs/screenshots/captain.png" width="200" alt="Captain picker with expected points and the reason for each pick">
  <img src="docs/screenshots/transfers.png" width="200" alt="Transfer advice explaining who to sell and who to buy">
  <img src="docs/screenshots/fixtures.png" width="200" alt="Fixture difficulty ticker for the next gameweeks">
</p>

<p align="center">
  <img src="docs/screenshots/home-ar.png" width="200" alt="The home screen in Arabic">
  <img src="docs/screenshots/captain-ar.png" width="200" alt="The captain picker in Arabic">
</p>

---

## What it does

### A transparent projection engine (`src/engine/`)
For every player and every fixture, the engine combines:

- probability of playing and expected minutes (recent starts, `chance_of_playing`, news, rotation)
- xG and xA per 90 minutes
- opponent strength, from our own team model built on xG for and against (FPL's own strength fields are zero this season)
- clean-sheet probability, bonus likelihood from BPS history, and defensive contributions
- position-specific scoring rules, plus double and blank gameweeks

### Monte Carlo, 10,000 runs per gameweek
The simulation runs in a Web Worker. Each run draws the match score first, then shares the goals and assists out among the players. That keeps teammates correlated: a 4-0 win lifts the defence and the attack together. You get full distributions instead of single numbers: P(goal), P(assist), P(clean sheet), P(10+ points), and median, p10 and p90 points for each player and for the whole squad.

Every recommendation comes with its reason, for example: *"vs LEE (H) · 0.62 xG/90 · 91% to start"*.

### Features
- **Captain picker** with "safe" and "upside" modes
- **6-gameweek transfer planner** with drag and drop, budget, free-transfer bank and the true value of a −4 hit
- **Transfer optimizer** that finds the best 1, 2 or 3 moves within your budget
- **"I want this player":** pick anyone and see who to sell, who to buy with him, whether to wait a week, and whether he is really worth it. Pick up to three together and it splits the moves over two gameweeks if that is better, or tells you who to leave
- **Form or one match?** Players whose recent points came from a single game are trusted less; steady starters and players back from injury are judged fairly
- Price-change radar, differentials, fixture ticker, chip planner, dream team, injuries, gameweek report
- **Your rivals:** how each mini-league rival plays (captaincy, hits, chasing form, chip timing, bank), plus their likely next captain and transfers and how to beat them
- **Risk dial:** advice changes with your position. It protects a lead and attacks when chasing, and shows your title probability.
- **What-if scenarios:** "If Haaland blanks you finish 2nd; if he hauls you finish 5th"
- **"How right were we?":** what the model expected for your team in every finished gameweek next to what you scored (replayed using only data from before each deadline), the biggest misses, and what following ARKILO would have earned you
- **"Skill or luck?":** a weekly grade that separates decision quality from luck
- **9:16 story cards** for sharing on Instagram and TikTok
- **English and Arabic** (right-to-left) interface. It opens in your device's language; add `?lang=en` or `?lang=ar` to a link to choose.
- Installable **PWA** that works offline with the last data it loaded

---

## How it works

```
GitHub Actions (every 6 h, hourly on deadline day)
        │  fetch-data.mjs: polite, throttled calls to the official FPL API
        ▼
  `data` branch: compact JSON in public/data/
        │
        ▼
Deploy workflow: build the Vite + React app with the data, publish to GitHub Pages
        │
        ▼
Browser: engine + 10,000-run Monte Carlo in a Web Worker
```

- The official FPL API sends no CORS headers, so shared data (players, fixtures, live points) is fetched by a scheduled workflow and served as static files.
- Your own team is loaded in the browser through a small relay: either the project's free Cloudflare Worker ([`relay/worker.js`](relay/worker.js)) or the public r.jina.ai reader as a fallback.
- Automated data commits go to the [`data`](https://github.com/h2ssanali/fpl-edge/tree/data) branch, so `main` only holds code.

---

## Run it locally

Requires Node.js 22 or newer.

```bash
npm install
npm run data:pull   # copy the latest data from the `data` branch (fast)
# or: npm run data  # fetch fresh data from the FPL API (slower)
npm run dev         # http://localhost:5173/fpl-edge/
npm test            # engine tests (Vitest)
npm run build
```

### Project layout

| Path | What's there |
|---|---|
| `src/engine/` | Projection model, Monte Carlo, optimizer, rivals, chips, hindsight. Pure TypeScript with no React. |
| `src/worker/` | Web Worker that runs the simulations |
| `src/screens/` | One file per screen |
| `src/i18n.tsx` | All Arabic and English text |
| `scripts/fetch-data.mjs` | Data pipeline used by GitHub Actions |
| `relay/worker.js` | Optional Cloudflare Worker (FPL relay and optional invite gate) |

---

## Self-hosting your own copy

1. Fork the repo, then go to **Settings → Pages → Source: GitHub Actions**.
2. Optional: put your team ID and mini-league IDs in [`config.json`](config.json) so your copy opens on your team. Without them, the site shows a demo using the overall #1 manager.
3. Optional: deploy [`relay/worker.js`](relay/worker.js) to Cloudflare Workers (free plan) and put its URL in `config.json` → `relayUrl` for faster team loading. Step-by-step setup (in Arabic) is in [README.ar.md](README.ar.md).
4. Optional: lock your copy to invited friends with `npm run invite -- add "Name"`. With no codes, the site is open to everyone.

---

## Contributing

Contributions are welcome, especially to the engine, tests, translations and accessibility. Read [CONTRIBUTING.md](CONTRIBUTING.md) and look for issues labelled [`good first issue`](https://github.com/h2ssanali/fpl-edge/labels/good%20first%20issue).

Found a security problem? See [SECURITY.md](SECURITY.md).

If ARKILO helps you, a ⭐ helps other managers find it.

## License

Copyright © 2026 h2ssanali. Licensed under the [GNU Affero General Public License v3.0](LICENSE).

You can use, change and self-host ARKILO freely. If you run a modified version as a public service, you must publish your source code under the same license. For a different licence (for example, for a closed-source product), contact the maintainer through GitHub.

> ARKILO is an unofficial fan project. It is not affiliated with or endorsed by the Premier League or Fantasy Premier League.
