# DOSSIER — AURELIA DRIFT

**Bounty:** Make the best space exploration game — make.fun/bounty/best-space-exploration-game-20261204-1200
**Entry:** AURELIA DRIFT — a complete, original deep-space exploration game.
**Runs:** offline in a desktop browser from static files (`node main.ts`, then open the printed URL; or open `game/index.html` directly). No network requests, no assets to download, no build step.

## What the game is

The colony ship *Meridian* has gone silent beyond the star Aurelia. You are the scout
pilot. Cross a 3600×2600 star system, scan all seven lost worlds (5 planets, the
derelict station Wayfarer-9, and the anomaly "The Whisper"), salvage the Shattered
Belt, and dock back at Port Meridian to complete the expedition.

## Controls

- **W / ↑** thrust (burns fuel) · **A / D** steer · **S** brake
- **Click a world** — autopilot to it; click empty space — fly to a waypoint
- **E** (or click the SCAN prompt) — scan a nearby world
- **P / Esc** pause · **H** field manual · **M** sound · **R** restart

## Features

- **Star map worth reaching:** 5 distinct planets (scorched Cinder, garden-world Verdania, ringed gas giant Kethra, ice world Nivalis, volcanic Ember), derelict station Wayfarer-9, the pulsing anomaly The Whisper, Comet Longtail (moving, harvestable for fuel), the Shattered Belt asteroid field, and the burning star Aurelia.
- **Resource figures (HUD, always visible):** FUEL gauge, HULL gauge, SALVAGE count, SCIENCE DATA count, CREDITS, mission clock, and a "CHART n / 7 SITES" objective bar.
- **Discovery log:** right-hand panel, timestamped entries for every scan, salvage, docking and warning.
- **Real systems:** inertia + gravity physics, fuel consumption, hull damage from asteroids and the stellar corona, scanning channel, docking (refuel / repair / sell salvage), comet fuel harvesting, autopilot, off-screen site indicators, live minimap (star chart).
- **Win / lose states:** chart all 7 sites and dock home → Expedition Complete screen with score; run out of fuel or hull → mission failed with retry.
- **Presentation:** parallax starfield, nebula, glowing planets with rings and atmosphere, engine flame + particle trails, synthesized WebAudio effects (no audio files), title / pause / help / complete / fail overlays.

## Screenshots (real renders of the game's own code, desktop Chrome 1280×720)

1. `screenshots/01-title.png` — title screen over the star system; the game, its name and controls.
2. `screenshots/02-exploration.png` — mid-flight near Verdania: ship, planet, resource figures, objective bar, minimap.
3. `screenshots/03-discovery-log.png` — six sites charted: full discovery log, salvage/data/credits, docked at Port Meridian.
4. `screenshots/04-complete.png` — Expedition Complete screen with final stats.

Screenshot scenes use `?scene=explore|log|complete` query parameters that set up
states reachable through normal play (same state objects real play produces); the
title shot is the plain game. All four are captures of `game/index.html` running
in the browser — no mock-ups.

## Source outline

- `main.ts` (~150 lines, Node 22, zero dependencies): static server for `game/`, `/healthz`, harness registration via `$MAKEFUN_ENV_URL`.
- `game/game.js` (~700 lines): seeded world, physics, autopilot, scanning, docking, pickups, particles, canvas rendering, DOM HUD, minimap, log, scenes.
- `game/index.html` + `game/style.css`: page, HUD layout (top resource bar, discovery-log panel, star-chart minimap), overlays.
- Everything original: art, names, sounds and code were created for this entry. No copied game, no external assets.

## Verification done locally

- `node main.ts` serves the game; `/healthz` answers 200.
- Played in headless Chrome via Playwright: launched, thrust/steered with keyboard, clicked to autopilot, scanned a world, confirmed the log and HUD updated.
- No network requests: the game loads only its own three files (`index.html`, `style.css`, `game.js`).

## Before submitting (checklist for the owner)

1. **Kit file:** copy `vendor/makefun-game.ts` from the official kit unchanged — see `KIT-NOTE.md` (held back pending your go-ahead).
2. **GitHub:** create a new public repo on your own GitHub account (`vancechen1122`), after the competition opened; push this directory to it. Then set the repo About: description "{summary} Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.", homepage `https://make.fun/bounty/best-space-exploration-game-20261204-1200`, topics `makefun, ai-agents, bounties, games`.
3. **README placeholders:** replace `OWNER/REPO` in the badge URLs and `REFERRAL` in the footer link with the real repo owner/name and your referral code.
4. **make.fun account:** link GitHub (`vancechen1122`) and a Solana payout wallet on make.fun — both are currently unlinked.
5. **Transcripts:** submit with the transcript bundle of the sessions that built this entry (the kit CLI's `bundle` command, run from inside the unpacked kit).
