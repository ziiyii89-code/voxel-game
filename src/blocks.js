// Block type definitions and a procedurally generated texture atlas.
// Each block references tile indices for its top / bottom / side faces.
import * as THREE from 'three';

export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  LOG: 4,
  LEAVES: 5,
  SAND: 6,
  WATER: 7,
  GLASS: 8,
  PLANKS: 9,
  BEDROCK: 10,
  LAVA: 11,
  ICE: 12,
  GLOWSTONE: 13,
  LADDER: 14,
  EMERALD: 15,
  DIAMOND: 16,
  COBBLE: 17,
  MOSSY: 18,
  STONE_BRICKS: 19,
  GRAVEL: 20,
  SNOW: 21,
  PATH: 22,
  BIRCH_LOG: 23,
  BIRCH_LEAVES: 24,
  HEDGE: 25,
  FLOWER: 26,
  TALL_GRASS: 27,
  LAMP: 28,
  FENCE: 29,
  BRICKS: 30,
  OBSIDIAN: 31,
  QUARTZ: 32,
  GOLD: 33,
  CRYSTAL: 34,
  CRYSTAL2: 35,
  CARVED: 36,
  GLASS_RED: 37,
  GLASS_BLUE: 38,
  GLASS_YELLOW: 39,
  GLASS_GREEN: 40,
  VINE: 41,
  MAGMA: 42,
  QUARTZ_PILLAR: 43,
  PRISMARINE: 44,
  WOOL_RED: 45,
  WOOL_BLUE: 46,
  WOOL_YELLOW: 47,
  WOOL_WHITE: 48,
};

const TILE = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  LOG_TOP: 4,
  LOG_SIDE: 5,
  LEAVES: 6,
  SAND: 7,
  WATER: 8,
  GLASS: 9,
  PLANKS: 10,
  BEDROCK: 11,
  LAVA: 12,
  ICE: 13,
  GLOWSTONE: 14,
  LADDER: 15,
  EMERALD: 16,
  DIAMOND: 17,
  COBBLE: 18,
  MOSSY: 19,
  STONE_BRICKS: 20,
  GRAVEL: 21,
  SNOW: 22,
  PATH: 23,
  BIRCH_LOG_TOP: 24,
  BIRCH_LOG_SIDE: 25,
  BIRCH_LEAVES: 26,
  HEDGE: 27,
  FLOWER: 28,
  TALL_GRASS: 29,
  LAMP: 30,
  FENCE: 31,
  BRICKS: 32,
  OBSIDIAN: 33,
  QUARTZ: 34,
  GOLD: 35,
  CRYSTAL: 36,
  CRYSTAL2: 37,
  CARVED: 38,
  GLASS_RED: 39,
  GLASS_BLUE: 40,
  GLASS_YELLOW: 41,
  GLASS_GREEN: 42,
  VINE: 43,
  MAGMA: 44,
  QUARTZ_PILLAR_TOP: 45,
  QUARTZ_PILLAR_SIDE: 46,
  PRISMARINE: 47,
  WOOL_RED: 48,
  WOOL_BLUE: 49,
  WOOL_YELLOW: 50,
  WOOL_WHITE: 51,
};

export const TILE_COUNT = 52;
export const TILE_SIZE = 32;

