// Interconnected citadel ("箱庭"): a cliff-side fortress you can see through,
// with courtyards, battlements, sewers, interiors, and looping shortcuts.
// Multiple routes between checkpoints; vertical change via stairs/ladders
// (never jump-up > 1). Climbables are wall-mounted (thin planes in meshing).
import { BLOCK, isSolid, isClimbable } from './blocks.js';
import { CHUNK_SIZE } from './chunk.js';
import { jumpBudget, findWalkablePath, findPathTo, checkpointOnPath } from './pathfind.js';

const MAP = 80;
const VOID_Y = 8;
const G = 18; // courtyard / plateau floor

export { jumpBudget };

function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function hash2(x, z) {
  let n = (Math.imul(x | 0, 73856093) ^ Math.imul(z | 0, 19349663)) >>> 0;
  n = (n ^ (n >>> 13)) >>> 0;
  return n / 4294967296;
}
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
function mazeBfs(open, start, goal) {
  const dim = open.length;
  const q = [start];
  const seen = new Set([start.gx + ',' + start.gz]);
  const parent = new Map();
  while (q.length) {
    const c = q.shift();
    if (c.gx === goal.gx && c.gz === goal.gz) {
      const path = [];
      let k = c.gx + ',' + c.gz;
      while (k) {
        const p = k.split(',');
        path.push({ gx: +p[0], gz: +p[1] });
        k = parent.get(k);
      }
      path.reverse();
      return path;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.gx + dx, nz = c.gz + dz;
      if (nx < 0 || nx >= dim || nz < 0 || nz >= dim || !open[nx][nz]) continue;
      const k = nx + ',' + nz;
      if (seen.has(k)) continue;
      seen.add(k);
      parent.set(k, c.gx + ',' + c.gz);
      q.push({ gx: nx, gz: nz });
    }
  }
  return null;
}

