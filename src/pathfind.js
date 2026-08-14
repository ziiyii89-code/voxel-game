// Voxel walkability search for the parkour course.
// Neighbours: walk on solid tops, jump within the physics budget, climb
// vines/ladders, or swim through water to a shore. The void magma floor is
// not in the overlay, so it never counts as a route.
import { BLOCK, isSolid, isClimbable, isWater } from './blocks.js';
import { GRAVITY, JUMP_SPEED, WALK_SPEED, SPRINT_MULT } from './player.js';

export function jumpBudget(safety = 0.52) {
  const v = JUMP_SPEED, g = GRAVITY, speed = WALK_SPEED * SPRINT_MULT;
  const maxGap = (rise) => {
    const D = v * v - 2 * g * rise;
    if (D < 0) return -1;
    const t2 = (v + Math.sqrt(D)) / g;
    return Math.floor(speed * t2 * safety - 0.5);
  };
  return {
    maxGap,
    gap0: Math.max(0, maxGap(0)),
    gap1: Math.max(0, maxGap(1)),
    maxRise: 1,
    maxDrop: 8,
    safety,
    speed,
  };
}

function key(x, y, z) {
  return x + ',' + y + ',' + z;
}

function headroomClear(get, x, y, z) {
  return !isSolid(get(x, y, z)) && !isSolid(get(x, y + 1, z));
}

export function isStandable(get, x, y, z) {
  if (!isSolid(get(x, y - 1, z))) return false;
  return headroomClear(get, x, y, z);
}

function jumpClear(get, x0, y0, z0, x1, y1, z1) {
  const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
  let x = x0 + dx, z = z0 + dz;
  while (x !== x1 || z !== z1) {
    if (isSolid(get(x, y0, z)) || isSolid(get(x, y0 + 1, z))) return false;
    if (y1 > y0 && isSolid(get(x, y1 + 1, z))) return false;
    x += dx;
    z += dz;
  }
  return true;
}

function climbColumn(get, x, z, y0) {
  const top = [];
  for (let y = y0; y <= y0 + 16; y++) {
    const here = get(x, y, z);
    if (isSolid(here)) break;
    if (isClimbable(here) || isClimbable(get(x, y + 1, z))) {
      top.push(y);
      continue;
    }
    break;
  }
  return top;
}

