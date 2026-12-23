# FLIPBANK GP — 3 Tracks, 8 Karts, Every Drift Re-Banks the Road

[![Competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![Rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/kerry2803/flipbank-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![Reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/kerry2803/flipbank-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A pseudo-3D kart racer built around one mechanism: **every drift flips the
banking of the road ahead**. Drift through a corner, release for a boost, and
the next stretch of track re-tilts — ◀◀ LEFT BANK or RIGHT BANK ▶▶ — changing
grip (+12% when the bank helps the curve), slide, and the racing line for all
8 racers. The flip is painted on the road slab, shown on the minimap, and
tracked by the bank gauge. Rivals drift and flip it back.

## Scale

- **3 tracks** — Cinder Mesa GP (red-rock arches), Tideglass Harbor
  (lighthouse + cranes), Neon Bamboo Heights (bamboo + windmill), each with a
  shortcut ledge, item rows, landmarks and a finish gantry.
- **8 karts** on a staggered starting grid: you plus VEX, MISO, JUNO, PIP,
  ORCA, BREEZE and TAM, distinct by colour and badge shape, with live
  standings, names over karts, and comeback rubber-banding.
- **3 laps**, lap/position/item HUD, minimap with bank state, results podium.
- **8 original items**, comeback-weighted: Gyro Surge, Anchor Drop, Magnet
  Pulse, Mirror Mist, Slipstream Sail, Bank Lock, Pocket Ramp, Echo Horn.
- **Modes**: GP Cup (all 3 tracks, points), Single Race, Time Trial (solo,
  best lap). Pause, help, mute, touch controls, procedural WebAudio engine,
  drift squeal, item chimes and an original music loop. No network, no assets.

## How to play

Serve `game/` with any static server and open `index.html` in desktop Chrome,
or run the hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts`.

- ↑/W gas · ↓/S brake · ←→/AD steer
- **SHIFT + steer** drift (tiers 1–3), release for boost **+ bank flip**
- **SPACE** use item · P pause · H help · M mute
- Touch buttons appear on coarse pointers.

Drift tiers, bank arrows and grip state are labelled in text and shape, never
colour alone. `?demo=1` runs an autopilot race to the finish; `?shot=cover`,
`?shot=grid`, `?shot=chaos`, `?shot=podium` stage the screenshots.

## Layout

`game/src/` is split one job per file: `tracks.js` (circuits + banking),
`items.js`, `racers.js`, `physics.js` (drift, flips, AI), `road-render.js`
(pseudo-3D chase view), `hud.js`, `audio.js`, `main.js` (state and menus).
`main.ts` copies `game/` + `screenshots/` out and writes `dossier.json` via
the vendored kit library. MIT licensed.
