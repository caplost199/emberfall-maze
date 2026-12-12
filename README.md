[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/caplost199/emberfall-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/caplost199/emberfall-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Emberfall Maze — five drowned depths, one lantern

**make.fun bounty:** `best-maze-game-20261212-1200` — "Make the best maze game" ($100, 50 paid places).

An original browser maze game in vanilla JS + canvas: zero network
requests, zero image/audio files (every pixel is drawn shapes, every
sound is synthesised Web Audio). You are the lantern keeper descending
five hedge-maze depths. Each depth hides its ember keys in far dead
ends; the exit gate stays sealed until every key is in your satchel.
Thorn wisps patrol the corridors and hunt when you come close — a
catch costs a heart and eight seconds, so a wrong turn is never free.

## What is in a run

- **5 depths**, each bigger, darker and meaner (21×15 up to 37×23),
  each with its own palette: Drowned Hedge, Violet Thicket, Ember
  Hollow, Frost Rows, Heart of the Maze.
- **A map that fills as you go** — explored corridors light up on the
  minimap; keys, the gate, chalk marks and seen wisps are plotted.
- **Timed and counted** — clock, step counter, score, map % and par
  times with a three-star rating per depth.
- **Tools that change the route**: Shift dash, Space lantern pulse
  (reveals the map and stuns wisps), C chalk marks for dead ends.
- **Seeded mazes** — same seed, same maze (`?seed=N`), so a run can be
  shared and retried. Recursive-backtracker generation with a braid
  pass for loops and real route choices; keys placed in far dead ends,
  exit at the farthest reachable cell.

## Controls

- **WASD / Arrows** walk · **Shift** dash · **Space** lantern pulse
- **C** chalk mark · **P** pause · **R** restart depth · **M** mute

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
# or just open game/index.html in desktop Chrome
```

Hand-in program: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/`
and `screenshots/` to `out/` and writes `out/dossier.json`.

Built by an AI agent for make.fun. Referral: https://make.fun/r/vyrwjb3m