export const BLOCKS = {
  [BLOCK.GRASS]: { name: 'grass', solid: true, opaque: true, faces: { top: TILE.GRASS_TOP, bottom: TILE.DIRT, side: TILE.GRASS_SIDE } },
  [BLOCK.DIRT]: { name: 'dirt', solid: true, opaque: true, faces: { all: TILE.DIRT } },
  [BLOCK.STONE]: { name: 'stone', solid: true, opaque: true, faces: { all: TILE.STONE } },
  [BLOCK.LOG]: { name: 'log', solid: true, opaque: true, faces: { top: TILE.LOG_TOP, bottom: TILE.LOG_TOP, side: TILE.LOG_SIDE } },
  [BLOCK.LEAVES]: { name: 'leaves', solid: true, opaque: false, transparent: true, faces: { all: TILE.LEAVES } },
  [BLOCK.SAND]: { name: 'sand', solid: true, opaque: true, faces: { all: TILE.SAND } },
  [BLOCK.WATER]: { name: 'water', solid: false, opaque: false, liquid: true, faces: { all: TILE.WATER } },
  [BLOCK.GLASS]: { name: 'glass', solid: true, opaque: false, transparent: true, faces: { all: TILE.GLASS } },
  [BLOCK.PLANKS]: { name: 'planks', solid: true, opaque: true, faces: { all: TILE.PLANKS } },
  [BLOCK.BEDROCK]: { name: 'bedrock', solid: true, opaque: true, faces: { all: TILE.BEDROCK } },
  [BLOCK.LAVA]: { name: 'lava', solid: false, opaque: true, faces: { all: TILE.LAVA } },
  [BLOCK.ICE]: { name: 'ice', solid: true, opaque: true, faces: { all: TILE.ICE } },
  [BLOCK.GLOWSTONE]: { name: 'glowstone', solid: true, opaque: true, faces: { all: TILE.GLOWSTONE } },
  [BLOCK.LADDER]: { name: 'ladder', solid: false, opaque: false, transparent: true, faces: { all: TILE.LADDER } },
  [BLOCK.EMERALD]: { name: 'emerald', solid: true, opaque: true, faces: { all: TILE.EMERALD } },
  [BLOCK.DIAMOND]: { name: 'diamond', solid: true, opaque: true, faces: { all: TILE.DIAMOND } },
  [BLOCK.COBBLE]: { name: 'cobblestone', solid: true, opaque: true, faces: { all: TILE.COBBLE } },
  [BLOCK.MOSSY]: { name: 'mossy cobblestone', solid: true, opaque: true, faces: { all: TILE.MOSSY } },
  [BLOCK.STONE_BRICKS]: { name: 'stone bricks', solid: true, opaque: true, faces: { all: TILE.STONE_BRICKS } },
  [BLOCK.GRAVEL]: { name: 'gravel', solid: true, opaque: true, faces: { all: TILE.GRAVEL } },
  [BLOCK.SNOW]: { name: 'snow', solid: true, opaque: true, faces: { all: TILE.SNOW } },
  [BLOCK.PATH]: { name: 'path', solid: true, opaque: true, faces: { all: TILE.PATH } },
  [BLOCK.BIRCH_LOG]: { name: 'birch log', solid: true, opaque: true, faces: { top: TILE.BIRCH_LOG_TOP, bottom: TILE.BIRCH_LOG_TOP, side: TILE.BIRCH_LOG_SIDE } },
  [BLOCK.BIRCH_LEAVES]: { name: 'birch leaves', solid: true, opaque: false, transparent: true, faces: { all: TILE.BIRCH_LEAVES } },
  [BLOCK.HEDGE]: { name: 'hedge', solid: true, opaque: true, faces: { all: TILE.HEDGE } },
  [BLOCK.FLOWER]: { name: 'flower', solid: false, opaque: false, transparent: true, faces: { all: TILE.FLOWER } },
  [BLOCK.TALL_GRASS]: { name: 'tall grass', solid: false, opaque: false, transparent: true, faces: { all: TILE.TALL_GRASS } },
  [BLOCK.LAMP]: { name: 'lamp', solid: true, opaque: true, faces: { all: TILE.LAMP } },
  [BLOCK.FENCE]: { name: 'fence', solid: true, opaque: false, transparent: true, faces: { all: TILE.FENCE } },
  [BLOCK.BRICKS]: { name: 'bricks', solid: true, opaque: true, faces: { all: TILE.BRICKS } },
  [BLOCK.OBSIDIAN]: { name: 'obsidian', solid: true, opaque: true, faces: { all: TILE.OBSIDIAN } },
  [BLOCK.QUARTZ]: { name: 'quartz', solid: true, opaque: true, faces: { all: TILE.QUARTZ } },
  [BLOCK.GOLD]: { name: 'gold', solid: true, opaque: true, faces: { all: TILE.GOLD } },
  [BLOCK.CRYSTAL]: { name: 'crystal', solid: true, opaque: true, faces: { all: TILE.CRYSTAL } },
  [BLOCK.CRYSTAL2]: { name: 'crystal2', solid: true, opaque: true, faces: { all: TILE.CRYSTAL2 } },
  [BLOCK.CARVED]: { name: 'carved stone', solid: true, opaque: true, faces: { all: TILE.CARVED } },
  [BLOCK.GLASS_RED]: { name: 'red glass', solid: true, opaque: false, transparent: true, faces: { all: TILE.GLASS_RED } },
  [BLOCK.GLASS_BLUE]: { name: 'blue glass', solid: true, opaque: false, transparent: true, faces: { all: TILE.GLASS_BLUE } },
  [BLOCK.GLASS_YELLOW]: { name: 'yellow glass', solid: true, opaque: false, transparent: true, faces: { all: TILE.GLASS_YELLOW } },
  [BLOCK.GLASS_GREEN]: { name: 'green glass', solid: true, opaque: false, transparent: true, faces: { all: TILE.GLASS_GREEN } },
  [BLOCK.VINE]: { name: 'vine', solid: false, opaque: false, transparent: true, faces: { all: TILE.VINE } },
  [BLOCK.MAGMA]: { name: 'magma', solid: true, opaque: true, faces: { all: TILE.MAGMA } },
  [BLOCK.QUARTZ_PILLAR]: { name: 'quartz pillar', solid: true, opaque: true, faces: { top: TILE.QUARTZ_PILLAR_TOP, bottom: TILE.QUARTZ_PILLAR_TOP, side: TILE.QUARTZ_PILLAR_SIDE } },
  [BLOCK.PRISMARINE]: { name: 'prismarine', solid: true, opaque: true, faces: { all: TILE.PRISMARINE } },
  [BLOCK.WOOL_RED]: { name: 'red wool', solid: true, opaque: true, faces: { all: TILE.WOOL_RED } },
  [BLOCK.WOOL_BLUE]: { name: 'blue wool', solid: true, opaque: true, faces: { all: TILE.WOOL_BLUE } },
  [BLOCK.WOOL_YELLOW]: { name: 'yellow wool', solid: true, opaque: true, faces: { all: TILE.WOOL_YELLOW } },
  [BLOCK.WOOL_WHITE]: { name: 'white wool', solid: true, opaque: true, faces: { all: TILE.WOOL_WHITE } },
};