export function findWalkablePath(get, spawn, finish, budget) {
  const sx = Math.floor(spawn.x);
  const sy = Math.floor(spawn.y);
  const sz = Math.floor(spawn.z);
  const startKey = key(sx, sy, sz);
  if (!isStandable(get, sx, sy, sz)) {
    return { ok: false, length: 0, path: [], hops: 0, climbs: 0, swims: 0, reason: 'spawn-not-standable' };
  }

  const inFinish = (x, y, z) => {
    const r = finish.region || finish;
    return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ && y >= r.minY - 1 && y <= r.maxY + 1;
  };

  const q = [[sx, sy, sz]];
  const seen = new Set([startKey]);
  const parent = new Map();
  const how = new Map();
  how.set(startKey, 'start');

  const push = (x, y, z, px, py, pz, mode) => {
    const k = key(x, y, z);
    if (seen.has(k)) return;
    if (!headroomClear(get, x, y, z) && mode !== 'swim') return;
    seen.add(k);
    parent.set(k, key(px, py, pz));
    how.set(k, mode);
    q.push([x, y, z]);
  };

  let found = null;
  let hops = 0, climbs = 0, swims = 0;
  let maxY = sy, reachedCount = 0;

  while (q.length) {
    const [x, y, z] = q.shift();
    reachedCount++;
    if (y > maxY) maxY = y;
    if (inFinish(x, y, z) && isStandable(get, x, y, z)) {
      found = [x, y, z];
      break;
    }

    const here = get(x, y, z);
    const inWater = isWater(here) || isWater(get(x, y - 1, z));

    if (inWater) {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (isSolid(get(nx, ny, nz))) continue;
        if (isWater(get(nx, ny, nz)) || isWater(get(nx, ny - 1, nz))) {
          push(nx, ny, nz, x, y, z, 'swim');
        } else if (isStandable(get, nx, ny, nz)) {
          push(nx, ny, nz, x, y, z, 'swim');
        }
      }
    }

    if (isStandable(get, x, y, z)) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (isStandable(get, nx, y, nz)) push(nx, y, nz, x, y, z, 'walk');
        if (isStandable(get, nx, y + 1, nz) && budget.maxRise >= 1) {
          if (!isSolid(get(nx, y + 2, nz))) push(nx, y + 1, nz, x, y, z, 'step');
        }
        for (let drop = 1; drop <= budget.maxDrop; drop++) {
          if (isStandable(get, nx, y - drop, nz)) {
            push(nx, y - drop, nz, x, y, z, 'drop');
          }
        }
      }

      const gap0 = budget.gap0;
      const gap1 = budget.gap1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let dist = 2; dist <= gap0 + 1; dist++) {
          const nx = x + dx * dist, nz = z + dz * dist;
          const gap = dist - 1;
          if (isStandable(get, nx, y, nz) && gap <= gap0 && jumpClear(get, x, y, z, nx, y, nz)) {
            push(nx, y, nz, x, y, z, 'hop');
          }
          if (gap <= gap1 && isStandable(get, nx, y + 1, nz) && jumpClear(get, x, y, z, nx, y + 1, nz)) {
            push(nx, y + 1, nz, x, y, z, 'hop');
          }
          for (let drop = 1; drop <= budget.maxDrop; drop++) {
            if (gap <= gap0 && isStandable(get, nx, y - drop, nz) && jumpClear(get, x, y, z, nx, y - drop, nz)) {
              push(nx, y - drop, nz, x, y, z, 'hop');
            }
          }
        }
      }

      const cols = [[x, z], [x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]];
      for (const [cx, cz] of cols) {
        const ys = climbColumn(get, cx, cz, y);
        for (const cy of ys) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              const nx = cx + dx, nz = cz + dz;
              if (isStandable(get, nx, cy, nz)) push(nx, cy, nz, x, y, z, 'climb');
              if (isStandable(get, nx, cy + 1, nz)) push(nx, cy + 1, nz, x, y, z, 'climb');
              if (isStandable(get, nx, cy + 2, nz)) push(nx, cy + 2, nz, x, y, z, 'climb');
            }
          }
        }
      }
    }

    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (isWater(get(x + dx, y, z + dz)) || isWater(get(x + dx, y - 1, z + dz))) {
        const nx = x + dx, nz = z + dz;
        if (!isSolid(get(nx, y, nz))) push(nx, y, nz, x, y, z, 'swim');
      }
    }
  }

  if (!found) {
    return { ok: false, length: 0, path: [], hops: 0, climbs: 0, swims: 0, reached: seen, reason: 'no-path', reachedCount, maxY };
  }

  const path = [];
  let k = key(found[0], found[1], found[2]);
  const start = startKey;
  while (k && k !== start) {
    const p = k.split(',');
    path.push({ x: +p[0], y: +p[1], z: +p[2], how: how.get(k) });
    const mode = how.get(k);
    if (mode === 'hop') hops++;
    if (mode === 'climb') climbs++;
    if (mode === 'swim') swims++;
    k = parent.get(k);
  }
  path.push({ x: sx, y: sy, z: sz, how: 'start' });
  path.reverse();

  return {
    ok: true,
    length: path.length,
    path,
    hops,
    climbs,
    swims,
    reached: seen,
    reason: 'ok',
    reachedCount,
    maxY,
  };
}

export function findPathTo(get, start, end, budget, radius = 2) {
  const ex = Math.floor(end.x), ey = Math.floor(end.y), ez = Math.floor(end.z);
  return findWalkablePath(get, start, {
    region: {
      minX: ex - radius, maxX: ex + radius,
      minY: ey - 2, maxY: ey + 5,
      minZ: ez - radius, maxZ: ez + radius,
    },
  }, budget);
}

export function checkpointOnPath(path, checkpoints, radius = 3) {
  const missing = [];
  for (let i = 0; i < checkpoints.length; i++) {
    const c = checkpoints[i];
    const cx = Math.floor(c.x), cy = Math.floor(c.y), cz = Math.floor(c.z);
    const hit = path.some((p) => Math.abs(p.x - cx) <= radius && Math.abs(p.z - cz) <= radius && Math.abs(p.y - cy) <= 4);
    if (!hit) missing.push({ i, name: c.name });
  }
  return missing;
}

export { BLOCK };
