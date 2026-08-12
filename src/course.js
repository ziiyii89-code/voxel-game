// Parkour + Maze course generator ("跑酷迷宫").
//
// Builds a LARGE, bounded, explorable map (~192x192) with real terrain relief
// and biomes (plains, forest, a river/lake, hills, snowy mountains, beaches),
// scattered decoration (two tree types, flowers, tall grass, rocks, lamp
// posts), and hand-placed structures (a start plaza + gate, a village of huts,
// a hedge maze in a fenced garden, and a finish castle with a beacon).
//
// The timed course is woven THROUGH that world along a west->east route:
//   START plaza -> cliff/lava-ravine parkour -> stepping stones over the lake
//   -> village-rooftop parkour -> hedge MAZE -> lava-gap ascent + ladder
//   -> FINISH castle beacon, with checkpoints between zones.
//
// CORRECTNESS (verified in code, see the returned `verify`): the maze is
// randomized-DFS generated and BFS-confirmed solvable; every required jump's
// horizontal gap is asserted <= the player's max jumpable distance, computed
// from the exact physics constants in player.js.
import { BLOCK } from './blocks.js';
import { CHUNK_SIZE } from './chunk.js';
import { GRAVITY, JUMP_SPEED, WALK_SPEED, SPRINT_MULT } from './player.js';
import { Noise } from './noise.js';

const MAP = 192;          // map is [0, MAP) on both x and z
const WATER_LEVEL = 30;
const SNOW_Y = 44;
const VOID_Y = 12;        // falling below this = void death
const Z = 96;             // route centre-line (z lane)

// Max clearable horizontal gap for a given rise, from projectile motion at
// sprint speed with a safety margin (so required jumps have headroom).
export function jumpBudget() {
  const v = JUMP_SPEED, g = GRAVITY, speed = WALK_SPEED * SPRINT_MULT, safety = 0.75;
  const maxGap = (rise) => {
    const D = v * v - 2 * g * rise;
    if (D < 0) return -1;
    const t2 = (v + Math.sqrt(D)) / g;
    return Math.floor(speed * t2 * safety - 0.5);
  };
  return { maxGap, gap0: maxGap(0), gap1: maxGap(1), maxRise: 1 };
}

function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function hash2(x, z) {
  let n = (Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 19349663)) >>> 0;
  n = (n ^ (n >>> 13)) >>> 0;
  return n / 4294967296;
}
function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

// --- maze --------------------------------------------------------------------

function edgeKey(i, j, ni, nj) {
  return (i < ni || j < nj) ? `${i},${j}|${ni},${nj}` : `${ni},${nj}|${i},${j}`;
}
function carveMaze(N, rng) {
  const visited = Array.from({ length: N }, () => new Array(N).fill(false));
  const adj = new Set();
  const stack = [[0, 0]];
  visited[0][0] = true;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const nb = [];
    for (const [dx, dz] of dirs) {
      const ni = i + dx, nj = j + dz;
      if (ni >= 0 && ni < N && nj >= 0 && nj < N && !visited[ni][nj]) nb.push([ni, nj]);
    }
    if (!nb.length) { stack.pop(); continue; }
    const [ni, nj] = nb[Math.floor(rng() * nb.length)];
    visited[ni][nj] = true;
    adj.add(edgeKey(i, j, ni, nj));
    stack.push([ni, nj]);
  }
  return adj;
}
function bfsSolvable(open, start, goal) {
  const dim = open.length;
  const q = [start];
  const seen = new Set([start.gx + ',' + start.gz]);
  while (q.length) {
    const c = q.shift();
    if (c.gx === goal.gx && c.gz === goal.gz) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.gx + dx, nz = c.gz + dz;
      if (nx < 0 || nx >= dim || nz < 0 || nz >= dim || !open[nx][nz]) continue;
      const k = nx + ',' + nz;
      if (seen.has(k)) continue;
      seen.add(k);
      q.push({ gx: nx, gz: nz });
    }
  }
  return false;
}

// --- course build ------------------------------------------------------------

