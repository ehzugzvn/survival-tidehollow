# Tidehollow — Survive the Drowned Mangrove

[![Tidehollow on make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/ehzugzvn/survival-tidehollow/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/ehzugzvn/survival-tidehollow/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down 2D survival game in vanilla JavaScript and canvas — no engine, no libraries. Mira, a stranded sailor, washes up in a mangrove lagoon where **the tide is the rhythm**: low tide exposes the mudflats for gathering, high tide floods them and the mirejaws come hunting.

## The loop

Gather → craft → survive the night → do it better tomorrow.

- **Gather at low tide:** driftwood and shells on the mudflats, scuttling crabs at the water's edge, mangrove fruit and vine fibre in the trees.
- **Craft (C):** a stilt hut on poles above the water (mirejaws will not come near it), a fish trap that catches crab over time, a torch whose light holds the dark back, a harpoon for longer, harder strikes — and cooked crab at a lit torch, a real meal instead of raw.
- **The tide turns every ~2 minutes.** Wading slows you; deep water at high tide drains health. Day and night run on their own clock: wolves of the forest are nothing here — **mirejaws**, serpent-crocodiles with glowing throats, hunt at dusk and in greater numbers at high tide and at night.
- **Win:** survive to the dawn of Day 4. **Lose:** the tide takes Mira.

## Controls

- **WASD / arrows** — move (Shift to sprint)
- **E** — gather the nearest driftwood, shell, crab or fruit
- **Click** — attack the nearest mirejaw in reach, gather, or empty a fish trap
- **C** — craft panel (1–5 to craft)
- **1–5** — hotbar select · **Q** — eat / use the selected slot
- **P** — pause · **Enter** — start / restart

## Screenshots

Staged, deterministic states of the game's own code:

1. `1-cover-day.jpg` — bright day, low tide, hut and fish trap built, a mirejaw scouting the edge of the frame.
2. `2-night-threat.jpg` — night at high tide, torch lit, two mirejaws closing in, fireflies out.
3. `3-gather-craft.jpg` — gathering driftwood with the craft panel open.
4. `4-build-defend.jpg` — the stilt hut holding at high tide while a mirejaw approaches.

## Play it

Serve `game/` with any static server and open `index.html`, e.g.:

```
cd game && python3 -m http.server 8000
```

Staged shots: `index.html?shot=day|night|gather|build&seed=1`.

## Structure

`game/src/` — one clear job per file, named for what it does:

| File | Job |
| --- | --- |
| `config.js` | tuning: speeds, drains, combat, tide/day lengths |
| `random.js` | seeded RNG (mulberry32) |
| `input.js` | keyboard + mouse |
| `world.js` | lagoon heightmap, day/night, tide, weather |
| `player.js` | Mira: movement, health, hunger, stamina, eating |
| `resources.js` | driftwood, shells, crabs, fruit, fish traps |
| `crafting.js` | recipes and what they build |
| `creatures.js` | mirejaw AI: spawn pressure, chase, bite, torch fear |
| `render.js` | canvas painter: terrain, water, light, rain, fog |
| `hud.js` | HUD: hearts, hunger, hotbar, tide gauge, day dial |
| `shots.js` | staged screenshot states |
| `main.js` | boot and the one loop |

## Hand-in

`main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` to `MAKEFUN_OUTPUT_DIR` and writes `dossier.json` via the vendored `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the [make.fun survival bounty](https://make.fun/bounty/best-survival-game-20261130-2200).
