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
  // Course / parkour blocks:
  LAVA: 11,
  ICE: 12,
  GLOWSTONE: 13,
  LADDER: 14,
  EMERALD: 15,
  DIAMOND: 16,
  // Environment / decoration blocks (used by the parkour map):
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
};

// Tile indices inside the atlas strip (one tile per drawer below).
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
};

export const TILE_COUNT = 33;
const TILE_SIZE = 16;

// Per-block definition. `faces` maps to {top, bottom, side} tile indices.
// solid   -> participates in player collision.
// opaque  -> fully occludes neighbour faces (false for water/glass/leaves).
// transparent -> rendered in the transparent pass (alpha tested).
// liquid  -> rendered in the translucent water pass.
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
  // Lava: not solid (you sink into it -> hazard), rendered as an opaque cube.
  [BLOCK.LAVA]: { name: 'lava', solid: false, opaque: true, faces: { all: TILE.LAVA } },
  // Ice: solid but slippery (handled in player movement).
  [BLOCK.ICE]: { name: 'ice', solid: true, opaque: true, faces: { all: TILE.ICE } },
  [BLOCK.GLOWSTONE]: { name: 'glowstone', solid: true, opaque: true, faces: { all: TILE.GLOWSTONE } },
  // Ladder: not solid (you stand inside it) and climbable.
  [BLOCK.LADDER]: { name: 'ladder', solid: false, opaque: false, transparent: true, faces: { all: TILE.LADDER } },
  [BLOCK.EMERALD]: { name: 'emerald', solid: true, opaque: true, faces: { all: TILE.EMERALD } },
  [BLOCK.DIAMOND]: { name: 'diamond', solid: true, opaque: true, faces: { all: TILE.DIAMOND } },
  // Environment / decoration blocks.
  [BLOCK.COBBLE]: { name: 'cobblestone', solid: true, opaque: true, faces: { all: TILE.COBBLE } },
  [BLOCK.MOSSY]: { name: 'mossy cobblestone', solid: true, opaque: true, faces: { all: TILE.MOSSY } },
  [BLOCK.STONE_BRICKS]: { name: 'stone bricks', solid: true, opaque: true, faces: { all: TILE.STONE_BRICKS } },
  [BLOCK.GRAVEL]: { name: 'gravel', solid: true, opaque: true, faces: { all: TILE.GRAVEL } },
  [BLOCK.SNOW]: { name: 'snow', solid: true, opaque: true, faces: { all: TILE.SNOW } },
  [BLOCK.PATH]: { name: 'path', solid: true, opaque: true, faces: { all: TILE.PATH } },
  [BLOCK.BIRCH_LOG]: { name: 'birch log', solid: true, opaque: true, faces: { top: TILE.BIRCH_LOG_TOP, bottom: TILE.BIRCH_LOG_TOP, side: TILE.BIRCH_LOG_SIDE } },
  [BLOCK.BIRCH_LEAVES]: { name: 'birch leaves', solid: true, opaque: false, transparent: true, faces: { all: TILE.BIRCH_LEAVES } },
  // Hedge: opaque so you can't see through the maze walls (a fair maze).
  [BLOCK.HEDGE]: { name: 'hedge', solid: true, opaque: true, faces: { all: TILE.HEDGE } },
  // Flowers / tall grass: non-solid decorations rendered with alpha test.
  [BLOCK.FLOWER]: { name: 'flower', solid: false, opaque: false, transparent: true, faces: { all: TILE.FLOWER } },
  [BLOCK.TALL_GRASS]: { name: 'tall grass', solid: false, opaque: false, transparent: true, faces: { all: TILE.TALL_GRASS } },
  [BLOCK.LAMP]: { name: 'lamp', solid: true, opaque: true, faces: { all: TILE.LAMP } },
  // Fence: solid (blocks movement) but see-through lattice.
  [BLOCK.FENCE]: { name: 'fence', solid: true, opaque: false, transparent: true, faces: { all: TILE.FENCE } },
  [BLOCK.BRICKS]: { name: 'bricks', solid: true, opaque: true, faces: { all: TILE.BRICKS } },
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
  return id === BLOCK.LADDER;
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

// Return the tile index for a given block id and face ('top'|'bottom'|'side').
export function tileFor(id, face) {
  const b = BLOCKS[id];
  if (!b) return 0;
  if (b.faces.all !== undefined) return b.faces.all;
  if (face === 'top') return b.faces.top;
  if (face === 'bottom') return b.faces.bottom;
  return b.faces.side;
}

