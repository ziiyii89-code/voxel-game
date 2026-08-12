// Item definitions: block items (placeable) and food items (edible), plus
// block-break drop tables and procedural item icons. Item ids reuse block ids
// for placeable blocks; non-block items use ids >= 100.
import { BLOCK, BLOCK_LABELS, drawBlockIcon } from './blocks.js';

export const ITEM = {
  APPLE: 100,
  BREAD: 101,
};

// Blocks that can exist as inventory items / be placed (water excluded: it
// can't be collected, so it never shows up in the hotbar).
export const PLACEABLE_BLOCKS = [
  BLOCK.GRASS,
  BLOCK.DIRT,
  BLOCK.STONE,
  BLOCK.LOG,
  BLOCK.PLANKS,
  BLOCK.LEAVES,
  BLOCK.SAND,
  BLOCK.GLASS,
];

// Unified item metadata table.
export const ITEMS = {};

for (const id of PLACEABLE_BLOCKS) {
  ITEMS[id] = { id, name: BLOCK_LABELS[id] || ('方块' + id), isBlock: true, blockId: id, placeable: true };
}

ITEMS[ITEM.APPLE] = { id: ITEM.APPLE, name: '苹果', isBlock: false, food: true, hunger: 4 };
ITEMS[ITEM.BREAD] = { id: ITEM.BREAD, name: '面包', isBlock: false, food: true, hunger: 7 };

export function itemName(id) {
  const it = ITEMS[id];
  return it ? it.name : ('物品#' + id);
}

export function isPlaceable(id) {
  const it = ITEMS[id];
  return !!(it && it.placeable);
}

export function isFood(id) {
  const it = ITEMS[id];
  return !!(it && it.food);
}

export function foodValue(id) {
  const it = ITEMS[id];
  return it && it.food ? it.hunger : 0;
}

export function blockOf(id) {
  const it = ITEMS[id];
  return it && it.isBlock ? it.blockId : null;
}

// What breaking a block yields: { item, count } or null for nothing.
export function blockDrop(blockId) {
  switch (blockId) {
    case BLOCK.GRASS: return { item: BLOCK.DIRT, count: 1 };
    case BLOCK.DIRT: return { item: BLOCK.DIRT, count: 1 };
    case BLOCK.STONE: return { item: BLOCK.STONE, count: 1 };
    case BLOCK.LOG: return { item: BLOCK.LOG, count: 1 };
    case BLOCK.PLANKS: return { item: BLOCK.PLANKS, count: 1 };
    case BLOCK.SAND: return { item: BLOCK.SAND, count: 1 };
    case BLOCK.GLASS: return { item: BLOCK.GLASS, count: 1 };
    case BLOCK.LEAVES: {
      const r = Math.random();
      if (r < 0.10) return { item: ITEM.APPLE, count: 1 };
      if (r < 0.16) return { item: BLOCK.LEAVES, count: 1 };
      return null;
    }
    default: return null; // bedrock, water, air
  }
}

// Draw an item icon into a 2D context (used by hotbar + inventory grid).
export function drawItemIcon(ctx, itemId, dx, dy, size) {
  const it = ITEMS[itemId];
  if (it && it.isBlock) {
    drawBlockIcon(ctx, it.blockId, dx, dy, size);
    return;
  }
  ctx.clearRect(dx, dy, size, size);
  if (itemId === ITEM.APPLE) {
    ctx.fillStyle = '#d23b2e';
    ctx.beginPath();
    ctx.arc(dx + size * 0.42, dy + size * 0.58, size * 0.3, 0, Math.PI * 2);
    ctx.arc(dx + size * 0.6, dy + size * 0.58, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a6a';
    ctx.beginPath();
    ctx.arc(dx + size * 0.4, dy + size * 0.5, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b3b1a';
    ctx.lineWidth = Math.max(1, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(dx + size * 0.5, dy + size * 0.3);
    ctx.lineTo(dx + size * 0.54, dy + size * 0.18);
    ctx.stroke();
    ctx.fillStyle = '#3f8a33';
    ctx.beginPath();
    ctx.ellipse(dx + size * 0.62, dy + size * 0.2, size * 0.12, size * 0.06, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === ITEM.BREAD) {
    ctx.fillStyle = '#c89b54';
    roundRect(ctx, dx + size * 0.16, dy + size * 0.3, size * 0.68, size * 0.42, size * 0.16);
    ctx.fill();
    ctx.fillStyle = '#a87a3a';
    roundRect(ctx, dx + size * 0.16, dy + size * 0.3, size * 0.68, size * 0.16, size * 0.12);
    ctx.fill();
    ctx.strokeStyle = '#7d5a28';
    ctx.lineWidth = Math.max(1, size * 0.04);
    for (let i = 1; i <= 3; i++) {
      const sx = dx + size * (0.16 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(sx, dy + size * 0.36);
      ctx.lineTo(sx - size * 0.04, dy + size * 0.66);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#888';
    ctx.fillRect(dx + size * 0.2, dy + size * 0.2, size * 0.6, size * 0.6);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