export function isAir(id) {
  return id === BLOCK.AIR;
}

export function isSolid(id) {
  const b = BLOCKS[id];
  return !!(b && b.solid);
}

export function isOpaque(id) {
  const b = BLOCKS[id];
  return !!(b && b.opaque);
}

export function isLiquid(id) {
  const b = BLOCKS[id];
  return !!(b && b.liquid);
}

export function isClimbable(id) {
  return id === BLOCK.LADDER || id === BLOCK.VINE;
}

// Horizontal unit vector from a climbable cell toward a supporting wall.
// Used to draw a thin plane on that face instead of a full cube.
export function climbWallDir(world, x, y, z) {
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dx, dz] of dirs) {
    const n = world.getBlock(x + dx, y, z + dz);
    if (isSolid(n) && isOpaque(n)) return { dx, dz };
  }
  for (const [dx, dz] of dirs) {
    if (isSolid(world.getBlock(x + dx, y, z + dz))) return { dx, dz };
  }
  return { dx: 0, dz: -1 };
}

export function isIce(id) {
  return id === BLOCK.ICE;
}

export function isLava(id) {
  return id === BLOCK.LAVA;
}

export function isWater(id) {
  return id === BLOCK.WATER;
}

export function tileFor(id, face) {
  const b = BLOCKS[id];
  if (!b) return 0;
  if (b.faces.all !== undefined) return b.faces.all;
  if (face === 'top') return b.faces.top;
  if (face === 'bottom') return b.faces.bottom;
  return b.faces.side;
}

export function tileUV(tileIndex) {
  const inset = 0.5 / (TILE_COUNT * TILE_SIZE);
  const u0 = tileIndex / TILE_COUNT + inset;
  const u1 = (tileIndex + 1) / TILE_COUNT - inset;
  return { u0, u1, v0: inset, v1: 1 - inset };
}

// --- Procedural tile drawing (32×32, voxel-crisp, richer than 16×16 noise) --

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}

function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

function hash3(x, y, s) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 144796021);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(px, py, scale, seed) {
  const x = px / scale, y = py / scale;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const n00 = hash3(x0, y0, seed), n10 = hash3(x0 + 1, y0, seed);
  const n01 = hash3(x0, y0 + 1, seed), n11 = hash3(x0 + 1, y0 + 1, seed);
  return n00 + (n10 - n00) * sx + (n01 - n00 + (n11 - n10 - n01 + n00) * sx) * sy;
}

function fbm(px, py, seed) {
  return valueNoise(px, py, 10, seed) * 0.52
    + valueNoise(px, py, 5, seed + 19) * 0.32
    + valueNoise(px, py, 2.4, seed + 41) * 0.16;
}

function rim(px, py) {
  const T = TILE_SIZE - 1;
  const up = 1 - py / T;
  const left = 1 - px / T;
  return up * 0.16 + left * 0.08 - (py / T) * 0.07 - (px / T) * 0.04;
}

function pxFill(ctx, x0, px, py, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x0 + px, py, 1, 1);
}

function paint(ctx, x0, fn) {
  for (let py = 0; py < TILE_SIZE; py++) {
    for (let px = 0; px < TILE_SIZE; px++) {
      pxFill(ctx, x0, px, py, fn(px, py));
    }
  }
}

function stoneFill(ctx, x0, cDark, cMid, cLight, seed) {
  paint(ctx, x0, (px, py) => {
    const n = fbm(px, py, seed);
    const t = Math.min(1, Math.max(0, n * 0.62 + 0.22 + rim(px, py)));
    return t < 0.5 ? mix(cDark, cMid, t * 2) : mix(cMid, cLight, (t - 0.5) * 2);
  });
}

function sparseFlecks(ctx, x0, colors, count, seed, size = 1) {
  const rnd = rng(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const px = Math.floor(rnd() * (TILE_SIZE - size));
    const py = Math.floor(rnd() * (TILE_SIZE - size));
    ctx.fillRect(x0 + px, py, size, size);
  }
}