// UV rect for a tile in the horizontal atlas strip, with a half-texel inset to
// avoid bleeding between neighbouring tiles when using NearestFilter.
export function tileUV(tileIndex) {
  const inset = 0.5 / (TILE_COUNT * TILE_SIZE);
  const u0 = tileIndex / TILE_COUNT + inset;
  const u1 = (tileIndex + 1) / TILE_COUNT - inset;
  return { u0, u1, v0: inset, v1: 1 - inset };
}

// --- Procedural tile drawing -------------------------------------------------

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function noisy(ctx, x, base, shades, seed) {
  const rnd = rng(seed);
  for (let py = 0; py < TILE_SIZE; py++) {
    for (let px = 0; px < TILE_SIZE; px++) {
      const c = shades[Math.floor(rnd() * shades.length)];
      ctx.fillStyle = c;
      ctx.fillRect(x + px, py, 1, 1);
    }
  }
  void base;
}

const DRAWERS = {
  [TILE.GRASS_TOP]: (ctx, x) => noisy(ctx, x, '#4a8f33', ['#4a8f33', '#56a13b', '#3f7d2c', '#5fae42'], 11),
  [TILE.GRASS_SIDE]: (ctx, x) => {
    noisy(ctx, x, '#8a6a3f', ['#8a6a3f', '#7d5f38', '#946f42'], 21);
    // grass cap on the upper portion of the side tile
    const rnd = rng(22);
    for (let px = 0; px < TILE_SIZE; px++) {
      const h = 3 + Math.floor(rnd() * 3);
      for (let py = 0; py < h; py++) {
        ctx.fillStyle = ['#4a8f33', '#56a13b', '#3f7d2c'][Math.floor(rnd() * 3)];
        ctx.fillRect(x + px, py, 1, 1);
      }
    }
  },
  [TILE.DIRT]: (ctx, x) => noisy(ctx, x, '#8a6a3f', ['#8a6a3f', '#7d5f38', '#946f42', '#6f5230'], 31),
  [TILE.STONE]: (ctx, x) => noisy(ctx, x, '#8a8a8a', ['#8a8a8a', '#7f7f7f', '#969696', '#757575'], 41),
  [TILE.LOG_TOP]: (ctx, x) => {
    noisy(ctx, x, '#9a7b4a', ['#9a7b4a', '#8a6d40'], 51);
    ctx.strokeStyle = '#6f5230';
    for (let r = 2; r < 8; r += 2) {
      ctx.beginPath();
      ctx.arc(x + 8, 8, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  [TILE.LOG_SIDE]: (ctx, x) => {
    for (let px = 0; px < TILE_SIZE; px++) {
      const shade = px % 4 === 0 ? '#6f5230' : px % 3 === 0 ? '#8a6d40' : '#9a7b4a';
      ctx.fillStyle = shade;
      ctx.fillRect(x + px, 0, 1, TILE_SIZE);
    }
  },
  [TILE.LEAVES]: (ctx, x) => {
    // Draw on a transparent background; leaves use alpha test.
    const rnd = rng(61);
    for (let py = 0; py < TILE_SIZE; py++) {
      for (let px = 0; px < TILE_SIZE; px++) {
        if (rnd() < 0.18) continue; // holes -> transparent
        ctx.fillStyle = ['#2f6b25', '#357a2b', '#296022', '#3f8a33'][Math.floor(rnd() * 4)];
        ctx.fillRect(x + px, py, 1, 1);
      }
    }
  },
  [TILE.SAND]: (ctx, x) => noisy(ctx, x, '#e2d2a0', ['#e2d2a0', '#d8c690', '#ecdcae', '#cdbb83'], 71),
  [TILE.WATER]: (ctx, x) => noisy(ctx, x, '#3a6ea5', ['#3a6ea5', '#3f78b3', '#356597', '#447fbb'], 81),
  [TILE.GLASS]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(220,240,255,0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    ctx.fillStyle = 'rgba(200,225,245,0.35)';
    ctx.fillRect(x + 2, 2, 4, 4);
  },
  [TILE.PLANKS]: (ctx, x) => {
    for (let py = 0; py < TILE_SIZE; py++) {
      const band = Math.floor(py / 4);
      const base = band % 2 === 0 ? '#b08a4f' : '#a37e46';
      for (let px = 0; px < TILE_SIZE; px++) {
        ctx.fillStyle = px % 8 === 0 ? '#7d5f38' : base;
        ctx.fillRect(x + px, py, 1, 1);
      }
      ctx.fillStyle = '#7d5f38';
      ctx.fillRect(x, py === (band * 4) ? py : -1, TILE_SIZE, 1);
    }
  },
  [TILE.BEDROCK]: (ctx, x) => noisy(ctx, x, '#3a3a3a', ['#2a2a2a', '#3a3a3a', '#1f1f1f', '#4a4a4a'], 91),
  [TILE.LAVA]: (ctx, x) => {
    noisy(ctx, x, '#e2510f', ['#e2510f', '#ff7a1a', '#c23a08', '#ffae3a'], 101);
    // a few bright hot spots
    const rnd = rng(102);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#ffd66a';
      ctx.fillRect(x + Math.floor(rnd() * 14) + 1, Math.floor(rnd() * 14) + 1, 2, 2);
    }
  },
  [TILE.ICE]: (ctx, x) => {
    noisy(ctx, x, '#a9d8ef', ['#a9d8ef', '#bfe4f5', '#96cbe6', '#cdeafb'], 111);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, 2); ctx.lineTo(x + 8, 9); ctx.lineTo(x + 5, 14);
    ctx.stroke();
  },
  [TILE.GLOWSTONE]: (ctx, x) => {
    noisy(ctx, x, '#d9a938', ['#d9a938', '#e8c04f', '#c79424'], 121);
    const rnd = rng(122);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(x + Math.floor(rnd() * 15) + 1, Math.floor(rnd() * 15) + 1, 2, 2);
    }
  },
  [TILE.LADDER]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#7d5a28';
    ctx.fillRect(x + 2, 0, 2, TILE_SIZE); // left rail
    ctx.fillRect(x + 12, 0, 2, TILE_SIZE); // right rail
    for (let ry = 2; ry < TILE_SIZE; ry += 4) {
      ctx.fillRect(x + 2, ry, 12, 2); // rungs
    }
  },
  [TILE.EMERALD]: (ctx, x) => {
    noisy(ctx, x, '#1f9d55', ['#1f9d55', '#28b866', '#178047', '#3fd07f'], 131);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.strokeRect(x + 4.5, 4.5, 7, 7);
  },
  [TILE.DIAMOND]: (ctx, x) => {
    noisy(ctx, x, '#4fd6d0', ['#4fd6d0', '#6fe6e0', '#39bdb8', '#8ff2ee'], 141);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(x + 8, 3); ctx.lineTo(x + 13, 8); ctx.lineTo(x + 8, 13); ctx.lineTo(x + 3, 8); ctx.closePath();
    ctx.stroke();
  },
  [TILE.COBBLE]: (ctx, x) => {
    noisy(ctx, x, '#8a8a8a', ['#7c7c7c', '#8f8f8f', '#6d6d6d', '#9b9b9b'], 151);
    ctx.strokeStyle = 'rgba(40,40,40,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, 1.5, 5, 5);
    ctx.strokeRect(x + 8.5, 2.5, 5, 4);
    ctx.strokeRect(x + 2.5, 8.5, 5, 5);
    ctx.strokeRect(x + 9.5, 9.5, 4, 4);
  },
  [TILE.MOSSY]: (ctx, x) => {
    noisy(ctx, x, '#6f7a5a', ['#7c7c7c', '#6d6d6d', '#5f7a4a', '#4f6a3a'], 161);
    const rnd = rng(162);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = ['#4f6a3a', '#3f5a2a', '#5f7a4a'][Math.floor(rnd() * 3)];
      ctx.fillRect(x + Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
    }
  },
  [TILE.STONE_BRICKS]: (ctx, x) => {
    noisy(ctx, x, '#8f8f8f', ['#8f8f8f', '#828282', '#999999'], 171);
    ctx.strokeStyle = 'rgba(50,50,50,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 8.5); ctx.lineTo(x + 16, 8.5);
    ctx.moveTo(x + 8.5, 0); ctx.lineTo(x + 8.5, 8.5);
    ctx.moveTo(x + 4.5, 8.5); ctx.lineTo(x + 4.5, 16);
    ctx.moveTo(x + 12.5, 8.5); ctx.lineTo(x + 12.5, 16);
    ctx.stroke();
  },
  [TILE.GRAVEL]: (ctx, x) => noisy(ctx, x, '#7d756e', ['#7d756e', '#8c847c', '#6a625b', '#948c84'], 181),
  [TILE.SNOW]: (ctx, x) => noisy(ctx, x, '#eef4f8', ['#ffffff', '#eef4f8', '#e2eaf2', '#f6fbff'], 191),
  [TILE.PATH]: (ctx, x) => noisy(ctx, x, '#7a6242', ['#7a6242', '#6b553a', '#856a48', '#5f4c34'], 201),
  [TILE.BIRCH_LOG_TOP]: (ctx, x) => {
    noisy(ctx, x, '#d8d2c0', ['#d8d2c0', '#cfc9b6']);
    ctx.strokeStyle = '#b7ad93';
    for (let r = 2; r < 8; r += 2) { ctx.beginPath(); ctx.arc(x + 8, 8, r, 0, Math.PI * 2); ctx.stroke(); }
  },
  [TILE.BIRCH_LOG_SIDE]: (ctx, x) => {
    for (let px = 0; px < TILE_SIZE; px++) {
      ctx.fillStyle = '#e8e3d4';
      ctx.fillRect(x + px, 0, 1, TILE_SIZE);
    }
    const rnd = rng(211);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = '#2f2f2f';
      const yy = Math.floor(rnd() * 14);
      ctx.fillRect(x + Math.floor(rnd() * 13), yy, 3, 1);
    }
  },
  [TILE.BIRCH_LEAVES]: (ctx, x) => {
    const rnd = rng(221);
    for (let py = 0; py < TILE_SIZE; py++) {
      for (let px = 0; px < TILE_SIZE; px++) {
        if (rnd() < 0.16) continue;
        ctx.fillStyle = ['#7fae4a', '#6f9e3f', '#8cbf58', '#659236'][Math.floor(rnd() * 4)];
        ctx.fillRect(x + px, py, 1, 1);
      }
    }
  },
  [TILE.HEDGE]: (ctx, x) => {
    noisy(ctx, x, '#2c5a24', ['#2c5a24', '#245020', '#33682a', '#1e441a'], 231);
    const rnd = rng(232);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = ['#3a7030', '#1e441a'][Math.floor(rnd() * 2)];
      ctx.fillRect(x + Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
    }
  },
  [TILE.FLOWER]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    // stem
    ctx.fillStyle = '#2f7a2a';
    ctx.fillRect(x + 7, 7, 2, 8);
    ctx.fillRect(x + 5, 10, 2, 2);
    // petals
    ctx.fillStyle = '#e24b4b';
    ctx.fillRect(x + 6, 3, 4, 4);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(x + 7, 4, 2, 2);
  },
  [TILE.TALL_GRASS]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    const rnd = rng(241);
    ctx.strokeStyle = '#4a8f33';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const bx = x + 2 + i * 2;
      ctx.strokeStyle = ['#4a8f33', '#3f7d2c', '#5fae42'][Math.floor(rnd() * 3)];
      ctx.beginPath();
      ctx.moveTo(bx, 15);
      ctx.lineTo(bx + (rnd() < 0.5 ? -1 : 1), 6 + Math.floor(rnd() * 4));
      ctx.stroke();
    }
  },
  [TILE.LAMP]: (ctx, x) => {
    noisy(ctx, x, '#ffdf7a', ['#ffdf7a', '#ffe89a', '#f5cf5a'], 251);
    ctx.strokeStyle = 'rgba(120,80,20,0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, 1.5, 13, 13);
    ctx.beginPath();
    ctx.moveTo(x + 8, 1.5); ctx.lineTo(x + 8, 14.5);
    ctx.moveTo(x + 1.5, 8); ctx.lineTo(x + 14.5, 8);
    ctx.stroke();
  },
  [TILE.FENCE]: (ctx, x) => {
    ctx.clearRect(x, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#8a6a3f';
    ctx.fillRect(x + 6, 0, 4, TILE_SIZE); // post
    ctx.fillRect(x, 4, TILE_SIZE, 2);     // rails
    ctx.fillRect(x, 10, TILE_SIZE, 2);
  },
  [TILE.BRICKS]: (ctx, x) => {
    noisy(ctx, x, '#9c4a34', ['#9c4a34', '#8f4230', '#a8543c']);
    ctx.strokeStyle = 'rgba(230,220,210,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 5.5); ctx.lineTo(x + 16, 5.5);
    ctx.moveTo(x, 10.5); ctx.lineTo(x + 16, 10.5);
    ctx.moveTo(x + 8.5, 0); ctx.lineTo(x + 8.5, 5.5);
    ctx.moveTo(x + 4.5, 5.5); ctx.lineTo(x + 4.5, 10.5);
    ctx.moveTo(x + 12.5, 5.5); ctx.lineTo(x + 12.5, 10.5);
    ctx.moveTo(x + 8.5, 10.5); ctx.lineTo(x + 8.5, 16);
    ctx.stroke();
  },
};

let cachedAtlas = null;

// Build (once) and return a THREE.Texture containing all tiles in a row.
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

// Draw a block's representative (side) face into a 2D context, scaled to size.
// Used by the hotbar UI. Falls back to a flat colour if the atlas isn't ready.
export function drawBlockIcon(ctx, blockId, dx, dy, size) {
  const atlas = buildAtlasTexture().image;
  const tile = tileFor(blockId, 'side');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(dx, dy, size, size);
  ctx.drawImage(atlas, tile * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE, dx, dy, size, size);
}

// Blocks selectable in the hotbar (in order).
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
