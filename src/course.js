// Parkour + Maze course generator ("跑酷迷宫").
//
// Ember Gate → Ash Spire → Crystal Archipelago → Hollow maze
// → Glass Keep → Sky Sanctum
//
// Path is 2-wide on the required route, jumps use a conservative budget,
// then a voxel BFS on actual solid tops must reach the finish. If it fails,
// stepping stones are inserted until it succeeds.
import { BLOCK, isSolid, isClimbable } from './blocks.js';
import { CHUNK_SIZE } from './chunk.js';
import { jumpBudget, findWalkablePath, checkpointOnPath } from './pathfind.js';

const MAP = 80;
const VOID_Y = 10;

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
  const anchors = [];
  const segments = [];

  const k3 = (x, y, z) => x + ',' + y + ',' + z;
  const get = (x, y, z) => overlay.get(k3(x, y, z)) || BLOCK.AIR;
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
        for (let zz = za; zz <= zb; zz++) set(x, y, zz, id);
  };
  const reserve = (x, y, z) => {
    reserved.add(k3(x, y, z));
    for (let h = 1; h <= 3; h++) reserved.add(k3(x, y + h, z));
  };
  const isReserved = (x, y, z) => reserved.has(k3(x, y, z));
  const dSet = (x, y, z, id) => {
    if (isReserved(x, y, z)) return false;
    set(x, y, z, id);
    return true;
  };
  const noteJump = (gap, rise) => {
    const cap = budget.maxGap(rise);
    jumps.push({ gap, rise, ok: rise <= budget.maxRise && rise >= -budget.maxDrop && cap >= 0 && gap <= cap });
  };
  const light = (x, y, z, prio, color, intensity, distance) => {
    lights.push({ x, y, z, prio: prio || 1, color: color || 0xffd9a0, intensity, distance });
  };

  let px = 0, py = 0, pz = 0, fx = 1, fz = 0;
  const perp = () => [-fz, fx];
  const face = (dx, dz) => { fx = dx; fz = dz; };

  const plot = (x, y, z, width, depth, id) => {
    const [sx, sz] = perp();
    const w0 = -Math.floor((width - 1) / 2);
    for (let d = 0; d < depth; d++) {
      for (let w = 0; w < width; w++) {
        const bx = x + fx * d + sx * (w0 + w);
        const bz = z + fz * d + sz * (w0 + w);
        set(bx, y, bz, id);
        reserve(bx, y, bz);
      }
    }
  };
  const mark = (x, y, z) => {
    set(x, y, z, BLOCK.GLOWSTONE);
    reserve(x, y, z);
  };
  const extend = (depth, width, id) => {
    const nx = px + fx, nz = pz + fz;
    plot(nx, py, nz, width, depth, id);
    mark(nx, py, nz);
    px = nx + fx * (depth - 1);
    pz = nz + fz * (depth - 1);
    anchors.push({ x: px, y: py, z: pz });
    segments.push({ type: 'walk', x: px, y: py, z: pz, depth });
  };
  const hop = (gap, rise, width, depth, id) => {
    const y = py + rise;
    const nx = px + fx * (gap + 1);
    const nz = pz + fz * (gap + 1);
    plot(nx, y, nz, width, depth, id);
    mark(nx, y, nz);
    noteJump(gap, rise);
    px = nx + fx * (depth - 1);
    pz = nz + fz * (depth - 1);
    py = y;
    anchors.push({ x: px, y: py, z: pz });
    segments.push({ type: 'hop', gap, rise, x: px, y: py, z: pz });
  };
  const padAt = (x, y, z, w, d, id) => {
    x = Math.max(1, Math.min(MAP - 2, x | 0));
    z = Math.max(1, Math.min(MAP - 2, z | 0));
    y = Math.max(12, Math.min(120, y | 0));
    const hx = Math.floor((w - 1) / 2);
    const hz = Math.floor((d - 1) / 2);
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        set(x - hx + dx, y, z - hz + dz, id);
        reserve(x - hx + dx, y, z - hz + dz);
      }
    }
    mark(x, y, z);
    px = x; py = y; pz = z;
    anchors.push({ x, y, z });
  };
  const checkpoint = (name) => {
    const y = py;
    const x0 = px + fx, z0 = pz + fz;
    const depth = 3, width = 5;
    plot(x0, y, z0, width, depth, BLOCK.EMERALD);
    px = x0 + fx * (depth - 1);
    pz = z0 + fz * (depth - 1);
    mark(px, y, pz);
    const [sx, sz] = perp();
    dSet(px + sx * 3, y + 1, pz + sz * 3, BLOCK.LAMP);
    dSet(px - sx * 3, y + 1, pz - sz * 3, BLOCK.LAMP);
    light(px, y + 3, pz, 10, 0x7dffb0, 1.1, 22);
    checkpoints.push({ x: px + 0.5, y: y + 1, z: pz + 0.5, name });
    checkpointRegions.push({
      minX: Math.min(x0, px) - 2, maxX: Math.max(x0, px) + 2,
      minY: y + 1, maxY: y + 6,
      minZ: Math.min(z0, pz) - 2, maxZ: Math.max(z0, pz) + 2,
    });
    anchors.push({ x: px, y, z: pz });
    segments.push({ type: 'checkpoint', name, x: px, y, z: pz });
  };
  // Wall behind, vines in the standing column, landing pad FORWARD.
  const vineUp = (H) => {
    const bx = px - fx, bz = pz - fz;
    for (let h = 0; h <= H + 2; h++) set(bx, py + h, bz, BLOCK.STONE_BRICKS);
    for (let h = 1; h <= H + 1; h++) {
      set(px, py + h, pz, BLOCK.VINE);
      reserve(px, py + h - 1, pz);
    }
    const lx = px + fx, lz = pz + fz;
    plot(lx, py + H, lz, 3, 3, BLOCK.QUARTZ);
    mark(lx, py + H, lz);
    set(px, py + H, pz, BLOCK.VINE);
    set(px, py + H + 1, pz, BLOCK.VINE);
    light(lx, py + H + 2, lz, 4, 0x88ffaa, 0.8, 16);
    px = lx + fx * 2;
    pz = lz + fz * 2;
    py += H;
    anchors.push({ x: px, y: py, z: pz });
    segments.push({ type: 'climb', h: H, x: px, y: py, z: pz });
  };
  const pillar = (x, y0, y1, z, id) => fill(x, x, y0, y1, z, z, id);
  const lantern = (x, y, z, color) => {
    const [sx, sz] = perp();
    const lx = x + sx * 2, lz = z + sz * 2;
    if (!isReserved(lx, y + 1, lz)) {
      set(lx, y + 1, lz, BLOCK.FENCE);
      set(lx, y + 2, lz, BLOCK.LAMP);
      light(lx, y + 2, lz, 3, color || 0xffd9a0, 0.7, 14);
    }
  };
  const arch = () => {
    const [sx, sz] = perp();
    for (const s of [-2, 2]) {
      const wx = px + sx * s, wz = pz + sz * s;
      if (!isReserved(wx, py + 1, wz)) pillar(wx, py + 1, py + 3, wz, BLOCK.QUARTZ_PILLAR);
    }
    for (let w = -2; w <= 2; w++) dSet(px + sx * w, py + 4, pz + sz * w, BLOCK.QUARTZ);
  };
  const stitch = (tx, ty, tz, id, depth = 0) => {
    tx = Math.max(1, Math.min(MAP - 2, tx | 0));
    tz = Math.max(1, Math.min(MAP - 2, tz | 0));
    ty = Math.max(12, Math.min(120, ty | 0));
    if (depth > 12) {
      padAt(tx, ty, tz, 2, 2, id);
      return;
    }
    const ax = px, ay = py, az = pz;
    const hDist = Math.max(Math.abs(tx - ax), Math.abs(tz - az));
    const v = ty - ay;
    if (v >= 3 && hDist < v) {
      if (Math.abs(tx - ax) >= Math.abs(tz - az)) face(tx >= ax ? 1 : -1, 0);
      else face(0, tz >= az ? 1 : -1);
      vineUp(Math.min(v, 10));
      if (px !== tx || pz !== tz || py !== ty) stitch(tx, ty, tz, id, depth + 1);
      return;
    }
    if (v >= 5 && hDist <= 4) {
      if (Math.abs(tx - ax) >= Math.abs(tz - az)) face(tx >= ax ? 1 : -1, 0);
      else face(0, tz >= az ? 1 : -1);
      vineUp(Math.min(v, 10));
      if (px !== tx || pz !== tz || py !== ty) stitch(tx, ty, tz, id, depth + 1);
      return;
    }
    if (Math.abs(tx - ax) >= Math.abs(tz - az)) face(tx === ax ? fx : (tx > ax ? 1 : -1), 0);
    else face(0, tz === az ? fz : (tz > az ? 1 : -1));
    const layPads = (fromX, fromY, fromZ, toX, toY, toZ) => {
      const hd = Math.max(Math.abs(toX - fromX), Math.abs(toZ - fromZ));
      const vd = toY - fromY;
      const st = ((vd !== 0) ? budget.gap1 : budget.gap0) + 1;
      const nn = Math.max(Math.ceil(hd / st) || 0, Math.abs(vd), 1);
      let lx = fromX, ly = fromY, lz = fromZ;
      for (let i = 1; i <= nn; i++) {
        const t = i / nn;
        const x = Math.round(fromX + (toX - fromX) * t);
        const z = Math.round(fromZ + (toZ - fromZ) * t);
        const y = Math.round(fromY + (toY - fromY) * t);
        const rise = y - ly;
        const gap = Math.max(Math.abs(x - lx), Math.abs(z - lz)) - 1;
        padAt(x, y, z, 2, 2, id);
        lantern(x, y, z, 0xffe0a0);
        if (gap >= 0) noteJump(Math.max(0, gap), rise);
        segments.push({ type: 'stitch', gap: Math.max(0, gap), rise, x, y, z });
        lx = x; ly = y; lz = z;
      }
    };
    if (ax !== tx) layPads(ax, ay, az, tx, ay, az);
    if (pz !== tz) layPads(px, py, pz, px, py, tz);
    if (py !== ty) {
      const rise = ty - py;
      if (rise >= 2) {
        if (Math.abs(tx - px) >= Math.abs(tz - pz)) face(tx >= px ? 1 : -1, 0);
        else face(0, tz >= pz ? 1 : -1);
        vineUp(Math.min(rise, 10));
      } else if (rise !== 0) {
        face(tx !== px ? (tx > px ? 1 : -1) : fx, tz !== pz && tx === px ? (tz > pz ? 1 : -1) : fz);
        hop(0, rise, 2, 2, id);
      }
    }
    padAt(tx, ty, tz, 2, 2, id);
  };

  // =========================================================================
  // ZONE 1 — Ember Gate
  // =========================================================================
  zones.push({ id: 'ember', name: '熔岩门', y: [18, 22] });
  fill(4, 18, 18, 18, 34, 46, BLOCK.OBSIDIAN);
  for (let x = 4; x <= 18; x++) {
    set(x, 18, 34, BLOCK.GOLD); set(x, 18, 46, BLOCK.GOLD);
    dSet(x, 19, 34, BLOCK.FENCE); dSet(x, 19, 46, BLOCK.FENCE);
  }
  for (let z = 34; z <= 46; z++) {
    set(4, 18, z, BLOCK.GOLD); set(18, 18, z, BLOCK.GOLD);
    dSet(4, 19, z, BLOCK.FENCE);
  }
  fill(18, 18, 19, 19, 38, 42, BLOCK.AIR);
  fill(8, 12, 18, 18, 38, 42, BLOCK.EMERALD);
  for (let x = 8; x <= 12; x++) mark(x, 18, 40);

  for (const [tx, tz] of [[5, 35], [5, 45], [17, 35], [17, 45]]) {
    pillar(tx, 19, 25, tz, BLOCK.OBSIDIAN);
    set(tx, 26, tz, BLOCK.MAGMA);
    light(tx, 26, tz, 8, 0xff7030, 1.0, 20);
    dSet(tx + 1, 22, tz, BLOCK.WOOL_RED);
    dSet(tx + 1, 23, tz, BLOCK.WOOL_YELLOW);
    dSet(tx + 1, 24, tz, BLOCK.WOOL_RED);
  }
  for (const z of [36, 40, 44]) {
    pillar(4, 19, 24, z, BLOCK.QUARTZ_PILLAR);
    dSet(4, 25, z, BLOCK.WOOL_RED);
    dSet(4, 23, z, BLOCK.WOOL_YELLOW);
  }
  // Gate frame facing the canal.
  for (const z of [36, 44]) pillar(18, 19, 24, z, BLOCK.QUARTZ_PILLAR);
  fill(18, 18, 25, 26, 36, 44, BLOCK.GOLD);
  fill(18, 18, 19, 24, 38, 42, BLOCK.AIR);
  for (let z = 37; z <= 43; z += 2) dSet(18, 24, z, BLOCK.GLASS_RED);

  fill(19, 32, 12, 12, 36, 44, BLOCK.LAVA);
  fill(19, 32, 11, 11, 36, 44, BLOCK.MAGMA);
  for (const z of [36, 44]) {
    for (let x = 20; x <= 30; x += 2) {
      dSet(x, 13, z, BLOCK.OBSIDIAN);
      dSet(x, 18, z, BLOCK.GOLD);
    }
  }

  const spawn = { x: 10.5, y: 19, z: 40.5 };
  checkpoints.push({ x: spawn.x, y: spawn.y, z: spawn.z, name: '起点' });
  checkpointRegions.push(null);
  for (let x = 8; x <= 12; x++) for (let z = 38; z <= 42; z++) reserve(x, 18, z);

  px = 16; py = 18; pz = 40; face(1, 0);
  anchors.push({ x: px, y: py, z: pz });
  hop(2, 0, 2, 2, BLOCK.MAGMA); arch(); lantern(px, py, pz, 0xff7030);
  hop(2, 0, 2, 2, BLOCK.OBSIDIAN); arch();
  hop(1, 1, 2, 2, BLOCK.GOLD); lantern(px, py, pz, 0xffc070);
  hop(2, 0, 2, 2, BLOCK.MAGMA);
  checkpoint('熔岩门');

  // =========================================================================
  // ZONE 2 — Ash Spire
  // =========================================================================
  zones.push({ id: 'spire', name: '灰烬之塔', y: [19, 66] });
  const tcx = 40, tcz = 40, tR = 7, yBase = 18, yTop = 66;
  for (let y = yBase; y <= yTop; y++) {
    for (let dx = -tR; dx <= tR; dx++) {
      for (let dz = -tR; dz <= tR; dz++) {
        if (Math.abs(dx) !== tR && Math.abs(dz) !== tR) continue;
        const door = dx === -tR && Math.abs(dz) <= 1 && y >= yBase + 1 && y <= yBase + 3;
        if (door) continue;
        const corner = Math.abs(dx) === tR && Math.abs(dz) === tR;
        const win = !corner && y > yBase + 4 && y < yTop - 3 && (y % 5 === 2) &&
          ((Math.abs(dx) === tR && Math.abs(dz) % 3 === 0) || (Math.abs(dz) === tR && Math.abs(dx) % 3 === 0));
        const glass = [BLOCK.GLASS_RED, BLOCK.GLASS_YELLOW, BLOCK.GLASS_RED][(y + dx + dz + 30) % 3];
        set(tcx + dx, y, tcz + dz, win ? glass : (y % 7 === 0 ? BLOCK.OBSIDIAN : BLOCK.STONE_BRICKS));
      }
    }
  }
  fill(tcx - 2, tcx + 2, 12, 12, tcz - 2, tcz + 2, BLOCK.LAVA);
  fill(tcx - 2, tcx + 2, 11, 11, tcz - 2, tcz + 2, BLOCK.MAGMA);
  for (const [dx, dz] of [[-tR, -tR], [tR, -tR], [tR, tR], [-tR, tR]]) {
    pillar(tcx + dx, yBase, yTop + 5, tcz + dz, BLOCK.QUARTZ_PILLAR);
    set(tcx + dx, yTop + 6, tcz + dz, BLOCK.LAMP);
    light(tcx + dx, yTop + 6, tcz + dz, 6, 0xffc070, 0.9, 18);
    dSet(tcx + dx + (dx > 0 ? 1 : -1), yTop + 2, tcz + dz, BLOCK.WOOL_RED);
    dSet(tcx + dx + (dx > 0 ? 1 : -1), yTop + 3, tcz + dz, BLOCK.WOOL_YELLOW);
  }
  // Ornamental balconies with railings — clearly not the route.
  for (let by = yBase + 12; by < yTop - 6; by += 14) {
    fill(tcx - tR - 3, tcx - tR - 1, by, by, tcz - 1, tcz + 1, BLOCK.QUARTZ);
    for (let z = tcz - 1; z <= tcz + 1; z++) dSet(tcx - tR - 3, by + 1, z, BLOCK.FENCE);
    dSet(tcx - tR - 2, by + 1, tcz, BLOCK.CRYSTAL);
    fill(tcx + tR + 1, tcx + tR + 3, by + 5, by + 5, tcz - 1, tcz + 1, BLOCK.QUARTZ);
    for (let z = tcz - 1; z <= tcz + 1; z++) dSet(tcx + tR + 3, by + 6, z, BLOCK.FENCE);
    dSet(tcx + tR + 2, by + 6, tcz, BLOCK.CRYSTAL2);
  }
  // Interior wall lamps (in the wall, not the stair volume).
  for (let y = yBase + 6; y < yTop - 4; y += 8) {
    dSet(tcx - tR, y, tcz, BLOCK.LAMP);
    dSet(tcx + tR, y, tcz, BLOCK.LAMP);
    dSet(tcx, y, tcz - tR, BLOCK.LAMP);
    dSet(tcx, y, tcz + tR, BLOCK.LAMP);
    light(tcx, y, tcz, 2, 0xffaa66, 0.45, 12);
  }

  fill(px + 1, tcx - tR + 2, py, py, pz - 1, pz + 1, BLOCK.CARVED);
  for (let x = px + 1; x <= tcx - tR + 2; x++) {
    reserve(x, py, pz); reserve(x, py, pz - 1); reserve(x, py, pz + 1);
    mark(x, py, pz);
  }
  fill(tcx - tR, tcx - tR, 19, 21, tcz - 1, tcz + 1, BLOCK.AIR);

  const xMin = tcx - tR + 2, xMax = tcx + tR - 2;
  const zMin = tcz - tR + 2, zMax = tcz + tR - 2;
  fill(tcx - tR + 1, tcx - tR + 2, 19, 19, tcz - 1, tcz + 1, BLOCK.CARVED);
  for (let z = tcz; z >= zMin; z--) {
    set(xMin, 19, z, BLOCK.CARVED);
    set(xMin + 1, 19, z, BLOCK.CARVED);
    reserve(xMin, 19, z); reserve(xMin + 1, 19, z);
  }
  mark(xMin, 19, zMin);

  let sx = xMin, sz = zMin, sy = 19, dir = 0;
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  let steps = 0;
  const spiralTop = yTop - 3;
  while (sy < spiralTop && steps < 500) {
    const [dx, dz] = dirs[dir];
    const [ix, iz] = inward[dir];
    set(sx, sy, sz, steps % 3 === 0 ? BLOCK.GLOWSTONE : BLOCK.STONE_BRICKS);
    set(sx + ix, sy, sz + iz, BLOCK.CARVED);
    reserve(sx, sy, sz);
    reserve(sx + ix, sy, sz + iz);
    if (steps % 6 === 0) {
      const lx = sx - ix * 1, lz = sz - iz * 1;
      dSet(lx, sy + 1, lz, BLOCK.LAMP);
    }
    if (steps % 8 === 0) anchors.push({ x: sx, y: sy, z: sz });
    if (steps % 2 === 1) sy += 1;
    const nx = sx + dx, nz = sz + dz;
    const hit = (dir === 0 && nx > xMax) || (dir === 1 && nz > zMax) ||
      (dir === 2 && nx < xMin) || (dir === 3 && nz < zMin);
    if (hit) dir = (dir + 1) % 4;
    else { sx = nx; sz = nz; }
    steps++;
  }
  px = sx; py = sy; pz = sz;
  face(0, -1);
  fill(px - 1, px + 1, py + 1, yTop + 2, pz - 1, pz + 1, BLOCK.AIR);
  vineUp(Math.max(2, yTop - py));
  stitch(tcx, yTop, tcz - tR - 2, BLOCK.QUARTZ);
  padAt(tcx, yTop, tcz - tR - 2, 5, 4, BLOCK.QUARTZ);
  face(0, -1);
  checkpoint('灰烬之塔');
  for (let x = tcx - tR; x <= tcx + tR; x++) {
    dSet(x, yTop + 1, tcz + tR, BLOCK.FENCE);
  }
  for (let z = tcz - tR; z <= tcz + tR; z++) {
    dSet(tcx - tR, yTop + 1, z, BLOCK.FENCE);
    dSet(tcx + tR, yTop + 1, z, BLOCK.FENCE);
  }

  // =========================================================================
  // ZONE 3 — Crystal Archipelago
  // =========================================================================
  zones.push({ id: 'islands', name: '水晶群岛', y: [64, 72] });
  const islands = [
    { x: 40, y: 66, z: 26, id: BLOCK.CRYSTAL, light: 0x66ffff },
    { x: 40, y: 66, z: 18, id: BLOCK.PRISMARINE, light: 0xa0fff0 },
    { x: 48, y: 67, z: 14, id: BLOCK.CRYSTAL2, light: 0xff66ee },
    { x: 56, y: 68, z: 12, id: BLOCK.QUARTZ, light: 0xccffff },
  ];
  for (const isl of islands) {
    fill(isl.x - 2, isl.x + 2, isl.y, isl.y, isl.z - 2, isl.z + 2, isl.id);
    mark(isl.x, isl.y, isl.z);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) reserve(isl.x + dx, isl.y, isl.z + dz);
    for (const [cx, cz] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
      const id = isl.id === BLOCK.CRYSTAL2 ? BLOCK.CRYSTAL : BLOCK.CRYSTAL2;
      dSet(isl.x + cx, isl.y + 1, isl.z + cz, id);
      dSet(isl.x + cx, isl.y + 2, isl.z + cz, id);
      dSet(isl.x + cx, isl.y - 1, isl.z + cz, id);
      dSet(isl.x + cx, isl.y - 2, isl.z + cz, id);
    }
    pillar(isl.x - 2, isl.y + 1, isl.y + 4, isl.z - 2, BLOCK.QUARTZ_PILLAR);
    dSet(isl.x - 2, isl.y + 5, isl.z - 2, BLOCK.LAMP);
    light(isl.x, isl.y + 4, isl.z, 7, isl.light, 0.95, 18);
    for (let dx = -2; dx <= 2; dx++) {
      dSet(isl.x + dx, isl.y + 1, isl.z - 2, BLOCK.FENCE);
      dSet(isl.x + dx, isl.y + 1, isl.z + 2, BLOCK.FENCE);
    }
    fill(isl.x - 1, isl.x + 1, isl.y + 1, isl.y + 1, isl.z - 2, isl.z - 2, BLOCK.AIR);
    fill(isl.x - 1, isl.x + 1, isl.y + 1, isl.y + 1, isl.z + 2, isl.z + 2, BLOCK.AIR);
  }
  px = tcx; py = yTop; pz = tcz - tR - 1; face(0, -1);
  padAt(px, py, pz, 3, 2, BLOCK.QUARTZ);
  stitch(islands[0].x, islands[0].y, islands[0].z, BLOCK.QUARTZ);
  stitch(islands[1].x, islands[1].y, islands[1].z, BLOCK.ICE);
  stitch(islands[2].x, islands[2].y, islands[2].z, BLOCK.QUARTZ);
  stitch(islands[3].x, islands[3].y, islands[3].z, BLOCK.PRISMARINE);
  face(1, 0);
  checkpoint('水晶群岛');

  // =========================================================================
  // ZONE 4 — Hollow well + cavern maze
  // =========================================================================
  zones.push({ id: 'hollow', name: '深渊迷宫', y: [16, 68] });
  const wellX = 56, wellZ = 12, wR = 6;
  for (let y = 16; y <= 68; y++) {
    for (let dx = -wR; dx <= wR; dx++) {
      for (let dz = -wR; dz <= wR; dz++) {
        if (Math.abs(dx) !== wR && Math.abs(dz) !== wR) continue;
        const southDoor = dz === wR && Math.abs(dx) <= 2 && y >= 16 && y <= 20;
        const topDoor = dz === -wR && Math.abs(dx) <= 1 && y >= 67 && y <= 70;
        if (southDoor || topDoor) continue;
        const corner = Math.abs(dx) === wR && Math.abs(dz) === wR;
        const win = !corner && y % 6 === 3;
        set(wellX + dx, y, wellZ + dz, win ? BLOCK.GLASS_BLUE : BLOCK.CARVED);
      }
    }
  }
  for (const [dx, dz] of [[-wR, -wR], [wR, -wR], [wR, wR], [-wR, wR]]) {
    pillar(wellX + dx, 16, 70, wellZ + dz, BLOCK.QUARTZ_PILLAR);
    dSet(wellX + dx, 71, wellZ + dz, BLOCK.CRYSTAL);
  }
  fill(wellX - 2, wellX + 2, 68, 68, wellZ - wR, wellZ - wR + 1, BLOCK.QUARTZ);
  fill(wellX - 1, wellX + 1, 67, 70, wellZ - wR, wellZ - wR, BLOCK.AIR);

  stitch(wellX, 68, wellZ - wR + 2, BLOCK.MOSSY);

  const wxMin = wellX - wR + 2, wxMax = wellX + wR - 2;
  const wzMin = wellZ - wR + 2, wzMax = wellZ + wR - 2;
  let dsx = wxMin, dsz = wzMin, dsy = 68, ddir = 0;
  steps = 0;
  while (dsy > 16 && steps < 500) {
    const [dx, dz] = dirs[ddir];
    const [ix, iz] = inward[ddir];
    set(dsx, dsy, dsz, steps % 3 === 0 ? BLOCK.GLOWSTONE : BLOCK.MOSSY);
    set(dsx + ix, dsy, dsz + iz, BLOCK.CARVED);
    reserve(dsx, dsy, dsz);
    reserve(dsx + ix, dsy, dsz + iz);
    if (steps % 8 === 0) anchors.push({ x: dsx, y: dsy, z: dsz });
    if (steps % 2 === 1) dsy -= 1;
    const nx = dsx + dx, nz = dsz + dz;
    const hit = (ddir === 0 && nx > wxMax) || (ddir === 1 && nz > wzMax) ||
      (ddir === 2 && nx < wxMin) || (ddir === 3 && nz < wzMin);
    if (hit) ddir = (ddir + 1) % 4;
    else { dsx = nx; dsz = nz; }
    steps++;
  }
  padAt(dsx, 16, dsz, 3, 3, BLOCK.MOSSY);
  fill(wellX - 2, wellX + 2, 16, 16, wellZ + wR - 2, wellZ + wR + 2, BLOCK.COBBLE);
  for (let x = wellX - 2; x <= wellX + 2; x++) {
    for (let z = wellZ + wR - 2; z <= wellZ + wR + 2; z++) reserve(x, 16, z);
    mark(x, 16, wellZ + wR);
  }
  fill(wellX - 2, wellX + 2, 17, 20, wellZ + wR, wellZ + wR, BLOCK.AIR);
  px = wellX; py = 16; pz = wellZ + wR + 1; face(0, 1);

  const mazeY = 16;
  const N = 5, cell = 2;
  const dim = N * (cell + 1) + 1;
  const mazeMinX = 50;
  const mazeMinZ = 24;
  fill(wellX - 2, wellX + 2, mazeY, mazeY, wellZ + wR, mazeMinZ + 1, BLOCK.COBBLE);
  for (let z = wellZ + wR; z <= mazeMinZ + 1; z++) {
    for (let x = wellX - 1; x <= wellX + 1; x++) reserve(x, mazeY, z);
    mark(wellX, mazeY, z);
  }

  // Water cistern WEST of the corridor, with prismarine stairs out.
  fill(44, 49, 11, 11, 18, 23, BLOCK.SAND);
  fill(44, 49, 12, 15, 18, 23, BLOCK.WATER);
  for (let i = 0; i < 5; i++) {
    fill(49 - i, 49, 12 + i, 12 + i, 18, 23, BLOCK.PRISMARINE);
    for (let z = 18; z <= 23; z++) reserve(49 - i, 12 + i, z);
  }
  fill(49, 50, 16, 16, 18, 23, BLOCK.PRISMARINE);
  for (let y = 12; y <= 20; y++) set(44, y, 20, BLOCK.VINE);
  light(46, 18, 20, 3, 0x88ccff, 0.6, 12);
  for (let z = 18; z <= 23; z++) dSet(44, 16, z, BLOCK.FENCE);

  fill(mazeMinX - 2, mazeMinX + dim + 1, mazeY, mazeY, mazeMinZ - 2, mazeMinZ + dim + 1, BLOCK.COBBLE);
  for (let x = mazeMinX - 2; x <= mazeMinX + dim + 1; x++) {
    for (let z = mazeMinZ - 2; z <= mazeMinZ + dim + 1; z++) {
      const edge = x === mazeMinX - 2 || x === mazeMinX + dim + 1 || z === mazeMinZ - 2 || z === mazeMinZ + dim + 1;
      if (!edge) continue;
      for (let y = mazeY + 1; y <= mazeY + 5; y++) {
        const win = y === mazeY + 3 && (x + z) % 4 === 0;
        set(x, y, z, win ? BLOCK.GLASS_GREEN : BLOCK.STONE);
      }
    }
  }
  fill(mazeMinX - 2, mazeMinX + dim + 1, mazeY + 6, mazeY + 6, mazeMinZ - 2, mazeMinZ + dim + 1, BLOCK.STONE);
  for (let x = mazeMinX; x <= mazeMinX + dim; x += 3) {
    for (let z = mazeMinZ; z <= mazeMinZ + dim; z += 3) {
      set(x, mazeY + 6, z, BLOCK.GLOWSTONE);
      light(x, mazeY + 7, z, 2, 0xffe0a0, 0.4, 10);
    }
  }

  const adj = carveMaze(N, rng);
  const open = Array.from({ length: dim }, () => new Array(dim).fill(false));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const rx = 1 + i * (cell + 1);
      const rz = 1 + j * (cell + 1);
      for (let dx = 0; dx < cell; dx++)
        for (let dz = 0; dz < cell; dz++) open[rx + dx][rz + dz] = true;
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (i + 1 < N && adj.has(edgeKey(i, j, i + 1, j))) {
        const x = 1 + i * (cell + 1) + cell;
        const z0 = 1 + j * (cell + 1);
        for (let dz = 0; dz < cell; dz++) open[x][z0 + dz] = true;
      }
      if (j + 1 < N && adj.has(edgeKey(i, j, i, j + 1))) {
        const z = 1 + j * (cell + 1) + cell;
        const x0 = 1 + i * (cell + 1);
        for (let dx = 0; dx < cell; dx++) open[x0 + dx][z] = true;
      }
    }
  }
  const entryI = Math.floor(N / 2);
  const exitI = Math.floor(N / 2);
  const entryX0 = 1 + entryI * (cell + 1);
  const exitX0 = 1 + exitI * (cell + 1);
  for (let dx = 0; dx < cell; dx++) {
    open[entryX0 + dx][0] = true;
    open[exitX0 + dx][dim - 1] = true;
  }
  fill(mazeMinX + entryX0 - 1, mazeMinX + entryX0 + cell, mazeY + 1, mazeY + 3,
    mazeMinZ - 2, mazeMinZ, BLOCK.AIR);
  fill(mazeMinX + exitX0 - 1, mazeMinX + exitX0 + cell, mazeY + 1, mazeY + 3,
    mazeMinZ + dim, mazeMinZ + dim + 1, BLOCK.AIR);

  for (let gx = 0; gx < dim; gx++) {
    for (let gz = 0; gz < dim; gz++) {
      if (open[gx][gz]) continue;
      const id = (gx + gz) % 3 === 0 ? BLOCK.MOSSY : BLOCK.CARVED;
      for (let h = 1; h <= 4; h++) set(mazeMinX + gx, mazeY + h, mazeMinZ + gz, id);
    }
  }
  const mazePath = mazeBfs(open, { gx: entryX0, gz: 0 }, { gx: exitX0, gz: dim - 1 });
  const mazeSolvable = !!mazePath;
  if (mazePath) {
    for (const c of mazePath) {
      const x = mazeMinX + c.gx, z = mazeMinZ + c.gz;
      set(x, mazeY, z, BLOCK.GLOWSTONE);
      reserve(x, mazeY, z);
    }
  }
  for (let gx = 0; gx < dim; gx++) {
    for (let gz = 0; gz < dim; gz++) {
      if (!open[gx][gz]) continue;
      reserve(mazeMinX + gx, mazeY, mazeMinZ + gz);
    }
  }
  // Wall lamps facing corridors — never inside open cells.
  for (let gx = 1; gx < dim - 1; gx++) {
    for (let gz = 1; gz < dim - 1; gz++) {
      if (open[gx][gz]) continue;
      const near = open[gx + 1][gz] || open[gx - 1][gz] || open[gx][gz + 1] || open[gx][gz - 1];
      if (near && (gx + gz) % 5 === 0) set(mazeMinX + gx, mazeY + 3, mazeMinZ + gz, BLOCK.LAMP);
    }
  }

  px = mazeMinX + exitX0 + 1;
  pz = mazeMinZ + dim - 1;
  py = mazeY;
  face(0, 1);
  padAt(px, py, pz, 3, 3, BLOCK.MOSSY);
  checkpoint('深渊迷宫');

  // =========================================================================
  // ZONE 5 — Glass Keep
  // =========================================================================
  zones.push({ id: 'keep', name: '彩窗堡', y: [16, 34] });
  const kx0 = 38, kx1 = 62, kz0 = 50, kz1 = 72, kFloor = 18, kRoof = 32;
  fill(kx0, kx1, kFloor, kFloor, kz0, kz1, BLOCK.STONE_BRICKS);
  for (let x = kx0; x <= kx1; x++) {
    for (let z = kz0; z <= kz1; z++) {
      const edge = x === kx0 || x === kx1 || z === kz0 || z === kz1;
      if (!edge) continue;
      for (let y = kFloor + 1; y <= kFloor + 10; y++) {
        const win = y >= kFloor + 4 && y <= kFloor + 8 && (x + z) % 3 === 0;
        const g = [BLOCK.GLASS_RED, BLOCK.GLASS_BLUE, BLOCK.GLASS_YELLOW, BLOCK.GLASS_GREEN][(x + z + y) & 3];
        set(x, y, z, win ? g : BLOCK.BRICKS);
      }
      if ((x + z) % 4 === 0) dSet(x, kFloor + 11, z, BLOCK.LAMP);
    }
  }
  fill(kx0, kx1, kRoof, kRoof, kz0, kz1, BLOCK.BRICKS);
  fill(46, 54, kRoof, kRoof, 58, 64, BLOCK.GLASS_BLUE);
  for (let x = 42; x <= 58; x += 4) {
    pillar(x, kFloor + 1, kFloor + 10, 56, BLOCK.QUARTZ_PILLAR);
    pillar(x, kFloor + 1, kFloor + 10, 66, BLOCK.QUARTZ_PILLAR);
    dSet(x, kFloor + 11, 56, BLOCK.GOLD);
    dSet(x, kFloor + 11, 66, BLOCK.GOLD);
    dSet(x, kFloor + 8, 57, BLOCK.WOOL_RED);
    dSet(x, kFloor + 9, 57, BLOCK.WOOL_YELLOW);
    dSet(x, kFloor + 8, 65, BLOCK.WOOL_BLUE);
    dSet(x, kFloor + 9, 65, BLOCK.WOOL_WHITE);
  }
  for (let x = 44; x <= 56; x += 4) {
    dSet(x, kFloor + 9, 61, BLOCK.LAMP);
    light(x, kFloor + 9, 61, 4, 0xffe8a0, 0.7, 16);
  }
  for (let x = kx0 + 2; x <= kx1 - 2; x++) {
    dSet(x, kFloor, kz0 + 3, BLOCK.WOOL_RED);
    dSet(x, kFloor, kz1 - 3, BLOCK.WOOL_BLUE);
  }
  for (const [tx, tz] of [[kx0, kz0], [kx0, kz1], [kx1, kz0], [kx1, kz1]]) {
    pillar(tx, kFloor, kFloor + 14, tz, BLOCK.QUARTZ_PILLAR);
    dSet(tx, kFloor + 15, tz, BLOCK.GOLD);
  }
  // Rooftop garden (ornamental, railed).
  fill(40, 44, kRoof, kRoof, 54, 58, BLOCK.GRASS);
  for (let x = 40; x <= 44; x++) {
    for (let z = 54; z <= 58; z++) {
      if ((x + z) % 2 === 0) dSet(x, kRoof + 1, z, BLOCK.FLOWER);
      if (x === 40 || x === 44 || z === 54 || z === 58) dSet(x, kRoof + 1, z, BLOCK.FENCE);
    }
  }
  fill(40, 44, kRoof + 1, kRoof + 1, 55, 57, BLOCK.AIR);

  face(0, 1);
  stitch(54, kFloor, kz0 - 2, BLOCK.BRICKS);
  fill(52, 56, kFloor + 1, kFloor + 4, kz0, kz0, BLOCK.AIR);
  fill(53, 55, kFloor, kFloor, kz0, kz0 + 6, BLOCK.STONE_BRICKS);
  for (let z = kz0; z <= kz0 + 6; z++) { reserve(54, kFloor, z); mark(54, kFloor, z); }
  px = 54; py = kFloor; pz = kz0 + 6;
  face(0, 1);
  stitch(54, kFloor, 62, BLOCK.STONE_BRICKS);
  arch();
  vineUp(8);
  stitch(54, kRoof, 66, BLOCK.QUARTZ);
  face(1, 0);
  stitch(60, kRoof, 66, BLOCK.GOLD);
  checkpoint('彩窗堡');

  // =========================================================================
  // ZONE 6 — Sky Sanctum (stays inside the 80×80 map)
  // =========================================================================
  zones.push({ id: 'sanctum', name: '天空圣殿', y: [48, 108] });
  const skyPads = [
    [62, 40, 64, BLOCK.PRISMARINE],
    [66, 48, 64, BLOCK.QUARTZ],
    [70, 56, 60, BLOCK.PRISMARINE],
    [70, 64, 54, BLOCK.QUARTZ],
    [64, 72, 52, BLOCK.PRISMARINE],
  ];
  for (const [x, y, z, id] of skyPads) {
    if (Math.abs(y - py) >= 5) {
      if (Math.abs(x - px) >= Math.abs(z - pz)) face(x >= px ? 1 : -1, 0);
      else face(0, z >= pz ? 1 : -1);
    }
    stitch(x, y, z, id);
    lantern(x, y, z, 0x66ffff);
  }

  const sY = py;
  const sx0 = Math.max(4, px - 7), sx1 = Math.min(MAP - 2, px + 7);
  const sz0 = Math.max(4, pz - 7), sz1 = Math.min(MAP - 2, pz + 7);
  fill(sx0, sx1, sY, sY, sz0, sz1, BLOCK.PRISMARINE);
  for (let x = sx0; x <= sx1; x++) {
    for (let z = sz0; z <= sz1; z++) {
      reserve(x, sY, z);
      const edge = x === sx0 || x === sx1 || z === sz0 || z === sz1;
      if (!edge) continue;
      for (let y = sY + 1; y <= sY + 7; y++) {
        const win = y >= sY + 2 && y <= sY + 6 && (x + z) % 3 === 1;
        set(x, y, z, win ? BLOCK.GLASS_BLUE : BLOCK.PRISMARINE);
      }
      dSet(x, sY + 1, z, BLOCK.FENCE);
    }
  }
  fill(px - 2, px + 2, sY + 1, sY + 3, sz0, sz0, BLOCK.AIR);
  fill(px - 2, px + 2, sY + 1, sY + 3, sz1, sz1, BLOCK.AIR);
  for (const [tx, tz] of [[sx0, sz0], [sx0, sz1], [sx1, sz0], [sx1, sz1]]) {
    pillar(tx, sY, sY + 12, tz, BLOCK.QUARTZ_PILLAR);
    set(tx, sY + 13, tz, BLOCK.CRYSTAL);
    light(tx, sY + 13, tz, 8, 0x66ffff, 1.0, 20);
    dSet(tx + (tx === sx0 ? 1 : -1), sY + 8, tz, BLOCK.WOOL_WHITE);
    dSet(tx + (tx === sx0 ? 1 : -1), sY + 9, tz, BLOCK.WOOL_BLUE);
  }
  fill(sx0 + 2, sx1 - 2, sY + 8, sY + 8, sz0 + 2, sz1 - 2, BLOCK.QUARTZ);
  fill(px - 3, px + 3, sY + 8, sY + 8, pz - 3, pz + 3, BLOCK.AIR);
  for (let x = sx0 + 3; x <= sx1 - 3; x++) {
    set(x, sY, sz0 + 3, BLOCK.GOLD);
    set(x, sY, sz1 - 3, BLOCK.GOLD);
  }
  // Ornamental pool with stairs (railed lookout).
  fill(sx0 + 2, sx0 + 5, sY - 3, sY - 1, sz0 + 2, sz0 + 5, BLOCK.WATER);
  fill(sx0 + 2, sx0 + 5, sY - 4, sY - 4, sz0 + 2, sz0 + 5, BLOCK.SAND);
  for (let i = 0; i < 4; i++) fill(sx0 + 5 - i, sx0 + 5, sY - 3 + i, sY - 3 + i, sz0 + 2, sz0 + 5, BLOCK.PRISMARINE);
  for (let z = sz0 + 2; z <= sz0 + 5; z++) dSet(sx0 + 2, sY + 1, z, BLOCK.FENCE);

  const bx = px, bz = pz, by = py;
  fill(bx - 3, bx + 3, by, by, bz - 3, bz + 3, BLOCK.DIAMOND);
  for (let x = bx - 3; x <= bx + 3; x++)
    for (let z = bz - 3; z <= bz + 3; z++) reserve(x, by, z);
  for (let y = by + 1; y <= by + 12; y++) {
    set(bx, y, bz, y % 2 === 0 ? BLOCK.GLOWSTONE : BLOCK.DIAMOND);
  }
  set(bx, by + 13, bz, BLOCK.CRYSTAL);
  light(bx, by + 14, bz, 12, 0xffffff, 1.2, 28);
  pillar(bx - 4, by, by + 7, bz - 4, BLOCK.QUARTZ_PILLAR);
  pillar(bx + 4, by, by + 7, bz + 4, BLOCK.QUARTZ_PILLAR);
  pillar(bx - 4, by, by + 7, bz + 4, BLOCK.QUARTZ_PILLAR);
  pillar(bx + 4, by, by + 7, bz - 4, BLOCK.QUARTZ_PILLAR);
  set(bx - 4, by + 8, bz - 4, BLOCK.WOOL_BLUE);
  set(bx + 4, by + 8, bz + 4, BLOCK.WOOL_RED);
  set(bx - 4, by + 8, bz + 4, BLOCK.WOOL_YELLOW);
  set(bx + 4, by + 8, bz - 4, BLOCK.WOOL_WHITE);
  mark(bx + 1, by, bz);
  mark(bx - 1, by, bz);
  mark(bx, by, bz + 1);
  mark(bx, by, bz - 1);

  const finish = {
    region: { minX: bx - 4, maxX: bx + 4, minY: by + 1, maxY: by + 14, minZ: bz - 4, maxZ: bz + 4 },
    pos: { x: bx + 0.5, y: by + 1, z: bz + 0.5 },
  };
  anchors.push({ x: bx + 1, y: by, z: bz });

  // Background shards — off the route.
  const shards = [
    [6, 48, 6], [6, 72, 74], [74, 52, 6], [74, 90, 74],
    [8, 60, 20], [72, 44, 22], [10, 84, 70], [70, 78, 8],
    [20, 36, 8], [64, 30, 70], [12, 96, 50], [68, 100, 18],
  ];
  for (let i = 0; i < shards.length; i++) {
    const [x, y, z] = shards[i];
    if (isReserved(x, y, z)) continue;
    const id = i % 2 === 0 ? BLOCK.CRYSTAL : BLOCK.CRYSTAL2;
    for (let dy = 0; dy < 5; dy++) dSet(x, y + dy, z, id);
    dSet(x + 1, y + 1, z, id);
    dSet(x, y + 2, z + 1, id);
    light(x, y + 5, z, 1, id === BLOCK.CRYSTAL ? 0x66ffff : 0xff66ee, 0.5, 12);
  }

  const enforceHeadroom = () => {
    for (const rk of reserved) {
      const p = rk.split(',');
      const x = +p[0], y = +p[1], z = +p[2];
      const below = get(x, y - 1, z);
      if (!isSolid(below)) continue;
      if (!isSolid(get(x, y, z))) {
        for (let h = 0; h <= 2; h++) {
          const id = get(x, y + h, z);
          if (isSolid(id) && !isClimbable(id)) set(x, y + h, z, BLOCK.AIR);
        }
      }
    }
  };
  enforceHeadroom();

  const getBlock = (x, y, z) => get(x, y, z);

  let pathResult = findWalkablePath(getBlock, spawn, finish, budget);
  let repairs = 0;
  // Intentional gold bridges only between consecutive anchors if the
  // intended route has a single missing link (no spray of stacked pads).
  if (!pathResult.ok && pathResult.reached) {
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i - 1], b = anchors[i];
      const aOk = pathResult.reached.has(Math.floor(a.x) + ',' + Math.floor(a.y + 1) + ',' + Math.floor(a.z));
      const bOk = pathResult.reached.has(Math.floor(b.x) + ',' + Math.floor(b.y + 1) + ',' + Math.floor(b.z));
      if (aOk && !bOk) {
        px = a.x; py = a.y; pz = a.z;
        stitch(b.x, b.y, b.z, BLOCK.GOLD);
        repairs++;
        enforceHeadroom();
        pathResult = findWalkablePath(getBlock, spawn, finish, budget);
        if (pathResult.ok) break;
      }
    }
  }

  if (pathResult.ok) {
    for (const n of pathResult.path) {
      const floor = get(n.x, n.y - 1, n.z);
      if (isSolid(floor) && floor !== BLOCK.ICE && floor !== BLOCK.EMERALD && floor !== BLOCK.DIAMOND) {
        if (floor !== BLOCK.GLOWSTONE && floor !== BLOCK.GOLD && floor !== BLOCK.LAVA) {
          set(n.x, n.y - 1, n.z, BLOCK.GLOWSTONE);
        }
      }
    }
  }

  const cpMissing = pathResult.ok ? checkpointOnPath(pathResult.path, checkpoints) : checkpoints.map((c, i) => ({ i, name: c.name }));
  const allJumpsOk = jumps.every((j) => j.ok);
  const fr = finish.region;
  let finishReached = 0;
  if (pathResult.reached) {
    for (let x = fr.minX; x <= fr.maxX; x++) {
      for (let z = fr.minZ; z <= fr.maxZ; z++) {
        for (let y = fr.minY - 1; y <= fr.maxY; y++) {
          if (pathResult.reached.has(x + ',' + y + ',' + z)) finishReached++;
        }
      }
    }
  }
  const reached = pathResult.reached || new Set();
  const firstUnreachable = anchors.find((a) => {
    const x = Math.floor(a.x), y = Math.floor(a.y), z = Math.floor(a.z);
    return !reached.has(x + ',' + (y + 1) + ',' + z) && !reached.has(x + ',' + y + ',' + z);
  });

  const verify = {
    budget: { gap0: budget.gap0, gap1: budget.gap1, maxRise: budget.maxRise, safety: budget.safety },
    jumpCount: jumps.length,
    jumps,
    allJumpsOk,
    mazeSolvable,
    maze: { N, dim, pathCells: mazePath ? mazePath.length : 0 },
    checkpointCount: checkpoints.length,
    checkpointsOnPath: cpMissing.length === 0,
    missingCheckpoints: cpMissing,
    voxelPathOk: pathResult.ok,
    voxelPathLength: pathResult.length,
    voxelHops: pathResult.hops,
    voxelClimbs: pathResult.climbs,
    voxelSwims: pathResult.swims,
    voxelReason: pathResult.reason,
    reachedCount: pathResult.reachedCount,
    maxYReached: pathResult.maxY,
    firstUnreachable,
    finishReached,
    finishAt: { x: bx, y: by, z: bz },
    repairs,
    sequenceReachable: allJumpsOk && mazeSolvable && pathResult.ok && cpMissing.length === 0,
    mapSize: MAP,
    approxChunks: Math.ceil(MAP / CHUNK_SIZE) * Math.ceil(MAP / CHUNK_SIZE),
    overlayBlocks: overlay.size,
    zones: zones.map((z) => z.name),
    spawn,
    finishY: by,
    segments: segments.map((s) => ({ type: s.type, gap: s.gap, rise: s.rise, h: s.h, name: s.name, x: s.x, y: s.y, z: s.z })),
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

  function fillChunk(chunk, CS, WH) {
    const baseX = chunk.cx * CS, baseZ = chunk.cz * CS;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const wx = baseX + lx, wz = baseZ + lz;
        if (wx < 0 || wx >= MAP || wz < 0 || wz >= MAP) continue;
        chunk.setLocal(lx, 0, lz, BLOCK.BEDROCK);
        const r = hash2(wx, wz);
        if (r < 0.12) chunk.setLocal(lx, 1, lz, BLOCK.LAVA);
        else if (r < 0.45) chunk.setLocal(lx, 1, lz, BLOCK.MAGMA);
        else chunk.setLocal(lx, 1, lz, BLOCK.OBSIDIAN);
        chunk.setLocal(lx, 2, lz, r < 0.2 ? BLOCK.MAGMA : BLOCK.OBSIDIAN);
        if (r > 0.92) chunk.setLocal(lx, 3, lz, BLOCK.OBSIDIAN);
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