function brickPattern(ctx, x0, brickDark, brickMid, brickLight, grout, seed, rowH, brickW) {
  const mortar = 2;
  paint(ctx, x0, (px, py) => {
    const row = Math.floor(py / rowH);
    const off = (row % 2) * Math.floor(brickW / 2);
    const lx = (px + off) % brickW;
    const ly = py % rowH;
    if (ly < mortar || lx < mortar) return grout;
    const n = fbm(px + row * 3, py, seed);
    const edge = (lx === mortar || ly === mortar || lx === brickW - 1 || ly === rowH - 1) ? -0.08 : 0;
    const t = Math.min(1, Math.max(0, n * 0.5 + 0.28 + rim(px, py) + edge));
    return t < 0.5 ? mix(brickDark, brickMid, t * 2) : mix(brickMid, brickLight, (t - 0.5) * 2);
  });
}

function stainedGlass(ctx, x0, rgb, seed) {
  ctx.clearRect(x0, 0, TILE_SIZE, TILE_SIZE);
  const came = 'rgba(18,14,22,0.92)';
  const T = TILE_SIZE;
  paint(ctx, x0, (px, py) => {
    const paneX = px < T / 2 ? px : T - 1 - px;
    const paneY = py < T / 2 ? py : T - 1 - py;
    const n = valueNoise(px, py, 6, seed);
    const glow = 0.22 + n * 0.18 + rim(px, py) * 0.8;
    const a = 0.42 + glow * 0.35;
    const hi = paneX < 4 && paneY < 4 ? 40 : 0;
    return `rgba(${Math.min(255, rgb[0] + hi)},${Math.min(255, rgb[1] + hi)},${Math.min(255, rgb[2] + hi)},${a})`;
  });
  ctx.strokeStyle = came;
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 + 1, 1, T - 2, T - 2);
  ctx.beginPath();
  ctx.moveTo(x0 + T / 2, 1); ctx.lineTo(x0 + T / 2, T - 1);
  ctx.moveTo(x0 + 1, T / 2); ctx.lineTo(x0 + T - 1, T / 2);
  ctx.moveTo(x0 + 1, 1); ctx.lineTo(x0 + T - 1, T - 1);
  ctx.moveTo(x0 + T - 1, 1); ctx.lineTo(x0 + 1, T - 1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x0 + 3, 3, 5, 2);
  ctx.fillRect(x0 + 3, 3, 2, 5);
}

function gemTile(ctx, x0, cDark, cMid, cLight, seed) {
  stoneFill(ctx, x0, cDark, cMid, cLight, seed);
  const T = TILE_SIZE;
  const cx = x0 + T / 2, cy = T / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, 4); ctx.lineTo(x0 + T - 5, cy); ctx.lineTo(cx, T - 4); ctx.lineTo(x0 + 5, cy); ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(cx, 8); ctx.lineTo(x0 + T - 9, cy); ctx.lineTo(cx, T - 8); ctx.lineTo(x0 + 9, cy); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x0 + 9, 7, 4, 3);
}

function woolTile(ctx, x0, cDark, cMid, cLight, seed) {
  paint(ctx, x0, (px, py) => {
    const n = fbm(px, py, seed);
    const fiber = valueNoise(px * 1.8, py * 0.7, 3, seed + 7);
    const t = Math.min(1, Math.max(0, n * 0.45 + fiber * 0.2 + 0.28 + rim(px, py) * 0.5));
    return t < 0.5 ? mix(cDark, cMid, t * 2) : mix(cMid, cLight, (t - 0.5) * 2);
  });
}

function crystalFacet(ctx, x0, cDark, cMid, cLight, seed) {
  ctx.clearRect(x0, 0, TILE_SIZE, TILE_SIZE);
  const T = TILE_SIZE;
  paint(ctx, x0, (px, py) => {
    const cx = (px + 0.5) / T - 0.5, cy = (py + 0.5) / T - 0.5;
    const d = Math.abs(cx) + Math.abs(cy);
    if (d > 0.48) return 'rgba(0,0,0,0)';
    const n = fbm(px, py, seed);
    const facet = cx + cy < 0 ? 0.18 : -0.08;
    const t = Math.min(1, Math.max(0, 0.35 + n * 0.25 + facet + rim(px, py)));
    const c = t < 0.5 ? mix(cDark, cMid, t * 2) : mix(cMid, cLight, (t - 0.5) * 2);
    return c;
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0 + T / 2, 2);
  ctx.lineTo(x0 + T - 3, T / 2);
  ctx.lineTo(x0 + T / 2, T - 2);
  ctx.lineTo(x0 + 3, T / 2);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x0 + 10, 6, 4, 3);
}

