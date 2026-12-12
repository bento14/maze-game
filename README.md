# Lantern of the Sunken Vault

[![Make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/bento14/maze-game/rank.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/bento14/maze-game/reward.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)

A top-down maze explorer built for the Make.fun
[best maze game](https://make.fun/competitions/best-maze-game-20261212-1200)
bounty. Five flooded vaults, one Sun Seal each, rune portal pairs, a rising tide
that floods shell-marked corridors on a clock, lantern shrines, an
objective compass, a fog-of-war map that fills in as you explore, and
sentry wisps that make every wrong turn cost hearts and time. Bright
corridor stone against deep walls, so the maze reads at a glance.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network, no external assets: `game/index.html` plus the
ES modules under `game/src/` are the whole game. Every sound is synthesized
with WebAudio; every wall, gem and wisp is drawn on canvas.

## How it plays

- **Goal:** find the golden **Sun Seal**, which unseals the beacon-marked
  **EXIT** portal, then descend. Five levels grow from the Flooded Steps to
  the Heart of the Deep, each with its own palette, more wisps, more traps.
- **The map fills as you go:** the right rail shows the vault map with
  explored corridors lit and unknown stone dark, plus percent explored,
  player, seen gems/keys/seal, wisps, and the EXIT once seen or unsealed.
- **Timed and counted:** run timer, level timer, step counter, score, gems,
  hearts, brass keys, seal state, flares and dash stamina are always up.
- **Tools that change the route:** brass keys open locked shortcut doors,
  **rune portals A/B** throw you across the vault, **lantern shrines**
  heal and reveal, **Shift** dashes on a stamina bar, **Space** fires a
  lantern flare that reveals the map and stuns wisps, and **clicking a
  corridor** marks a bold BFS route trail to it. An **objective compass**
  (HUD dial + edge arrow) always points at the Seal, then the EXIT, with
  the true corridor distance in steps; each level shows its **par time**.
- **The tide:** low shell-marked corridors flood on a 26-second cycle
  (warning → high → receding, meter in the HUD). Wading slows you and
  drains stamina, so the safe route changes while you run it.
- **Wrong turns cost:** sentry wisps patrol and chase through real
  corridors (touch: −1 heart, +5s), spike traps bite (−1 heart, +3s, slow),
  and gem combos reward a fast, brave line.
- **Controls:** WASD / arrows move · Shift dash · Space flare · click =
  waypoint trail · P pause · R restart level · M mute · 1/2/3 difficulty
  (Wanderer / Delver / Nightmare) on the title screen.

Mazes are seeded (recursive backtracker, braided with extra loops) and
reproducible: `?seed=7` replays a vault, and `?shot=cover|door|deep|win`
stages the screenshot states through the game's own systems.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## Source layout

| File | Job |
| --- | --- |
| `game/src/main.js` | Boot, fixed-timestep loop, mode wiring |
| `game/src/game-state.js` | State machine and run rules |
| `game/src/maze-generator.js` | Seeded vault generation and placement |
| `game/src/pathfinding.js` | BFS distances and routes |
| `game/src/input-actions.js` | Keyboard/mouse input abstraction |
| `game/src/maze-renderer.js` | The living maze, portal, wisps, lantern |
| `game/src/hud-renderer.js` | Timer/steps/score, filling map, side rail |
| `game/src/screens-renderer.js` | Menu, pause, clear and win screens |
| `game/src/audio-synth.js` | Synthesized WebAudio sounds |
| `game/src/particles.js` | Pooled particle bursts and rings |
| `game/src/layout.js` | Shared stage geometry and camera |
| `game/src/seeded-rng.js` | Reproducible random numbers |
| `game/src/tide-system.js` | Rising-tide cycle and wading |
| `game/src/portal-pairs.js` | Rune portal pair teleporting |
| `game/src/objective-compass.js` | Compass target, angle, step distance |
| `game/src/screenshot-staging.js` | Deterministic screenshot states |

MIT licensed — see `LICENSE`.
