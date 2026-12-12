# maze-game-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Muelsyse-0721/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Muelsyse-0721/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Atlas** — a maze game you draw by walking it. Explore five ever-deeper, seeded mazes (Verdant Archive → Solar Reliquary) as a lantern keeper: your light inks the atlas map in the sidebar as you explore, so the map visibly fills in cell by cell. Gather every ember ◆ to unseal the glowing EXIT gate, dodge shades that hunt you along the shortest path (caught = +10 seconds and back to START, embers kept), spend lantern pulses to reveal the map around you, chalk-mark dead ends with the mouse, and dash with Shift while the shades hurry too. Every run is timed and counted — HUD shows level, time, steps, embers, mapped % and score, with time and atlas bonuses at the gate. Keyboard (WASD/arrows, Space pulse, C chalk, P pause, H help, M mute) and mouse (click a cell to walk there, right-click to chalk). All art is canvas-drawn and all sound is synthesized WebAudio; the game is static files with no network requests.

Source layout: `game/src/maze.js` (generation + BFS placement), `world.js` (run state, shades, scoring), `render.js` (maze, atlas minimap, HUD, overlays), `input.js`, `audio.js`, `config.js` (the five depths), `shots.js` (deterministic screenshot scenes), `main.js` (frame loop and level flow). `main.ts` hands in `game/`, `screenshots/` and `dossier.json`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=dn46qn0d&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
