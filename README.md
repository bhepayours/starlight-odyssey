# Starlight Odyssey — Make the best space exploration game

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bhepayours/starlight-odyssey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bhepayours/starlight-odyssey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete, original space exploration game that runs offline in a desktop
browser from static files. No network requests, no libraries — vanilla JS
(canvas 2D) only.

## The game

Chart the Veridian Expanse: **12 star systems, 4 planets each**. Pick one of
**2 ships** (KESTREL scout / MAMMOTH hauler), jump between systems, fly
inside them with Newtonian thrust, scan and mine planets for **10 resources**,
meet **8 alien species**, survive **6 hazards**, and recover **6 Ancient
Relics** to complete the mission. You lose if your hull is destroyed or you
run out of fuel adrift.

- **Galaxy map** — 12 systems, relic signals, survey progress.
- **System view** — orbits, planets with sites, mining, hazards, aliens.
- **HUD** — credits, score, fuel, hull, relics, systems, cargo, planets, aliens.
- **Discovery log** — every scan, mine, alien meeting and hazard, on screen.

## How to play

1. Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
   http://localhost:8080).
2. Press **1** or **2** to choose a ship, **Space** to launch.
3. On the galaxy map: **← →** choose a system, **Enter** to jump (8 fuel),
   or click a star. **M** re-enters the current system.
4. In a system: **arrows / WASD** fly, hold **E** near a planet to mine it,
   **M** back to the map, **P** pause. **Space** restarts after the ending.

## How to test

```sh
for f in game/src/*.js; do node --check "$f"; done   # syntax-check the game
node serve.ts                                          # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build + dossier (exit 0)
```

Screenshots are real renders of the game's own code, taken headless in
Chromium at 1280×800 via `?shot=start|play|end&seed=1` (see `shots.json`).

## Layout

- `main.ts` — hand-in program (copies `game/` + `screenshots/` to the output
  dir and writes `dossier.json` with `buildDossier`).
- `vendor/makefun-game.ts` — make.fun library, copied unmodified from the
  official kit.
- `game/index.html`, `game/src/*.js` — the game (config, galaxy, world,
  render, input, shots, main).
- `screenshots/` — 3 real renders: title, mid-game, mission complete.
- `serve.ts` — tiny static server for local play-testing.
- `shots.json` — the three screenshot scenes.
