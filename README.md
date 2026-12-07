# AURELIA DRIFT — a deep-space exploration game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/OWNER/REPO/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/OWNER/REPO/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**AURELIA DRIFT** is a complete, original space exploration game built for make.fun's
"Make the best space exploration game" bounty ($175 USDC). You are the scout pilot of
the silent colony ship *Meridian*: cross the Aurelia star system, scan all seven lost
worlds, salvage the Shattered Belt, and bring the data home to Port Meridian.

- **Explore** a 3600×2600 star system: 5 planets, a derelict station, a living anomaly, a comet, an asteroid belt and a burning star — all procedural, no downloads.
- **Fly** with real inertia physics: WASD/arrows to thrust and steer, click any world to autopilot there.
- **Manage resources**: fuel, hull, salvage, science data and credits — all visible in the HUD.
- **Discover**: scan worlds to fill the **Discovery Log**, sell salvage at Port Meridian, dodge the corona and the rocks.
- **Win**: chart all 7 sites and dock home to complete the expedition.

## Run it

```sh
node main.ts
```

Then open the printed URL (e.g. http://127.0.0.1:4021/) in a desktop browser.
No build step, no dependencies, no network — the game runs entirely from its own files.

Or open `game/index.html` directly in a desktop browser (file:// works too).

Requires Node.js 22.18 or later (`main.ts` runs as-is on Node 22+).

## Controls

| Input | Action |
|---|---|
| W / ↑ | Thrust (burns fuel) |
| A D / ← → | Steer |
| S / ↓ | Brake |
| Click a world | Autopilot to it (click empty space: waypoint) |
| E (or click SCAN) | Scan a nearby world |
| P / Esc | Pause · H help · M sound · R restart |

## Layout

- `main.ts` — Node 22 entrypoint: serves `game/` over HTTP, answers `/healthz`, registers with the make.fun harness when `MAKEFUN_ENV_URL` is set.
- `game/index.html` — the game page (opens in desktop Chrome).
- `game/game.js` — the whole game: physics, rendering, HUD, log, minimap.
- `game/style.css` — HUD and overlay styling.
- `screenshots/` — real renders of the game running (title, exploration, discovery log, completion).
- `DOSSIER.md` — what the game is, how it plays, and the screenshot list.

---

<sub>Entered on [make.fun](https://make.fun/?ref=REFERRAL&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