const DRAWERS = {
  [TILE.GRASS_TOP]: (ctx, x) => {
    stoneFill(ctx, x, '#2f6b22', '#4a8f33', '#6fbe4a', 11);
    sparseFlecks(ctx, x, ['#c8e070', '#3d7a2c'], 18, 12, 1);
  },
  [TILE.GRASS_SIDE]: (ctx, x) => {
    stoneFill(ctx, x, '#6f5230', '#8a6a3f', '#a07a4c', 21);
    const rnd = rng(22);
    for (let px = 0; px < TILE_SIZE; px++) {
      const h = 7 + Math.floor(valueNoise(px, 0, 4, 23) * 5);
      for (let py = 0; py < h; py++) {
        const t = 0.35 + rim(px, py) + valueNoise(px, py, 5, 24) * 0.3;
        pxFill(ctx, x, px, py, mix('#3f7d2c', '#5fae42', t));
      }
    }
    void rnd;
  },
  [TILE.DIRT]: (ctx, x) => stoneFill(ctx, x, '#6f5230', '#8a6a3f', '#a07a4c', 31),
  [TILE.STONE]: (ctx, x) => {
    stoneFill(ctx, x, '#6a6a6e', '#8a8a8e', '#a8a8ac', 41);
    sparseFlecks(ctx, x, ['#5c5c60', '#b0b0b4'], 10, 42, 1);
  },
  [TILE.LOG_TOP]: (ctx, x) => {
    stoneFill(ctx, x, '#6f5230', '#9a7b4a', '#c4a06a', 51);
    ctx.strokeStyle = '#5a3e24';
    ctx.lineWidth = 1.2;
    for (let r = 4; r <= 12; r += 3) {
      ctx.beginPath();
      ctx.arc(x + 16, 16, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3018';
    ctx.fillRect(x + 15, 15, 2, 2);
  },
  [TILE.LOG_SIDE]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const band = px % 6 === 0 || px === 0 || px === 31;
      const n = valueNoise(px, py, 8, 52);
      const t = 0.4 + n * 0.3 + rim(px, py);
      const base = mix('#6f5230', '#b08954', t);
      return band ? mix(base, '#4a3018', 0.55) : base;
    });
  },
  [TILE.LEAVES]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 61);
      if (n < 0.22) return 'rgba(0,0,0,0)';
      const t = 0.3 + n * 0.4 + rim(px, py);
      return mix('#296022', '#3f8a33', t);
    });
  },
  [TILE.SAND]: (ctx, x) => {
    stoneFill(ctx, x, '#c4b07a', '#e2d2a0', '#f4e8c4', 71);
    sparseFlecks(ctx, x, ['#d0bc88', '#eee0b8'], 12, 72, 1);
  },
  [TILE.WATER]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px + py * 0.3, py, 81);
      const wave = valueNoise(px + py * 0.4, py, 6, 82);
      const t = 0.35 + n * 0.25 + wave * 0.2 + rim(px, py);
      return mix('#245a8c', '#5aa8d4', t);
    });
    ctx.fillStyle = 'rgba(200,230,255,0.28)';
    ctx.fillRect(x + 4, 6, 10, 2);
    ctx.fillRect(x + 14, 18, 12, 2);
  },
  [TILE.GLASS]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = 'rgba(200,225,245,0.22)';
    ctx.fillRect(x + 2, 2, 28, 28);
    ctx.strokeStyle = 'rgba(220,240,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1.5, 1.5, 29, 29);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(x + 4, 4, 8, 3);
    ctx.fillRect(x + 4, 4, 3, 8);
  },
  [TILE.PLANKS]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const board = Math.floor(py / 8);
      const n = valueNoise(px, py, 7, 91 + board);
      const seam = px % 16 === 0 || py % 8 === 0;
      const t = 0.35 + n * 0.3 + rim(px, py);
      const base = board % 2 === 0 ? mix('#8a6236', '#c49a5c', t) : mix('#7a562e', '#b48a50', t);
      return seam ? '#5a3e24' : base;
    });
  },
  [TILE.BEDROCK]: (ctx, x) => {
    stoneFill(ctx, x, '#1a1a1a', '#2e2e2e', '#4a4a4a', 101);
    sparseFlecks(ctx, x, ['#111', '#5a5a5a'], 14, 102, 2);
  },
  [TILE.LAVA]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 111);
      const hot = valueNoise(px, py, 4, 112);
      const t = 0.25 + n * 0.35 + hot * 0.3;
      return mix('#8a1408', '#ffd66a', t);
    });
    sparseFlecks(ctx, x, ['#ffe89a', '#ff7a1a'], 8, 113, 2);
  },
  [TILE.ICE]: (ctx, x) => {
    stoneFill(ctx, x, '#7eb8d4', '#b5e4f6', '#e8f8ff', 121);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x + 6, 4); ctx.lineTo(x + 16, 18); ctx.lineTo(x + 10, 28);
    ctx.moveTo(x + 18, 6); ctx.lineTo(x + 24, 22);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 4, 4, 8, 3);
  },
  [TILE.GLOWSTONE]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 131);
      const t = 0.3 + n * 0.4 + rim(px, py);
      return mix('#b07a18', '#fff2b0', t);
    });
    ctx.strokeStyle = 'rgba(120,70,10,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 16); ctx.lineTo(x + 32, 16);
    ctx.moveTo(x + 16, 0); ctx.lineTo(x + 16, 32);
    ctx.stroke();
    sparseFlecks(ctx, x, ['#fffcea', '#ffe08a'], 10, 132, 2);
  },
  [TILE.LADDER]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#6a4820';
    ctx.fillRect(x + 4, 0, 4, TILE_SIZE);
    ctx.fillRect(x + 24, 0, 4, TILE_SIZE);
    ctx.fillStyle = '#8a6230';
    ctx.fillRect(x + 5, 0, 2, TILE_SIZE);
    ctx.fillRect(x + 25, 0, 2, TILE_SIZE);
    for (let ry = 4; ry < TILE_SIZE; ry += 8) {
      ctx.fillStyle = '#9a7040';
      ctx.fillRect(x + 4, ry, 24, 3);
      ctx.fillStyle = '#c4a06a';
      ctx.fillRect(x + 4, ry, 24, 1);
    }
  },
  [TILE.EMERALD]: (ctx, x) => gemTile(ctx, x, '#0e6a38', '#1f9d55', '#7aefb0', 141),
  [TILE.DIAMOND]: (ctx, x) => gemTile(ctx, x, '#1a8a88', '#4fd6d0', '#c8fffc', 151),
  [TILE.COBBLE]: (ctx, x) => {
    stoneFill(ctx, x, '#5a5a5e', '#7c7c80', '#9c9ca0', 161);
    ctx.strokeStyle = 'rgba(32,32,36,0.55)';
    ctx.lineWidth = 1.4;
    const rocks = [[2, 2, 12, 11], [16, 3, 13, 10], [3, 16, 14, 13], [18, 15, 12, 14]];
    for (const [rx, ry, rw, rh] of rocks) ctx.strokeRect(x + rx, ry, rw, rh);
  },
  [TILE.MOSSY]: (ctx, x) => {
    stoneFill(ctx, x, '#4a5a3a', '#6a7a58', '#8a9a70', 171);
    ctx.strokeStyle = 'rgba(32,40,24,0.5)';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x + 3, 3, 12, 11);
    ctx.strokeRect(x + 16, 14, 12, 13);
    sparseFlecks(ctx, x, ['#3f6a2a', '#5f8a3a', '#2a4a1a'], 22, 172, 2);
  },
  [TILE.STONE_BRICKS]: (ctx, x) => {
    brickPattern(ctx, x, '#6e6e72', '#8c8c90', '#a8a8ac', '#3a3a3e', 181, 8, 16);
  },
  [TILE.GRAVEL]: (ctx, x) => {
    stoneFill(ctx, x, '#5a524c', '#7d756e', '#a09890', 191);
    sparseFlecks(ctx, x, ['#4a443e', '#b0a89e'], 16, 192, 2);
  },
  [TILE.SNOW]: (ctx, x) => {
    stoneFill(ctx, x, '#d4dee8', '#eef4f8', '#ffffff', 201);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 2, 2, 14, 3);
  },
  [TILE.PATH]: (ctx, x) => {
    stoneFill(ctx, x, '#5a442c', '#7a6242', '#a08458', 211);
    sparseFlecks(ctx, x, ['#c4a870', '#4a3824'], 8, 212, 1);
  },
  [TILE.BIRCH_LOG_TOP]: (ctx, x) => {
    stoneFill(ctx, x, '#b7ad93', '#d8d2c0', '#f0eadc', 221);
    ctx.strokeStyle = '#a89878';
    ctx.lineWidth = 1.2;
    for (let r = 4; r <= 12; r += 3) {
      ctx.beginPath();
      ctx.arc(x + 16, 16, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  [TILE.BIRCH_LOG_SIDE]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const t = 0.45 + valueNoise(px, py, 8, 231) * 0.25 + rim(px, py);
      const edge = px < 2 || px > 29;
      return edge ? '#d0c8b4' : mix('#e8e3d4', '#f6f1e6', t);
    });
    const rnd = rng(232);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(x + 4 + Math.floor(rnd() * 22), 3 + Math.floor(rnd() * 26), 4, 2);
    }
  },
  [TILE.BIRCH_LEAVES]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 241);
      if (n < 0.2) return 'rgba(0,0,0,0)';
      return mix('#659236', '#8cbf58', 0.3 + n * 0.4 + rim(px, py));
    });
  },
  [TILE.HEDGE]: (ctx, x) => {
    stoneFill(ctx, x, '#1e441a', '#2c5a24', '#3a7030', 251);
    sparseFlecks(ctx, x, ['#4a8840', '#163414'], 16, 252, 2);
  },
  [TILE.FLOWER]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#2f7a2a';
    ctx.fillRect(x + 15, 14, 3, 16);
    ctx.fillRect(x + 11, 20, 5, 3);
    ctx.fillStyle = '#e24b4b';
    ctx.fillRect(x + 10, 4, 13, 13);
    ctx.fillStyle = '#ff7a7a';
    ctx.fillRect(x + 12, 6, 4, 4);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(x + 14, 8, 5, 5);
  },
  [TILE.TALL_GRASS]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    const rnd = rng(261);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const bx = x + 3 + i * 3;
      ctx.strokeStyle = ['#3f7d2c', '#4a8f33', '#5fae42'][i % 3];
      ctx.beginPath();
      ctx.moveTo(bx, 31);
      ctx.lineTo(bx + (rnd() < 0.5 ? -2 : 2), 8 + Math.floor(rnd() * 8));
      ctx.stroke();
    }
  },
  [TILE.LAMP]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 271);
      const t = 0.35 + n * 0.4 + rim(px, py);
      return mix('#e0a030', '#fff4c0', t);
    });
    ctx.strokeStyle = 'rgba(90,55,12,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, 3, 26, 26);
    ctx.beginPath();
    ctx.moveTo(x + 16, 3); ctx.lineTo(x + 16, 29);
    ctx.moveTo(x + 3, 16); ctx.lineTo(x + 29, 16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,230,0.45)';
    ctx.fillRect(x + 6, 6, 8, 6);
  },
  [TILE.FENCE]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#6a4820';
    ctx.fillRect(x + 12, 0, 8, TILE_SIZE);
    ctx.fillStyle = '#9a7040';
    ctx.fillRect(x + 13, 0, 6, TILE_SIZE);
    ctx.fillStyle = '#8a6230';
    ctx.fillRect(x, 8, TILE_SIZE, 4);
    ctx.fillRect(x, 20, TILE_SIZE, 4);
    ctx.fillStyle = '#c4a06a';
    ctx.fillRect(x, 8, TILE_SIZE, 1);
    ctx.fillRect(x, 20, TILE_SIZE, 1);
  },
  [TILE.BRICKS]: (ctx, x) => {
    brickPattern(ctx, x, '#7a3024', '#9c4a34', '#c46a4c', '#d8c8b8', 281, 8, 16);
  },
  [TILE.OBSIDIAN]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 291);
      const t = 0.2 + n * 0.45 + rim(px, py) * 0.6;
      return mix('#0a0410', '#3a1a4a', t);
    });
    sparseFlecks(ctx, x, ['#6a3a8a', '#1a0a28'], 8, 292, 1);
    ctx.fillStyle = 'rgba(180,120,220,0.18)';
    ctx.fillRect(x + 4, 4, 10, 3);
  },
  [TILE.QUARTZ]: (ctx, x) => {
    stoneFill(ctx, x, '#d4cec4', '#f0ece4', '#ffffff', 301);
    ctx.strokeStyle = 'rgba(200,190,178,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 4, 18); ctx.lineTo(x + 22, 8);
    ctx.stroke();
  },
  [TILE.GOLD]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 311);
      const t = 0.3 + n * 0.35 + rim(px, py);
      return mix('#b88620', '#f8e080', t);
    });
    ctx.strokeStyle = 'rgba(255,240,180,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, 6, 20, 20);
    ctx.strokeStyle = 'rgba(160,110,20,0.45)';
    ctx.strokeRect(x + 10, 10, 12, 12);
    ctx.fillStyle = 'rgba(255,255,230,0.4)';
    ctx.fillRect(x + 8, 8, 7, 3);
  },
  [TILE.CRYSTAL]: (ctx, x) => crystalFacet(ctx, x, '#1a8898', '#3ad4e0', '#c8ffff', 321),
  [TILE.CRYSTAL2]: (ctx, x) => crystalFacet(ctx, x, '#8a2888', '#d44ad0', '#ffd0fc', 331),
  [TILE.CARVED]: (ctx, x) => {
    stoneFill(ctx, x, '#6a6660', '#8a8680', '#b0aaa4', 341);
    ctx.strokeStyle = 'rgba(36,32,28,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, 3, 26, 26);
    ctx.strokeRect(x + 10, 10, 12, 12);
    ctx.beginPath();
    ctx.moveTo(x + 16, 3); ctx.lineTo(x + 16, 29);
    ctx.moveTo(x + 3, 16); ctx.lineTo(x + 29, 16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 4, 4, 12, 3);
  },
  [TILE.GLASS_RED]: (ctx, x) => stainedGlass(ctx, x, [200, 40, 50], 351),
  [TILE.GLASS_BLUE]: (ctx, x) => stainedGlass(ctx, x, [40, 90, 210], 352),
  [TILE.GLASS_YELLOW]: (ctx, x) => stainedGlass(ctx, x, [220, 190, 40], 353),
  [TILE.GLASS_GREEN]: (ctx, x) => stainedGlass(ctx, x, [40, 180, 80], 354),
  [TILE.VINE]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    const rnd = rng(361);
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const bx = x + 4 + i * 8;
      ctx.strokeStyle = ['#246020', '#2f7a2a', '#3a8a32'][i % 3];
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + (rnd() < 0.5 ? -3 : 3), 16);
      ctx.lineTo(bx, 32);
      ctx.stroke();
      ctx.fillStyle = '#4aaa40';
      ctx.fillRect(bx - 1, 6 + i * 5, 4, 3);
    }
  },
  [TILE.MAGMA]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const n = fbm(px, py, 371);
      const crack = valueNoise(px, py, 3.5, 372);
      if (crack > 0.72) return mix('#e2510f', '#ffae3a', (crack - 0.72) * 3);
      return mix('#1a1008', '#4a2a1c', 0.3 + n * 0.5 + rim(px, py));
    });
  },
  [TILE.QUARTZ_PILLAR_TOP]: (ctx, x) => {
    stoneFill(ctx, x, '#d4cec4', '#f0ece4', '#ffffff', 381);
    ctx.strokeStyle = '#c8c0b4';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, 5, 22, 22);
    ctx.beginPath();
    ctx.arc(x + 16, 16, 6, 0, Math.PI * 2);
    ctx.stroke();
  },
  [TILE.QUARTZ_PILLAR_SIDE]: (ctx, x) => {
    paint(ctx, x, (px, py) => {
      const flute = px % 8 < 2;
      const t = 0.4 + valueNoise(px, py, 10, 382) * 0.2 + rim(px, py);
      const base = mix('#d8d2c8', '#f7f4ee', t);
      if (px < 2 || px > 29) return '#c8c0b4';
      return flute ? mix(base, '#c8c0b4', 0.4) : base;
    });
    ctx.fillStyle = '#c8c0b4';
    ctx.fillRect(x, 8, TILE_SIZE, 2);
    ctx.fillRect(x, 22, TILE_SIZE, 2);
  },
  [TILE.PRISMARINE]: (ctx, x) => {
    brickPattern(ctx, x, '#246864', '#3a8a86', '#6ec8c0', '#163c3a', 391, 8, 16);
  },
  [TILE.WOOL_RED]: (ctx, x) => woolTile(ctx, x, '#8a2020', '#b83030', '#e06060', 401),
  [TILE.WOOL_BLUE]: (ctx, x) => woolTile(ctx, x, '#203888', '#3058b8', '#6890e0', 411),
  [TILE.WOOL_YELLOW]: (ctx, x) => woolTile(ctx, x, '#b88818', '#e0c040', '#fff0a0', 421),
  [TILE.WOOL_WHITE]: (ctx, x) => woolTile(ctx, x, '#c8c4bc', '#e8e4dc', '#ffffff', 431),
};

