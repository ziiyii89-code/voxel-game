// Inventory: tracks item stacks by item id. Used for resource-based building
// (placing consumes items) and eating (food restores hunger).
export class Inventory {
  constructor() {
    this.items = new Map(); // itemId -> count
    // Called when a brand-new item type is added (0 -> >0), so the UI can
    // auto-assign it to a free hotbar slot. Set by the UI/main.
    this.onNewItem = null;
  }

  count(itemId) {
    return this.items.get(itemId) || 0;
  }

  has(itemId, n = 1) {
    return this.count(itemId) >= n;
  }

  add(itemId, n = 1) {
    if (n <= 0) return;
    const had = this.count(itemId);
    this.items.set(itemId, had + n);
    if (had === 0 && this.onNewItem) this.onNewItem(itemId);
  }

  // Remove up to n; returns the amount actually removed.
  remove(itemId, n = 1) {
    const had = this.count(itemId);
    const take = Math.min(had, n);
    if (take <= 0) return 0;
    const left = had - take;
    if (left > 0) this.items.set(itemId, left);
    else this.items.delete(itemId);
    return take;
  }

  // Item ids with a positive count, sorted for stable display.
  ownedItems() {
    return Array.from(this.items.entries())
      .filter(([, c]) => c > 0)
      .map(([id]) => id)
      .sort((a, b) => a - b);
  }

  toObject() {
    return Object.fromEntries(this.items);
  }

  loadObject(obj) {
    this.items = new Map();
    if (!obj) return;
    for (const [k, v] of Object.entries(obj)) {
      const n = +v;
      if (n > 0) this.items.set(+k, n);
    }
  }

  clear() {
    this.items.clear();
  }
}
