// Persistence to localStorage: player edits, player position, and time of day.
const STORAGE_KEY = 'voxel-game-save-v1';
const MODE_KEY = 'voxel-game-mode';
const BEST_KEY = 'voxel-course-best';

// Last-chosen game mode ('sandbox' | 'course').
export function loadMode() {
  try {
    const m = localStorage.getItem(MODE_KEY);
    return m === 'course' ? 'course' : 'sandbox';
  } catch (e) {
    return 'sandbox';
  }
}

export function saveMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch (e) { /* ignore */ }
}

// Best parkour completion time in seconds (or null).
export function loadBest() {
  try {
    const v = localStorage.getItem(BEST_KEY);
    return v == null ? null : parseFloat(v);
  } catch (e) {
    return null;
  }
}

export function saveBest(seconds) {
  try { localStorage.setItem(BEST_KEY, String(seconds)); } catch (e) { /* ignore */ }
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to load save:', e);
    return null;
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Failed to write save:', e);
    return false;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Failed to clear save:', e);
  }
}

// Build the serialisable save object from world + player + clock + inventory.
export function buildSaveData(world, player, dayTime, inventory, ui) {
  return {
    version: 2,
    seed: world.seed,
    edits: world.editsToObject(),
    player: {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      yaw: player.yaw,
      pitch: player.pitch,
      flying: player.flying,
      health: player.health,
      hunger: player.hunger,
    },
    inventory: inventory ? inventory.toObject() : {},
    hotbar: ui ? ui.hotbarItems : null,
    selected: ui ? ui.selected : 0,
    dayTime,
    savedAt: Date.now(),
  };
}