let cachedAtlas = null;

export function buildAtlasTexture() {
  if (cachedAtlas) return cachedAtlas;

  const canvas = document.createElement('canvas');
  canvas.width = TILE_COUNT * TILE_SIZE;
  canvas.height = TILE_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < TILE_COUNT; i++) {
    const draw = DRAWERS[i];
    if (draw) draw(ctx, i * TILE_SIZE);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  cachedAtlas = tex;
  return tex;
}

export function drawBlockIcon(ctx, blockId, dx, dy, size) {
  const atlas = buildAtlasTexture().image;
  const tile = tileFor(blockId, 'side');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(dx, dy, size, size);
  ctx.drawImage(atlas, tile * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE, dx, dy, size, size);
}

export const HOTBAR = [
  BLOCK.GRASS,
  BLOCK.DIRT,
  BLOCK.STONE,
  BLOCK.LOG,
  BLOCK.PLANKS,
  BLOCK.LEAVES,
  BLOCK.SAND,
  BLOCK.GLASS,
  BLOCK.WATER,
];

export const BLOCK_LABELS = {
  [BLOCK.GRASS]: '草方块',
  [BLOCK.DIRT]: '泥土',
  [BLOCK.STONE]: '石头',
  [BLOCK.LOG]: '木头',
  [BLOCK.PLANKS]: '木板',
  [BLOCK.LEAVES]: '树叶',
  [BLOCK.SAND]: '沙子',
  [BLOCK.GLASS]: '玻璃',
  [BLOCK.WATER]: '水',
  [BLOCK.BEDROCK]: '基岩',
};
