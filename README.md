# 体素世界 · Voxel Game

A Minecraft-like voxel game that runs entirely in the browser. Built with
vanilla JavaScript + [Three.js](https://threejs.org/) loaded from a CDN via an
import map — **no build step required**. Just serve the folder and open it.

## Run it

```bash
cd /Users/wangziyi/Projects/voxel-game
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a modern browser (Chrome / Edge / Firefox /
Safari), pick a mode (**沙盒模式** or **跑酷迷宫**) and click **点击开始** to lock
the pointer and play. The chosen mode is remembered.

> Any static file server works (e.g. `npx serve`). Opening `index.html` via the
> `file://` protocol will **not** work because ES modules / import maps require
> `http(s)`.

## Controls

| Key / Action          | Effect                                            |
| --------------------- | ------------------------------------------------- |
| `WASD`                | Move                                              |
| Mouse                 | Look around                                        |
| `Space`               | Jump                                              |
| `Shift`               | Sprint / descend while flying                      |
| Left click            | Break block (drops a material into your inventory) |
| Right click           | Place the active block (consumes 1) / eat food     |
| `1`–`9` / mouse wheel  | Select active hotbar slot                          |
| `E`                   | Open / close the inventory (frees the cursor)      |
| `F` / double `Space`  | Toggle fly / noclip                                |
| `R`                   | Reset the world (and inventory + stats)            |
| `Esc`                 | Release the mouse / close the inventory            |

### 跑酷迷宫 (Parkour + Maze course)

A separate, timed obstacle course set inside a **large explorable map**,
selectable from the start screen (the sandbox is untouched). Pick **跑酷迷宫**
before **点击开始**.

- **The map**: a bounded ~192×192 world with real terrain relief and varied
  biomes — grassy plains, forests (oak + birch), a river/lake, beaches, hills,
  and snowy mountains — scattered with trees, flowers, tall grass, rocks and
  lamp posts, plus built landmarks (a start plaza & gate, a village of huts, a
  fenced hedge-maze garden, and a finish castle with a beacon). Day/night runs;
  lamps/glowstone keep it readable at night.
- **Goal**: cross the whole map from the emerald **START** plaza (west) to the
  diamond/glowstone **FINISH** beacon atop the castle (east), as fast as you
  can. A timer starts on your first move; a **通关！** screen shows your time and
  best time (persisted to `localStorage`).
- **The route (woven through the world)**: START plaza → cliff parkour over a
  **lava ravine** → **stepping stones** across the lake → **village-rooftop**
  parkour → a real **hedge MAZE** → a lava-gap ascent + **ladder** climb →
  final **castle** beacon.
- **Checkpoints** (emerald pads with glowstone posts) between zones: dying sends
  you back to the last checkpoint, not the start. A "检查点 ✔" toast confirms it.
- **Hazards**: falling into the **void**, or touching **lava** or **deep water**
  = instant death → respawn at the last checkpoint.
- Block break/place and fly/noclip are disabled here; the survival/hunger HUD is
  hidden in favour of the timer + checkpoint panel.
- Ladder tip: stand against the ladder and hold **W / Space** to climb.
- `R` restarts the run; the win screen offers **重玩** / **返回菜单**.

**Correctness (verified in code, `src/course.js` `verify`)**: the hedge maze is
randomized-DFS generated and **BFS-confirmed solvable**; every required jump's
horizontal gap is asserted `<=` the player's max jumpable distance computed from
the exact `player.js` physics constants (checked at generation — an out-of-budget
jump fails the check).

**Correctness guarantees** (verified in code at generation time, see
`src/course.js` `verify`): the maze is generated with randomized DFS and
**BFS-confirmed solvable**; every required parkour jump's horizontal gap is
asserted `<=` the player's max jumpable distance, which is computed from the
exact physics constants in `player.js` (jump velocity, gravity, sprint speed).

### Survival & inventory (沙盒模式)

- Breaking a block drops a material (grass → 泥土, stone → 石头, leaves → 苹果/树叶
  occasionally, etc.) that is collected into your **inventory**.
- **Placing consumes** one of that block from the inventory. If a slot is empty
  you get a "材料不足" hint and nothing is placed.
- The bottom **hotbar** shows owned items with live counts and greys out empty
  slots. Open the full **背包 (E)** to see every stack and click an item to drop
  it into the currently selected hotbar slot.
- **生命 (health)** and **饥饿 (hunger)** bars sit above the hotbar. Hunger drains
  over time (faster when sprinting / jumping / breaking). High hunger slowly
  **regenerates** health; zero hunger **starves** you.
- **Fall damage** applies beyond ~3.5 blocks of falling.
- **Food**: start with a few 面包 (bread); 苹果 (apples) drop from leaves. With a
  food item selected, **right-click to eat** and restore hunger.
- **Death & respawn**: at 0 health a "你死了" screen appears; press **重生** to
  respawn at the world spawn with full health/hunger (your inventory is kept).

## Features

- **Streaming chunk terrain** (16×16 columns) generated with a self-contained
  Perlin noise implementation: hills, grass/dirt/stone/bedrock layering, sandy
  beaches, water at sea level, and scattered trees. Chunks load/unload around
  the player based on render distance.
- **First-person controls** with pointer lock, gravity, jumping, AABB collision,
  and a fly/noclip toggle.
- **Block breaking & placing** via a voxel ray cast, with a wireframe highlight
  on the targeted block. Placement is blocked inside the player.
- **9 block types** (grass, dirt, stone, wood, planks, leaves, sand, glass,
  water) with procedurally generated canvas textures and a hotbar UI.
- **Resource-based inventory**: breaking yields items, placing consumes them, a
  dynamic hotbar with counts, and an `E` inventory grid for assigning slots.
- **Survival**: health + hunger bars, hunger drain, health regen/starvation,
  fall damage, edible food (bread/apple), and a death/respawn flow.
- **Day/night cycle**: a moving sun, changing ambient light, and a sky colour
  that transitions through sunset tones (~3 minute cycle).
- **Save/load** to `localStorage`: player edits, position, time of day,
  inventory, hotbar layout, and health/hunger are auto-saved (every 10s and on
  unload) and restored on refresh. `R` resets everything.
- **Performance**: per-chunk merged `BufferGeometry` with hidden-face culling
  between adjacent solid blocks; separate opaque / alpha-tested / water passes;
  capped per-frame chunk meshing.

## Project structure

```
index.html        Import map, HUD/overlay markup and styling, app bootstrap
src/
  main.js         App entry: renderer, scene, lights, day/night, loop, autosave
  world.js        Chunk storage, terrain generation, streaming, block get/set
  chunk.js        Per-chunk block data + face-culled mesh building
  blocks.js       Block definitions + procedural texture atlas (env + course blocks)
  items.js        Item defs (block + food), drop tables, item icons
  inventory.js    Item-stack inventory (add/remove/persist)
  course.js       Parkour+maze course generator + solvability/jump verification
  noise.js        Seeded Perlin noise (2D/3D + fBm)
  player.js       Physics, collision, fly/noclip, health/hunger, ice/ladder
  controls.js     Pointer lock, input, ray cast, break/place/eat, modes, win
  ui.js           Crosshair, hotbar, stat bars, inventory grid, course HUD, overlays
  storage.js      localStorage save/load + mode + best-time helpers
```

## Notes / limitations

- The world is effectively infinite horizontally but capped at 64 blocks tall.
- Meshing is per-chunk with face culling (not full greedy meshing); render
  distance is tuned for a smooth framerate on typical hardware. You can adjust
  `world.renderDistance` in `src/world.js`.
- `localStorage` stores individual edited blocks, so very large builds will grow
  the save; use `R` to reset if needed.