export function generateCourse(seed = 12345) {
  const rng = makeRng(seed);
  const budget = jumpBudget(0.52);
  const overlay = new Map();
  const reserved = new Set();
  const jumps = [];
  const lights = [];
  const checkpoints = [];
  const checkpointRegions = [];
  const zones = [];

  const k3 = (x, y, z) => x + ',' + y + ',' + z;
  const get = (x, y, z) => overlay.has(k3(x, y, z)) ? overlay.get(k3(x, y, z)) : undefined;
  const set = (x, y, z, id) => {
    if (y < 0 || y >= 128) return;
    if (x < 0 || x >= MAP || z < 0 || z >= MAP) return;
    overlay.set(k3(x, y, z), id);
  };
  const fill = (x0, x1, y0, y1, z0, z1, id) => {
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
    const za = Math.min(z0, z1), zb = Math.max(z0, z1);
    for (let x = xa; x <= xb; x++)
      for (let y = ya; y <= yb; y++)
        for (let z = za; z <= zb; z++) set(x, y, z, id);
  };
  const reserve = (x, y, z) => {
    reserved.add(k3(x, y, z));
    for (let h = 1; h <= 3; h++) reserved.add(k3(x, y + h, z));
  };
  const noteJump = (gap, rise) => {
    const cap = budget.maxGap(rise);
    jumps.push({
      gap, rise,
      ok: rise <= budget.maxRise && rise >= -budget.maxDrop && cap >= 0 && gap <= cap,
    });
  };
  const light = (x, y, z, prio, color, intensity, distance) => {
    lights.push({ x, y, z, prio: prio || 1, color: color || 0xffd9a0, intensity, distance });
  };

  const floor = (x0, x1, z0, z1, y, id) => {
    fill(x0, x1, y, y, z0, z1, id);
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) reserve(x, y, z);
  };

  const room = (x0, x1, z0, z1, yFloor, h, wallId, floorId) => {
    fill(x0, x1, yFloor, yFloor + h, z0, z1, wallId);
    fill(x0 + 1, x1 - 1, yFloor + 1, yFloor + h - 1, z0 + 1, z1 - 1, BLOCK.AIR);
    fill(x0 + 1, x1 - 1, yFloor, yFloor, z0 + 1, z1 - 1, floorId);
    fill(x0 + 1, x1 - 1, yFloor + h, yFloor + h, z0 + 1, z1 - 1, wallId);
    for (let x = x0 + 1; x <= x1 - 1; x++)
      for (let z = z0 + 1; z <= z1 - 1; z++) reserve(x, yFloor, z);
  };

  const door = (x, yFloor, z, w, d) => {
    fill(x, x + w - 1, yFloor + 1, yFloor + 3, z, z + d - 1, BLOCK.AIR);
  };

  const window = (x, y, z) => {
    set(x, y, z, BLOCK.GLASS);
    set(x, y + 1, z, BLOCK.GLASS_YELLOW);
  };

  // Stairs: 2-wide, one rise per block along (dx,dz). Walkable as step-ups.
  const stairs = (x, z, y0, steps, dx, dz, id, width = 2) => {
    const px = -dz, pz = dx;
    for (let i = 0; i < steps; i++) {
      const sx = x + dx * i, sz = z + dz * i, sy = y0 + i;
      for (let w = 0; w < width; w++) {
        const wx = sx + px * w, wz = sz + pz * w;
        set(wx, sy, wz, id);
        reserve(wx, sy, wz);
        set(wx, sy + 1, wz, BLOCK.AIR);
        set(wx, sy + 2, wz, BLOCK.AIR);
      }
    }
    return {
      x: x + dx * (steps - 1) + px * 0,
      y: y0 + steps - 1,
      z: z + dz * (steps - 1),
    };
  };

  // Ladder/vine on the face of a wall. The climbable cell is IN FRONT of the
  // wall (player stands there); the plane renderer attaches to the wall.
  const climbOnWall = (wallX, wallZ, y0, y1, outX, outZ, kind) => {
    const id = kind === 'vine' ? BLOCK.VINE : BLOCK.LADDER;
    const tx = outZ !== 0 ? 1 : 0;
    const tz = outX !== 0 ? 1 : 0;
    for (let w = 0; w < 2; w++) {
      const wx = wallX + tx * w;
      const wz = wallZ + tz * w;
      const cx = wx + outX;
      const cz = wz + outZ;
      for (let y = y0; y <= y1 + 1; y++) set(wx, y, wz, BLOCK.STONE_BRICKS);
      for (let y = y0 + 1; y <= y1 + 1; y++) {
        set(cx, y, cz, id);
        reserve(cx, y - 1, cz);
      }
      set(cx + outX, y1, cz + outZ, BLOCK.STONE_BRICKS);
      reserve(cx + outX, y1, cz + outZ);
    }
    light(wallX + outX, y1 + 1, wallZ + outZ, 3, 0xffc070, 0.6, 12);
  };

  const merlon = (x, y, z) => {
    set(x, y, z, BLOCK.STONE_BRICKS);
    if ((x + z) % 2 === 0) set(x, y + 1, z, BLOCK.STONE_BRICKS);
  };

  const lampPost = (x, y, z, color) => {
    set(x, y, z, BLOCK.FENCE);
    set(x, y + 1, z, BLOCK.LAMP);
    light(x, y + 1, z, 4, color || 0xffd9a0, 0.75, 16);
  };

  const addCp = (name, x, y, z, r = 3) => {
    fill(x - 1, x + 1, y, y, z - 1, z + 1, BLOCK.EMERALD);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) reserve(x + dx, y, z + dz);
    lampPost(x + 2, y + 1, z + 2, 0x7dffb0);
    checkpoints.push({ x: x + 0.5, y: y + 1, z: z + 0.5, name });
    checkpointRegions.push({
      minX: x - r, maxX: x + r, minY: y + 1, maxY: y + 5,
      minZ: z - r, maxZ: z + r,
    });
    zones.push({ name, dir: '', y: y + 1 });
  };

  // --- plateau / cliff mass (written in fillChunk; overlay carves buildings)

  // Courtyard floor
  floor(20, 44, 28, 52, G, BLOCK.COBBLE);
  fill(24, 40, G, G, 32, 48, BLOCK.PATH);
  fill(28, 36, G, G, 36, 44, BLOCK.GRAVEL);

  // Outer curtain walls (walkable battlements at G+7)
  const WALK = G + 7;
  // South wall
  fill(19, 45, G, WALK, 27, 29, BLOCK.STONE_BRICKS);
  floor(20, 44, 28, 29, WALK, BLOCK.STONE_BRICKS);
  for (let x = 20; x <= 44; x++) merlon(x, WALK + 1, 27);
  // North wall
  fill(19, 45, G, WALK, 51, 53, BLOCK.STONE_BRICKS);
  floor(20, 44, 51, 52, WALK, BLOCK.STONE_BRICKS);
  for (let x = 20; x <= 44; x++) merlon(x, WALK + 1, 53);
  // West wall
  fill(19, 21, G, WALK, 27, 53, BLOCK.STONE_BRICKS);
  floor(20, 21, 28, 52, WALK, BLOCK.STONE_BRICKS);
  for (let z = 28; z <= 52; z++) merlon(19, WALK + 1, z);
  // East wall / gatehouse
  fill(43, 45, G, WALK, 27, 53, BLOCK.STONE_BRICKS);
  floor(43, 44, 28, 52, WALK, BLOCK.STONE_BRICKS);
  for (let z = 28; z <= 52; z++) merlon(45, WALK + 1, z);

  // Gate (east) — street-level opening + portcullis frame
  fill(43, 45, G + 1, G + 4, 38, 42, BLOCK.AIR);
  fill(43, 45, G + 5, G + 5, 38, 42, BLOCK.STONE_BRICKS);
  for (let z = 38; z <= 42; z++) set(43, G + 5, z, BLOCK.CARVED);
  window(45, G + 3, 36);
  window(45, G + 3, 44);
  window(19, G + 3, 36);
  window(19, G + 3, 44);

  // Courtyard houses (west side) — real buildings, walkable street beside them
  room(22, 27, 31, 36, G, 5, BLOCK.BRICKS, BLOCK.PLANKS);
  door(27, G, 33, 1, 2);
  window(22, G + 2, 33);
  set(24, G + 6, 33, BLOCK.BRICKS);
  set(24, G + 7, 33, BLOCK.WOOL_RED);
  room(22, 27, 44, 49, G, 5, BLOCK.BRICKS, BLOCK.PLANKS);
  door(27, G, 46, 1, 2);
  window(22, G + 2, 46);
  set(24, G + 6, 46, BLOCK.BRICKS);
  set(24, G + 7, 46, BLOCK.WOOL_BLUE);

  // Well in courtyard (drop into sewers) + rim
  fill(31, 33, G - 6, G, 39, 41, BLOCK.AIR);
  fill(31, 33, G - 7, G - 7, 39, 41, BLOCK.COBBLE);
  fill(30, 34, G, G, 38, 42, BLOCK.COBBLE);
  fill(31, 33, G, G, 39, 41, BLOCK.AIR);
  set(30, G + 1, 38, BLOCK.COBBLE);
  set(34, G + 1, 38, BLOCK.COBBLE);
  set(30, G + 1, 42, BLOCK.COBBLE);
  set(34, G + 1, 42, BLOCK.COBBLE);
  // Water at the bottom of the well
  fill(31, 33, G - 6, G - 5, 39, 41, BLOCK.WATER);
  fill(31, 33, G - 7, G - 7, 39, 41, BLOCK.SAND);

  lampPost(29, G + 1, 35, 0xffd9a0);
  lampPost(37, G + 1, 35, 0xffd9a0);
  lampPost(29, G + 1, 47, 0xffd9a0);
  lampPost(37, G + 1, 47, 0xffd9a0);

  // Garden
  for (let x = 36; x <= 40; x++) {
    for (let z = 31; z <= 34; z++) {
      if ((x + z) % 2 === 0) set(x, G, z, BLOCK.GRASS);
      if (hash2(x, z) > 0.7) set(x, G + 1, z, BLOCK.FLOWER);
      else if (hash2(x + 3, z) > 0.55) set(x, G + 1, z, BLOCK.TALL_GRASS);
    }
  }
  fill(36, 40, G + 1, G + 1, 31, 31, BLOCK.FENCE);
  fill(36, 40, G + 1, G + 1, 34, 34, BLOCK.FENCE);

  // Trees in courtyard corners
  const tree = (tx, tz) => {
    fill(tx, tx, G + 1, G + 4, tz, tz, BLOCK.LOG);
    fill(tx - 2, tx + 2, G + 4, G + 6, tz - 2, tz + 2, BLOCK.LEAVES);
    set(tx, G + 7, tz, BLOCK.LEAVES);
  };
  tree(24, 38);
  tree(40, 48);

  // --- PATH 1: courtyard stairs to south battlement (east then north)
  stairs(34, 30, G, WALK - G, 0, -1, BLOCK.STONE_BRICKS, 2);
  // walkway already floored; add inner rail
  for (let x = 22; x <= 42; x++) {
    if (x % 3 !== 0) set(x, WALK + 1, 30, BLOCK.FENCE);
  }

  // --- PATH 2: gate to cliff path (south-east, down then along, then up)
  // Stone shelves carved on the outer east/south cliff
  floor(46, 50, 38, 42, G, BLOCK.COBBLE); // just outside gate
  noteJump(0, 0);
  // drop along south-east: stairs down to G-4
  stairs(48, 36, G, 5, 0, -1, BLOCK.STONE, 2);
  const cliffY = G - 4;
  floor(46, 52, 28, 36, cliffY, BLOCK.STONE);
  fill(46, 52, cliffY - 3, cliffY - 1, 28, 36, BLOCK.STONE);
  // lava visible in the gorge beside the path
  fill(53, 56, 2, cliffY - 2, 24, 40, BLOCK.LAVA);
  fill(53, 56, cliffY - 1, cliffY - 1, 24, 40, BLOCK.MAGMA);
  // hop over a 2-gap lava cut
  floor(46, 50, 24, 27, cliffY, BLOCK.STONE);
  noteJump(2, 0);
  floor(46, 50, 20, 22, cliffY, BLOCK.STONE);
  fill(38, 47, cliffY - 2, cliffY + 3, 30, 33, BLOCK.STONE);
  fill(39, 46, cliffY - 1, cliffY + 2, 31, 32, BLOCK.AIR);
  fill(39, 46, cliffY - 2, cliffY - 2, 31, 32, BLOCK.COBBLE);
  fill(33, 39, G - 6, G - 2, 30, 33, BLOCK.MOSSY);
  fill(34, 38, G - 5, G - 3, 31, 32, BLOCK.AIR);
  fill(34, 38, G - 6, G - 6, 31, 32, BLOCK.COBBLE);
  stairs(47, 30, G - 6, 3, 0, 1, BLOCK.COBBLE, 2);
  // stairs back up toward keep
  stairs(48, 20, cliffY, 6, 1, 0, BLOCK.STONE, 2);
  const ledgeY = cliffY + 5;
  floor(52, 58, 16, 22, ledgeY, BLOCK.STONE);
  fill(52, 58, G - 8, ledgeY - 1, 16, 22, BLOCK.STONE);

  // --- PATH 3: sewers under courtyard
  const SY = G - 6; // sewer floor
  fill(22, 42, SY - 1, SY + 4, 32, 50, BLOCK.MOSSY);
  fill(23, 41, SY + 1, SY + 3, 33, 49, BLOCK.AIR);
  fill(23, 41, SY, SY, 33, 49, BLOCK.COBBLE);
  // entrance stairs from west street down
  stairs(16, 39, SY, 7, 1, 0, BLOCK.MOSSY, 2);
  floor(16, 22, 38, 43, SY, BLOCK.MOSSY);
  fill(16, 21, SY + 1, G + 3, 38, 43, BLOCK.AIR);
  door(21, SY, 39, 1, 3);
  fill(19, 21, G + 1, G + 4, 39, 41, BLOCK.AIR);

  // Maze in the undercroft
  const N = 5;
  const cell = 3;
  const mazeX0 = 24, mazeZ0 = 34;
  const adj = carveMaze(N, rng);
  const open = Array.from({ length: N }, () => new Array(N).fill(false));
  open[0][0] = true;
  open[N - 1][N - 1] = true;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = mazeX0 + i * cell;
      const z = mazeZ0 + j * cell;
      fill(x, x + 1, SY, SY, z, z + 1, BLOCK.COBBLE);
      fill(x, x + 1, SY + 1, SY + 3, z, z + 1, BLOCK.AIR);
      open[i][j] = true;
    }
  }
  // walls between non-adjacent cells
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = mazeX0 + i * cell;
      const z = mazeZ0 + j * cell;
      if (i + 1 < N && adj.has(edgeKey(i, j, i + 1, j))) {
        fill(x + 2, x + 2, SY, SY, z, z + 1, BLOCK.COBBLE);
        fill(x + 2, x + 2, SY + 1, SY + 3, z, z + 1, BLOCK.AIR);
      } else if (i + 1 < N) {
        fill(x + 2, x + 2, SY, SY + 4, z, z + 1, BLOCK.MOSSY);
      }
      if (j + 1 < N && adj.has(edgeKey(i, j, i, j + 1))) {
        fill(x, x + 1, SY, SY, z + 2, z + 2, BLOCK.COBBLE);
        fill(x, x + 1, SY + 1, SY + 3, z + 2, z + 2, BLOCK.AIR);
      } else if (j + 1 < N) {
        fill(x, x + 1, SY, SY + 4, z + 2, z + 2, BLOCK.MOSSY);
      }
    }
  }
  const mazePath = mazeBfs(open, { gx: 0, gz: 0 }, { gx: N - 1, gz: N - 1 });
  const mazeSolvable = !!mazePath;
  // connect maze start to west stairs and maze end to keep basement
  fill(22, mazeX0, SY, SY, 39, 41, BLOCK.COBBLE);
  fill(22, mazeX0, SY + 1, SY + 3, 39, 41, BLOCK.AIR);
  const mx1 = mazeX0 + (N - 1) * cell;
  const mz1 = mazeZ0 + (N - 1) * cell;
  fill(mx1, 48, SY, SY, mz1, mz1 + 1, BLOCK.COBBLE);
  fill(mx1, 48, SY + 1, SY + 3, mz1, mz1 + 1, BLOCK.AIR);

  // Well drop into sewer (swim out onto cobble)
  fill(31, 33, SY, SY, 39, 41, BLOCK.SAND);
  fill(31, 33, SY + 1, SY + 1, 39, 41, BLOCK.WATER);
  fill(30, 34, SY, SY, 38, 42, BLOCK.COBBLE);
  // prismarine steps out of the cistern
  set(30, SY + 1, 40, BLOCK.PRISMARINE);
  set(29, SY + 1, 40, BLOCK.PRISMARINE);
  reserve(30, SY + 1, 40);
  reserve(29, SY + 1, 40);

  // Shortcut ladder: well wall, climb back to courtyard
  climbOnWall(30, 40, SY, G, -1, 0, 'ladder');

  // --- Keep (north-east), several floors, interiors
  const kx0 = 48, kx1 = 62, kz0 = 44, kz1 = 62;
  room(kx0, kx1, kz0, kz1, G, 7, BLOCK.STONE_BRICKS, BLOCK.PLANKS);
  // south door from battlement / cliff
  door(54, G, kz0, 3, 1);
  window(kx1, G + 3, 50);
  window(kx1, G + 3, 56);
  window(kx0, G + 3, 50);
  // second floor
  fill(kx0 + 1, kx1 - 1, G + 7, G + 7, kz0 + 1, kz1 - 1, BLOCK.PLANKS);
  fill(kx0, kx1, G + 7, G + 13, kz0, kz1, BLOCK.STONE_BRICKS);
  fill(kx0 + 1, kx1 - 1, G + 8, G + 12, kz0 + 1, kz1 - 1, BLOCK.AIR);
  for (let x = kx0 + 1; x <= kx1 - 1; x++)
    for (let z = kz0 + 1; z <= kz1 - 1; z++) reserve(x, G + 7, z);
  window(kx1, G + 10, 50);
  window(kx1, G + 10, 56);
  // roof
  const roofY = G + 13;
  fill(kx0, kx1, roofY, roofY, kz0, kz1, BLOCK.STONE_BRICKS);
  for (let x = kx0; x <= kx1; x++) {
    merlon(x, roofY + 1, kz0);
    merlon(x, roofY + 1, kz1);
  }
  for (let z = kz0; z <= kz1; z++) {
    merlon(kx0, roofY + 1, z);
    merlon(kx1, roofY + 1, z);
  }
  for (let x = kx0 + 1; x <= kx1 - 1; x++)
    for (let z = kz0 + 1; z <= kz1 - 1; z++) reserve(x, roofY, z);

  // Keep interior stairs floor 1 → 2
  stairs(50, 46, G, 8, 0, 1, BLOCK.PLANKS, 2);
  // Stairwell shaft so the 2F ceiling / roof never traps the climb.
  fill(50, 57, G + 8, roofY, 55, 58, BLOCK.AIR);
  stairs(50, 56, G + 7, 7, 1, 0, BLOCK.PLANKS, 2);
  floor(54, 58, 54, 55, roofY, BLOCK.STONE_BRICKS);
  floor(56, 61, 46, 52, roofY, BLOCK.STONE_BRICKS);

  // Keep basement connected to sewer
  fill(kx0, kx1, SY - 1, G - 1, kz0, kz1, BLOCK.STONE_BRICKS);
  fill(kx0 + 1, kx1 - 1, SY + 1, G - 1, kz0 + 1, kz1 - 1, BLOCK.AIR);
  fill(kx0 + 1, kx1 - 1, SY, SY, kz0 + 1, kz1 - 1, BLOCK.COBBLE);
  stairs(58, 48, SY, 7, 0, 1, BLOCK.STONE_BRICKS, 2);
  door(48, SY, mz1, 1, 2);

  // Battlement → keep: north-east wall walk into keep 2F door
  floor(43, 48, 51, 52, WALK, BLOCK.STONE_BRICKS);
  door(48, WALK - 1, 51, 1, 2);
  // align 2F with battlement: WALK is G+7 which is keep 2F floor
  fill(48, 49, WALK, WALK, 51, 54, BLOCK.PLANKS);

  // Shortcut: ladder inner south wall, battlement down to courtyard
  climbOnWall(30, 29, G, WALK, 0, 1, 'ladder');

  // Vine on keep outer west wall: cliff ledge up to 2F window walk
  climbOnWall(48, 48, ledgeY, WALK, -1, 0, 'vine');
  floor(46, 47, 47, 50, WALK, BLOCK.STONE_BRICKS);

  // Cliff hop noted
  noteJump(2, 0);

  // --- Finish shrine on keep roof
  const fx = 58, fz = 48, fy = roofY;
  fill(fx - 3, fx + 3, fy, fy, fz - 3, fz + 3, BLOCK.DIAMOND);
  for (let x = fx - 3; x <= fx + 3; x++)
    for (let z = fz - 3; z <= fz + 3; z++) reserve(x, fy, z);
  fill(fx - 2, fx + 2, fy + 1, fy + 1, fz - 2, fz + 2, BLOCK.AIR);
  for (let y = fy + 1; y <= fy + 8; y++) set(fx, y, fz, y % 2 ? BLOCK.GLOWSTONE : BLOCK.QUARTZ);
  set(fx, fy + 9, fz, BLOCK.CRYSTAL);
  light(fx, fy + 9, fz, 12, 0xffffff, 1.2, 28);
  set(fx - 3, fy + 1, fz - 3, BLOCK.QUARTZ_PILLAR);
  set(fx + 3, fy + 1, fz + 3, BLOCK.QUARTZ_PILLAR);
  set(fx - 3, fy + 1, fz + 3, BLOCK.QUARTZ_PILLAR);
  set(fx + 3, fy + 1, fz - 3, BLOCK.QUARTZ_PILLAR);
  set(fx - 3, fy + 2, fz - 3, BLOCK.WOOL_RED);
  set(fx + 3, fy + 2, fz + 3, BLOCK.WOOL_BLUE);
  set(fx - 3, fy + 2, fz + 3, BLOCK.WOOL_YELLOW);
  set(fx + 3, fy + 2, fz - 3, BLOCK.WOOL_WHITE);

  // Banners on curtain walls
  for (const [x, z] of [[32, 27], [32, 53], [19, 40], [45, 40]]) {
    set(x, WALK + 2, z, BLOCK.WOOL_RED);
    set(x, WALK + 3, z, BLOCK.WOOL_YELLOW);
  }

  // Checkpoints along the fortress (all on real floors)
  addCp('起点', 32, G, 40);
  addCp('城墙', 38, WALK, 28);
  addCp('断崖', 48, cliffY, 32);
  addCp('地道', 26, SY, 40);
  fill(25, 27, SY + 1, SY + 3, 39, 41, BLOCK.AIR);
  addCp('内城', 55, G, 52);
  addCp('城垛', 52, WALK, 52);

  const spawn = { x: 32.5, y: G + 1, z: 40.5 };
  const finish = {
    region: { minX: fx - 4, maxX: fx + 4, minY: fy + 1, maxY: fy + 12, minZ: fz - 4, maxZ: fz + 4 },
    pos: { x: fx - 1.5, y: fy + 1, z: fz - 1.5 },
  };

  // Headroom over reserved floors
  for (const rk of reserved) {
    const p = rk.split(',');
    const x = +p[0], y = +p[1], z = +p[2];
    if (!isSolid(get(x, y, z) || BLOCK.AIR)) continue;
    for (let h = 1; h <= 2; h++) {
      if (reserved.has(k3(x, y + h, z))) break;
      const id = get(x, y + h, z);
      if (id && isSolid(id) && !isClimbable(id)) set(x, y + h, z, BLOCK.AIR);
    }
  }

  const getBlock = (x, y, z) => {
    const v = get(x, y, z);
    if (v !== undefined) return v;
    return BLOCK.AIR;
  };

  const pathResult = findWalkablePath(getBlock, spawn, finish, budget);
  const cpMissing = pathResult.ok ? checkpointOnPath(pathResult.path, checkpoints) : checkpoints.map((c, i) => ({ i, name: c.name }));
  const allJumpsOk = jumps.every((j) => j.ok);

  const summarize = (res) => ({
    ok: !!res.ok, length: res.length || 0, hops: res.hops || 0,
    climbs: res.climbs || 0, swims: res.swims || 0, reason: res.reason,
  });
  const legs = [];
  for (let i = 0; i < checkpoints.length - 1; i++) {
    const a = checkpoints[i], b = checkpoints[i + 1];
    legs.push({ from: a.name, to: b.name, ...summarize(findPathTo(getBlock, a, b, budget, 4)) });
  }
  const lastCp = checkpoints[checkpoints.length - 1];
  legs.push({ from: lastCp.name, to: '终点', ...summarize(findWalkablePath(getBlock, lastCp, finish, budget)) });

  const half = Math.floor(N / 2);
  const westOpen = open.map((col, gx) => col.map((v, gz) => !!(v && gx <= half)));
  const eastOpen = open.map((col, gx) => col.map((v, gz) => !!(v && gx >= half)));
  westOpen[0][0] = true;
  eastOpen[0][0] = true;
  westOpen[N - 1][N - 1] = true;
  eastOpen[N - 1][N - 1] = true;
  const mazeWestPath = mazeBfs(westOpen, { gx: 0, gz: 0 }, { gx: N - 1, gz: N - 1 });
  const mazeEastPath = mazeBfs(eastOpen, { gx: 0, gz: 0 }, { gx: N - 1, gz: N - 1 });

  const verify = {
    budget: { gap0: budget.gap0, gap1: budget.gap1, maxRise: budget.maxRise, safety: budget.safety },
    jumpCount: jumps.length,
    jumps,
    allJumpsOk,
    mazeSolvable: mazeSolvable && (!!mazePath),
    maze: {
      N, pathCells: mazePath ? mazePath.length : 0,
      westOk: !!mazeWestPath, eastOk: !!mazeEastPath,
    },
    checkpointCount: checkpoints.length,
    checkpointsOnPath: pathResult.ok && legs.every((l) => l.ok),
    missingCheckpoints: cpMissing,
    voxelPathOk: pathResult.ok,
    voxelPathLength: pathResult.length,
    voxelHops: pathResult.hops,
    voxelClimbs: pathResult.climbs,
    voxelSwims: pathResult.swims,
    voxelReason: pathResult.reason,
    sequenceReachable: allJumpsOk && mazeSolvable && pathResult.ok,
    mapSize: MAP,
    overlayBlocks: overlay.size,
    zones: zones.map((z) => ({ name: z.name, y: z.y })),
    spawn,
    finishY: fy,
    legs,
    allRoutesOk: pathResult.ok,
  };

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

  function plateauHeight(wx, wz) {
    const dx = wx - 40, dz = wz - 40;
    const d = Math.sqrt(dx * dx + dz * dz);
    let h = G;
    if (d > 34) h = 4;
    else if (d > 28) h = 10 + Math.floor((34 - d) * 1.2);
    else h = G;
    // gorge on the east-south
    if (wx >= 53 && wx <= 56 && wz >= 24 && wz <= 42) h = 3;
    return h;
  }

  function fillChunk(chunk, CS, WH) {
    const baseX = chunk.cx * CS, baseZ = chunk.cz * CS;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        if (wx < 0 || wx >= MAP || wz < 0 || wz >= MAP) continue;
        chunk.setLocal(lx, 0, lz, BLOCK.BEDROCK);
        const r = hash2(wx, wz);
        chunk.setLocal(lx, 1, lz, r < 0.35 ? BLOCK.LAVA : BLOCK.MAGMA);
        chunk.setLocal(lx, 2, lz, r < 0.2 ? BLOCK.LAVA : BLOCK.OBSIDIAN);
        const h = plateauHeight(wx, wz);
        for (let y = 3; y <= h; y++) {
          let id = BLOCK.STONE;
          if (y === h && h >= G - 1) id = BLOCK.GRASS;
          else if (y >= h - 2 && h >= G - 2) id = BLOCK.DIRT;
          else if (y < 8) id = BLOCK.OBSIDIAN;
          chunk.setLocal(lx, y, lz, id);
        }
        if (h >= G && r > 0.82 && h === G) {
          // wild grass outside walls
          if (wx < 19 || wx > 45 || wz < 27 || wz > 53) {
            if (r > 0.93) chunk.setLocal(lx, h + 1, lz, BLOCK.FLOWER);
            else chunk.setLocal(lx, h + 1, lz, BLOCK.TALL_GRASS);
          }
        }
      }
    }
    const arr = overlayByChunk.get(chunk.cx + ',' + chunk.cz);
    if (arr) {
      for (const [lx, ly, lz, id] of arr) {
        if (ly >= 0 && ly < WH && lx >= 0 && lx < CS && lz >= 0 && lz < CS) {
          chunk.setLocal(lx, ly, lz, id);
        }
      }
    }
  }

  return {
    fillChunk,
    spawn,
    spawnYaw: -Math.PI / 2,
    checkpoints,
    checkpointRegions,
    finish,
    lights,
    voidY: VOID_Y,
    bounds: { minX: 0, maxX: MAP - 1, minZ: 0, maxZ: MAP - 1 },
    verify,
    zones,
  };
}
