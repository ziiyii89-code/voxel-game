# 跑酷迷宫 · Voxel Parkour

A browser voxel **parkour + maze** game. Vanilla JavaScript +
[Three.js r160](https://threejs.org/) from a CDN import map — **no build step**.
Serve the folder and open it.

## Run it

```bash
cd /Users/wangziyi/Projects/voxel-game
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000> in Chrome / Edge / Firefox / Safari and click
**点击开始** (hard-refresh if you still see an old map). The pointer locks to
the game canvas.

> Opening `index.html` via `file://` will **not** work — ES modules need `http(s)`.

## How to play

This is **course-only**. Cross a compact vertical course from the emerald
**START** plaza to the diamond **FINISH** beacon as fast as you can. The timer
starts on your first move; a **通关！** screen shows your time and best time
(`localStorage`).

| Key / Action | Effect |
| --- | --- |
| `WASD` | Move. In water or lava, **W** also swims up |
| Mouse | Look |
| `Space` | Jump / swim up |
| `Shift` | Sprint on land / sink in fluid |
| Vine / ladder | Hold **W** or **Space** to climb |
| `R` | Restart the whole run from spawn |
| `Esc` | Release the mouse |

Fly, break, and place are disabled. There is no sandbox mode.

### Hazards

- **Water**: you can swim (jump/W up, Shift down). Water **never** restarts the
  run — climb or swim back yourself.
- **Lava**: you can swim and climb out the same way. **Entering** lava (edge
  trigger, not while standing in it) costs **1 of 3 hearts**. **3 consecutive**
  lava falls restart the whole run from spawn. The consecutive counter resets
  after ~1.5s on solid non-lava ground. Each heart regenerates after **120s**,
  independently.
- **Void**: falling below the course respawns at the last **checkpoint**.

### The course (箱庭 citadel)

A compact **cliff-side fortress** (80×80): courtyard, curtain walls, cliff
path, sewers, keep interiors, and a roof shrine. You can look down from the
battlements into the yard you started in, and shortcuts (ladders/vines) loop
routes back together — like a Souls-style box garden, not a line of pads.

Routes (all real floors/stairs, not floating cubes):

1. **庭院 起点** — cobble yard, houses, well, garden
2. **城墙** — stairs up, walk the walls (east / north / west)
3. **断崖** — gate → stone ledges along the lava gorge
4. **地道** — undercroft maze under the yard (well drop / west stairs)
5. **内城** — keep ground floor
6. **城垛 / 终点** — battlement into the keep, stairs to the roof beacon

Ladders and vines are **thin planes on walls**; you climb in front of the wall,
not inside a cube.

## Correctness

Logged as `course.verify` (also `window.__game.course.verify`):

- Maze: randomized DFS, **BFS-confirmed solvable**
- Jumps: each required gap `<=` `jumpBudget()` from gravity / jump speed / sprint
- `sequenceReachable` is true only if both pass

Heals can be fast-forwarded in the console with `window.__game.skipHeal(120)`.

## Features

- Streaming 16×16 chunks, hidden-face culling, opaque / alpha-test / water passes
- Course bounds clamp chunk loading so the tall world does not hang on startup
- Day/night cycle; glowstone / lamps / a few point lights
- Procedural texture atlas (obsidian, quartz, crystals, stained glass, vines,
  magma, prismarine, wool, …)

## Project structure

```
index.html        Import map, HUD/overlay markup and styling
src/
  main.js         Renderer, lights, course loop (timer / lava lives / finish)
  world.js        Chunks, streaming, course fill
  chunk.js        Block data + face-culled meshes (WORLD_HEIGHT 128)
  blocks.js       Block defs + procedural atlas
  course.js       Vertical parkour+maze generator + verify
  player.js       Physics, swim (water + lava), climb
  controls.js     Pointer lock on the renderer canvas, input (no break/place)
  ui.js           HUD, timer, hearts, win overlay
  storage.js      Best-time localStorage
  items.js / inventory.js   Unused in course play (ok to keep)
  noise.js        Seeded Perlin
```

## Notes

- World height is 128 (needed by the vertical course). Horizontal map is 80×80.
- Render distance is tuned in `src/main.js` (`world.renderDistance`).
- Best time is stored separately from any leftover sandbox save keys.