export function generateCourse(seed = 12345) {
  const rng = makeRng(seed);
  const budget = jumpBudget();
  const terrainNoise = new Noise(seed);
  const biomeNoise = new Noise(seed + 4242);

  const overlay = new Map();          // "x,y,z" -> id (structures/parkour)
  const flatten = [];                 // { minX,maxX,minZ,maxZ, y, top, sub }
  const reserved = [];                // rects where no trees/decoration grow
  const jumps = [];
  const lights = [];
  const checkpoints = [];
  const checkpointRegions = [];

  const set = (x, y, z, id) => overlay.set(x + ',' + y + ',' + z, id);
  const fill = (x0, x1, y0, y1, z0, z1, id) => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let zz = z0; zz <= z1; zz++) set(x, y, zz, id);
  };
  const addFlatten = (minX, maxX, minZ, maxZ, y, top, sub) => {
    const r = { minX, maxX, minZ, maxZ, y, top, sub: sub == null ? BLOCK.DIRT : sub };
    flatten.push(r); reserved.push(r);
  };
  const inRect = (x, z, r) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

  // ---- terrain functions ----
  function mountainAdd(x, z) {
    const m = smooth((x - 140) / 45);
    if (m <= 0) return 0;
    const r = biomeNoise.fractal2D(x * 0.03, z * 0.03, 3, 0.5) * 0.5 + 0.5;
    return m * (4 + r * 14);
  }
  function riverSub(x) {
    const d = 1 - Math.min(1, Math.abs(x - 100) / 16);
    return d > 0 ? d * 12 : 0;
  }
  function heightAt(x, z) {
    const n = terrainNoise.fractal2D(x * 0.012, z * 0.012, 4, 0.5);
    let h = WATER_LEVEL + 3 + n * 6 + mountainAdd(x, z) - riverSub(x);
    return Math.floor(h);
  }
  function flattenAt(x, z) {
    for (const r of flatten) if (inRect(x, z, r)) return r;
    return null;
  }
  function isReserved(x, z) {
    for (const r of reserved) if (inRect(x, z, r)) return true;
    return false;
  }

  // ---- parkour cursor (moves +x along the route) ----
  let frontX = 0, py = 0, pz = Z;
  function startRun(x, y) { frontX = x; py = y; }
  function hopX(gap, rise, halfZ, depth, id) {
    const near = frontX + gap + 1, far = near + depth - 1, y = py + rise;
    fill(near, far, y, y, pz - halfZ, pz + halfZ, id);
    jumps.push({ gap, rise, ok: rise <= budget.maxRise && gap <= budget.maxGap(rise) });
    frontX = far; py = y;
  }
  function jumpOnly(gap, rise) { // land on already-built geometry (e.g. rooftops)
    jumps.push({ gap, rise, ok: rise <= budget.maxRise && gap <= budget.maxGap(rise) });
    frontX = frontX + gap + 1; py = py + rise;
  }
  function walkOnly(dist) { frontX += dist; }
  function stairsDownX(steps, id, halfZ) {
    for (let k = 0; k < steps; k++) { const nx = frontX + 1; fill(nx, nx, py - 1, py - 1, pz - halfZ, pz + halfZ, id); py -= 1; frontX = nx; }
  }
  function checkpoint(marker) {
    const near = frontX + 1, far = near + 2, y = py;
    fill(near, far, y, y, pz - 2, pz + 2, marker || BLOCK.EMERALD);
    set(near, y + 1, pz - 2, BLOCK.GLOWSTONE);
    set(near, y + 1, pz + 2, BLOCK.GLOWSTONE);
    lights.push({ x: near + 1, y: y + 3, z: pz });
    checkpoints.push({ x: near + 0.5, y: y + 1, z: pz + 0.5 });
    checkpointRegions.push({ minX: near - 1, maxX: far + 1, minY: y + 1, maxY: y + 5, minZ: pz - 2, maxZ: pz + 2 });
    frontX = far;
  }

  // ---- structures ----
  function hut(x0, roofY) {
    const groundY = 33;
    const x1 = x0 + 4, z0 = pz - 2, z1 = pz + 2;
    for (let y = groundY + 1; y <= roofY - 1; y++) {
      for (let x = x0; x <= x1; x++) { set(x, y, z0, BLOCK.PLANKS); set(x, y, z1, BLOCK.PLANKS); }
      for (let z = z0; z <= z1; z++) { set(x0, y, z, BLOCK.PLANKS); set(x1, y, z, BLOCK.PLANKS); }
    }
    // corner logs
    for (let y = groundY + 1; y <= roofY - 1; y++) {
      set(x0, y, z0, BLOCK.LOG); set(x1, y, z0, BLOCK.LOG); set(x0, y, z1, BLOCK.LOG); set(x1, y, z1, BLOCK.LOG);
    }
    // doorway (front face, -x)
    set(x0, groundY + 1, pz, BLOCK.AIR); set(x0, groundY + 2, pz, BLOCK.AIR);
    // flat brick roof (walkable for parkour)
    fill(x0, x1, roofY, roofY, z0, z1, BLOCK.BRICKS);
    // a window of glass
    set(x1, groundY + 2, pz, BLOCK.GLASS);
  }
  function lampPost(x, z, groundY) {
    set(x, groundY + 1, z, BLOCK.FENCE);
    set(x, groundY + 2, z, BLOCK.FENCE);
    set(x, groundY + 3, z, BLOCK.LAMP);
    lights.push({ x, y: groundY + 3, z });
  }
  function ladderClimbX(H) {
    const xL = frontX + 1;
    set(xL, py, pz, BLOCK.STONE);
    fill(xL + 1, xL + 1, py, py + H, pz - 1, pz + 1, BLOCK.STONE); // pillar behind ladder
    for (let h = 1; h <= H + 1; h++) set(xL, py + h, pz, BLOCK.LADDER);
    fill(xL + 1, xL + 3, py + H, py + H, pz - 1, pz + 1, BLOCK.STONE_BRICKS); // top platform
    lights.push({ x: xL + 2, y: py + H + 2, z: pz });
    set(xL + 3, py + H + 1, pz - 1, BLOCK.LAMP);
    frontX = xL + 3; py = py + H;
  }

  // =========================================================================
  // START plaza + gate (west)
  // =========================================================================
  addFlatten(4, 34, 86, 106, 33, BLOCK.STONE_BRICKS, BLOCK.COBBLE);
  // gate pillars + arch
  for (let y = 34; y <= 39; y++) { set(6, y, 90, BLOCK.STONE_BRICKS); set(6, y, 102, BLOCK.STONE_BRICKS); }
  fill(6, 6, 39, 39, 90, 102, BLOCK.STONE_BRICKS);
  set(6, 40, 96, BLOCK.GLOWSTONE);
  lampPost(10, 90, 33); lampPost(10, 102, 33);
  // START marker (emerald pad)
  fill(9, 13, 33, 33, 94, 98, BLOCK.EMERALD);
  lights.push({ x: 11, y: 36, z: 96 });

  const spawn = { x: 11.5, y: 34, z: 96.5 };
  checkpoints.push({ x: spawn.x, y: spawn.y, z: spawn.z });
  checkpointRegions.push(null);

  startRun(33, 33); // east edge of plaza

  // =========================================================================
  // ZONE A: cliff parkour over a lava ravine
  // =========================================================================
  addFlatten(34, 63, 86, 106, 20, BLOCK.STONE, BLOCK.STONE);
  fill(34, 63, 20, 20, 88, 104, BLOCK.LAVA); // lava floor of the ravine
  const zoneA = [[2, 0], [2, 1], [3, 0], [2, -1], [3, 0], [2, 1], [2, 0]];
  for (const [g, r] of zoneA) hopX(g, r, 1, 2, BLOCK.COBBLE);
  checkpoint(BLOCK.EMERALD); // Checkpoint A

  // transition down to the lake surface
  walkOnly(1);
  stairsDownX(py - 31, BLOCK.COBBLE, 1); // descend to y=31 (just above water)

  // =========================================================================
  // ZONE B: stepping stones over the river/lake
  // =========================================================================
  addFlatten(70, 116, 84, 108, 27, BLOCK.SAND, BLOCK.SAND); // lake basin (water fills to 30)
  for (let k = 0; k < 12; k++) hopX(2, 0, 1, 1, BLOCK.COBBLE); // stones just above water
  hopX(2, 1, 1, 2, BLOCK.COBBLE); // climb toward the far shore
  hopX(2, 1, 1, 2, BLOCK.COBBLE);
  checkpoint(BLOCK.EMERALD); // Checkpoint B (far shore)

  // =========================================================================
  // ZONE C: village-rooftop parkour
  // =========================================================================
  addFlatten(114, 141, 84, 108, 33, BLOCK.GRASS, BLOCK.DIRT);
  const hutXs = [118, 126, 134];
  const roofY = 37;
  for (const hx of hutXs) hut(hx, roofY);
  lampPost(116, 90, 33); lampPost(140, 102, 33);
  // climb steps up to the first roof (four small +1 hops)
  for (let k = 0; k < 4; k++) hopX(0, 1, 1, 1, BLOCK.COBBLE); // -> x=118, y=37 (roof 1)
  walkOnly(4);                 // across roof 1 (x122)
  jumpOnly(3, 0);              // -> roof 2 (x126)
  walkOnly(4);                 // across roof 2 (x130)
  jumpOnly(3, 0);              // -> roof 3 (x134)
  walkOnly(4);                 // across roof 3 (x138)
  stairsDownX(4, BLOCK.COBBLE, 1); // down to ground (y33) at x142
  checkpoint(BLOCK.EMERALD); // Checkpoint C

  // =========================================================================
  // ZONE D: hedge maze (fenced garden)
  // =========================================================================
  const N = 9, dim = N * 2 + 1;         // 19 x 19 blocks
  const gardenY = 33;
  const mazeMinX = frontX + 2;          // just east of checkpoint C
  const entryRow = Math.floor(N / 2);   // = 4  -> passage z aligns to route lane
  const mazeMinZ = Z - (2 * entryRow + 1);
  addFlatten(mazeMinX - 1, mazeMinX + dim, mazeMinZ - 1, mazeMinZ + dim, gardenY, BLOCK.GRASS, BLOCK.DIRT);
  // fence border around the garden
  for (let x = mazeMinX - 1; x <= mazeMinX + dim; x++) { set(x, gardenY + 1, mazeMinZ - 1, BLOCK.FENCE); set(x, gardenY + 1, mazeMinZ + dim, BLOCK.FENCE); }
  for (let z = mazeMinZ - 1; z <= mazeMinZ + dim; z++) { set(mazeMinX - 1, gardenY + 1, z, BLOCK.FENCE); set(mazeMinX + dim, gardenY + 1, z, BLOCK.FENCE); }

  const adj = carveMaze(N, rng);
  const open = Array.from({ length: dim }, () => new Array(dim).fill(false));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) open[2 * i + 1][2 * j + 1] = true;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (i + 1 < N && adj.has(edgeKey(i, j, i + 1, j))) open[2 * i + 2][2 * j + 1] = true;
    if (j + 1 < N && adj.has(edgeKey(i, j, i, j + 1))) open[2 * i + 1][2 * j + 2] = true;
  }
  const exitRow = Math.floor(N / 2);
  open[0][2 * entryRow + 1] = true;         // west entrance
  open[dim - 1][2 * exitRow + 1] = true;    // east exit
  for (let gx = 0; gx < dim; gx++) {
    for (let gz = 0; gz < dim; gz++) {
      if (!open[gx][gz]) for (let h = 1; h <= 3; h++) set(mazeMinX + gx, gardenY + h, mazeMinZ + gz, BLOCK.HEDGE);
    }
  }
  // a couple of lamp posts inside for night visibility
  set(mazeMinX + 5, gardenY + 4, mazeMinZ + 5, BLOCK.LAMP); lights.push({ x: mazeMinX + 5, y: gardenY + 5, z: mazeMinZ + 5 });
  set(mazeMinX + 13, gardenY + 4, mazeMinZ + 13, BLOCK.LAMP); lights.push({ x: mazeMinX + 13, y: gardenY + 5, z: mazeMinZ + 13 });
  const mazeSolvable = bfsSolvable(open, { gx: 0, gz: 2 * entryRow + 1 }, { gx: dim - 1, gz: 2 * exitRow + 1 });

  frontX = mazeMinX + dim - 1; py = gardenY;
  checkpoint(BLOCK.EMERALD); // Checkpoint D (maze exit)

  // =========================================================================
  // ZONE E: lava-gap ascent + ladder up to the castle
  // =========================================================================
  const gapX0 = frontX + 1;
  addFlatten(gapX0, gapX0 + 20, 88, 104, 20, BLOCK.STONE, BLOCK.STONE);
  fill(gapX0, gapX0 + 20, 20, 20, 90, 102, BLOCK.LAVA);
  for (let k = 0; k < 5; k++) hopX(2, 1, 1, 2, BLOCK.COBBLE); // ascend over lava (y33->38)
  ladderClimbX(6); // climb to y44
  checkpoint(BLOCK.EMERALD); // Checkpoint E (castle plateau)

  // =========================================================================
  // FINISH castle + beacon (east)
  // =========================================================================
  const castleY = 44;
  addFlatten(frontX, frontX + 12, 86, 106, castleY, BLOCK.STONE_BRICKS, BLOCK.STONE);
  const cX0 = frontX + 1, cX1 = frontX + 10, cZ0 = 88, cZ1 = 104;
  // battlement walls
  for (let x = cX0; x <= cX1; x++) { for (let y = castleY + 1; y <= castleY + 3; y++) { set(x, y, cZ0, BLOCK.STONE_BRICKS); set(x, y, cZ1, BLOCK.STONE_BRICKS); } }
  for (let z = cZ0; z <= cZ1; z++) { for (let y = castleY + 1; y <= castleY + 3; y++) { set(cX0, y, z, BLOCK.STONE_BRICKS); set(cX1, y, z, BLOCK.STONE_BRICKS); } }
  // opening in the west wall to walk in
  for (let y = castleY + 1; y <= castleY + 3; y++) { set(cX0, y, Z, BLOCK.AIR); set(cX0, y, Z - 1, BLOCK.AIR); set(cX0, y, Z + 1, BLOCK.AIR); }
  // corner towers
  for (const [tx, tz] of [[cX0, cZ0], [cX0, cZ1], [cX1, cZ0], [cX1, cZ1]]) {
    for (let y = castleY + 1; y <= castleY + 5; y++) set(tx, y, tz, BLOCK.STONE_BRICKS);
    set(tx, castleY + 6, tz, BLOCK.LAMP); lights.push({ x: tx, y: castleY + 6, z: tz });
  }
  // FINISH beacon: a diamond/glowstone tower
  const bx = frontX + 7;
  for (let y = castleY + 1; y <= castleY + 7; y++) set(bx, y, Z, (y % 2 === 0) ? BLOCK.GLOWSTONE : BLOCK.DIAMOND);
  fill(bx - 1, bx + 1, castleY, castleY, Z - 1, Z + 1, BLOCK.DIAMOND);
  lights.push({ x: bx, y: castleY + 8, z: Z });

  const finish = {
    region: { minX: bx - 3, maxX: bx + 2, minY: castleY + 1, maxY: castleY + 8, minZ: Z - 3, maxZ: Z + 3 },
    pos: { x: bx + 0.5, y: castleY + 1, z: Z + 0.5 },
  };

  // ---- verification ----
  const allJumpsOk = jumps.every((j) => j.ok);
  const verify = {
    budget: { gap0: budget.gap0, gap1: budget.gap1, maxRise: budget.maxRise },
    jumpCount: jumps.length,
    jumps,
    allJumpsOk,
    mazeSolvable,
    maze: { N, dim },
    checkpointCount: checkpoints.length,
    sequenceReachable: allJumpsOk && mazeSolvable,
    mapSize: MAP,
    approxChunks: Math.ceil(MAP / CHUNK_SIZE) * Math.ceil(MAP / CHUNK_SIZE),
    overlayBlocks: overlay.size,
  };

  // ---- index overlay per chunk for fast fillChunk ----
  const overlayByChunk = new Map();
  for (const [k, id] of overlay) {
    const parts = k.split(',');
    const x = +parts[0], y = +parts[1], z = +parts[2];
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const ck = cx + ',' + cz;
    let arr = overlayByChunk.get(ck);
    if (!arr) { arr = []; overlayByChunk.set(ck, arr); }
    arr.push([x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE, id]);
  }

  // ---- terrain + decoration writer (called by world.generateChunkData) ----
  function decorate(chunk, lx, lz, wx, wz, h) {
    if (lx < 2 || lx > CHUNK_SIZE - 3 || lz < 2 || lz > CHUNK_SIZE - 3) {
      // still allow ground-level single-block decos near borders
      const r0 = hash2(wx, wz);
      if (r0 < 0.10) chunk.setLocal(lx, h + 1, lz, r0 < 0.04 ? BLOCK.FLOWER : BLOCK.TALL_GRASS);
      return;
    }
    const forest = biomeNoise.fractal2D(wx * 0.02, wz * 0.02, 2, 0.5) > 0.15;
    const r = hash2(wx, wz);
    if (r < (forest ? 0.11 : 0.02)) {
      placeTree(chunk, lx, lz, h, hash2(wx + 999, wz - 999) < 0.4);
    } else if (r < 0.14) {
      chunk.setLocal(lx, h + 1, lz, hash2(wx, wz + 7) < 0.35 ? BLOCK.FLOWER : BLOCK.TALL_GRASS);
    } else if (r < 0.155) {
      chunk.setLocal(lx, h + 1, lz, hash2(wx, wz + 3) < 0.5 ? BLOCK.COBBLE : BLOCK.MOSSY);
    }
  }
  function placeTree(chunk, lx, lz, h, birch) {
    const trunk = 4 + (hash2(lx * 13, lz * 7) < 0.5 ? 0 : 1);
    const top = h + trunk;
    const logId = birch ? BLOCK.BIRCH_LOG : BLOCK.LOG;
    const leafId = birch ? BLOCK.BIRCH_LEAVES : BLOCK.LEAVES;
    for (let i = 1; i <= trunk; i++) chunk.setLocal(lx, h + i, lz, logId);
    for (let dy = -1; dy <= 2; dy++) {
      const radius = dy >= 1 ? 1 : 2;
      for (let dx = -radius; dx <= radius; dx++)
        for (let dz = -radius; dz <= radius; dz++) {
          if (dx === 0 && dz === 0 && dy < 2) continue;
          const nx = lx + dx, nz = lz + dz, ny = top + dy;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE) continue;
          if (chunk.getLocal(nx, ny, nz) === BLOCK.AIR) chunk.setLocal(nx, ny, nz, leafId);
        }
    }
  }

  function fillChunk(chunk, CS, WH) {
    const baseX = chunk.cx * CS, baseZ = chunk.cz * CS;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        if (wx < 0 || wx >= MAP || wz < 0 || wz >= MAP) continue; // void outside map

        const fr = flattenAt(wx, wz);
        let h, top, sub, grass;
        if (fr) {
          h = fr.y; top = fr.top; sub = fr.sub; grass = false;
        } else {
          h = heightAt(wx, wz);
          if (h < 4) h = 4; if (h > WH - 6) h = WH - 6;
          const mnt = mountainAdd(wx, wz);
          if (h <= WATER_LEVEL) { top = BLOCK.SAND; sub = BLOCK.SAND; grass = false; }
          else if (mnt > 9 || h >= WATER_LEVEL + 14) { top = (h >= SNOW_Y ? BLOCK.SNOW : BLOCK.STONE); sub = BLOCK.STONE; grass = false; }
          else if (h <= WATER_LEVEL + 1) { top = BLOCK.SAND; sub = BLOCK.SAND; grass = false; }
          else { top = BLOCK.GRASS; sub = BLOCK.DIRT; grass = true; }
        }
        for (let y = 0; y <= h; y++) {
          let id;
          if (y === 0) id = BLOCK.BEDROCK;
          else if (y === h) id = top;
          else if (y >= h - 3) id = sub;
          else id = BLOCK.STONE;
          chunk.setLocal(lx, y, lz, id);
        }
        if (h < WATER_LEVEL) for (let y = h + 1; y <= WATER_LEVEL; y++) chunk.setLocal(lx, y, lz, BLOCK.WATER);
        if (grass && !isReserved(wx, wz)) decorate(chunk, lx, lz, wx, wz, h);
      }
    }
    const arr = overlayByChunk.get(chunk.cx + ',' + chunk.cz);
    if (arr) for (const [lx, ly, lz, id] of arr) if (ly >= 0 && ly < WH) chunk.setLocal(lx, ly, lz, id);
  }

  return {
    fillChunk,
    spawn,
    checkpoints,
    checkpointRegions,
    finish,
    lights,
    voidY: VOID_Y,
    waterLevel: WATER_LEVEL,
    bounds: { minX: 0, maxX: MAP - 1, minZ: 0, maxZ: MAP - 1 },
    verify,
  };
}
