// HUD + menus: crosshair, dynamic hotbar (with item counts), health/hunger
// bars, inventory grid, FPS counter, transient flash messages, and the
// start / inventory / death overlays. Styling lives in index.html; this builds
// the dynamic bits and owns hotbar selection + UI mode switching.
import { drawItemIcon, itemName, isFood } from './items.js';
import { HEALTH_MAX, HUNGER_MAX } from './player.js';

const HOTBAR_SIZE = 9;

export class UI {
  constructor(inventory) {
    this.inventory = inventory;

    this.overlay = document.getElementById('overlay');
    this.hud = document.getElementById('hud');
    this.fpsEl = document.getElementById('fps');
    this.flashEl = document.getElementById('flash');
    this.hotbarEl = document.getElementById('hotbar');
    this.statsEl = document.getElementById('stats');
    this.healthFill = document.getElementById('healthFill');
    this.hungerFill = document.getElementById('hungerFill');
    this.invOverlay = document.getElementById('inventory');
    this.invGrid = document.getElementById('invGrid');
    this.invHint = document.getElementById('invHint');
    this.deathOverlay = document.getElementById('death');
    // Course HUD + win screen.
    this.coursePanel = document.getElementById('coursePanel');
    this.courseTimerEl = document.getElementById('courseTimer');
    this.courseCheckpointEl = document.getElementById('courseCheckpoint');
    this.lavaStrikeEl = document.getElementById('lavaStrikes');
    this.winOverlay = document.getElementById('win');
    this.winTimeEl = document.getElementById('winTime');
    this.winBestEl = document.getElementById('winBest');
    this.winMsgEl = document.getElementById('winMsg');
    this.courseHud = false;

    this.hotbarItems = new Array(HOTBAR_SIZE).fill(null);
    this.selected = 0;
    this._flashTimer = null;
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this.mode = 'start';

    this._buildHotbar();
    this.refreshHotbar();

    // Auto-assign newly collected item types to a free hotbar slot.
    if (this.inventory) {
      this.inventory.onNewItem = (id) => {
        this.autoAssign(id);
        this.refreshHotbar();
      };
    }
  }

  // --- hotbar ---------------------------------------------------------------

  _buildHotbar() {
    this.hotbarEl.innerHTML = '';
    this.slots = [];
    this.slotCanvases = [];
    this.slotCounts = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';

      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 48;
      slot.appendChild(canvas);

      const count = document.createElement('span');
      count.className = 'slot-count';
      slot.appendChild(count);

      const num = document.createElement('span');
      num.className = 'slot-num';
      num.textContent = (i + 1).toString();
      slot.appendChild(num);

      // Clicking a slot selects it (useful while the inventory is open).
      slot.addEventListener('click', () => {
        this.selectHotbar(i, false);
        this._updateInvHint();
      });

      this.hotbarEl.appendChild(slot);
      this.slots.push(slot);
      this.slotCanvases.push(canvas);
      this.slotCounts.push(count);
    }
  }

  refreshHotbar() {
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const item = this.hotbarItems[i];
      const ctx = this.slotCanvases[i].getContext('2d');
      ctx.clearRect(0, 0, 48, 48);
      const count = item != null ? this.inventory.count(item) : 0;
      if (item != null && count > 0) {
        drawItemIcon(ctx, item, 0, 0, 48);
        this.slotCounts[i].textContent = count > 1 ? String(count) : '';
        this.slots[i].classList.remove('empty');
      } else {
        this.slotCounts[i].textContent = '';
        this.slots[i].classList.toggle('empty', item == null || count === 0);
      }
      this.slots[i].classList.toggle('active', i === this.selected);
    }
  }

  selectHotbar(index, doFlash = true) {
    if (index < 0 || index >= HOTBAR_SIZE) return;
    this.selected = index;
    this.refreshHotbar();
    const item = this.hotbarItems[index];
    if (doFlash && item != null && this.inventory.count(item) > 0) {
      this.flash(itemName(item));
    }
  }

  scrollHotbar(dir) {
    let next = (this.selected + dir) % HOTBAR_SIZE;
    if (next < 0) next += HOTBAR_SIZE;
    this.selectHotbar(next);
  }

  getActiveItem() {
    const item = this.hotbarItems[this.selected];
    if (item == null || this.inventory.count(item) <= 0) return null;
    return item;
  }

  assignToSelected(itemId) {
    this.hotbarItems[this.selected] = itemId;
    this.refreshHotbar();
  }

  // Place a new item type into the first empty hotbar slot (if not present).
  autoAssign(itemId) {
    if (this.hotbarItems.includes(itemId)) return;
    const free = this.hotbarItems.indexOf(null);
    if (free !== -1) this.hotbarItems[free] = itemId;
  }

  setHotbar(items, selected) {
    if (Array.isArray(items)) {
      this.hotbarItems = new Array(HOTBAR_SIZE).fill(null);
      for (let i = 0; i < HOTBAR_SIZE && i < items.length; i++) {
        this.hotbarItems[i] = items[i] == null ? null : items[i];
      }
    }
    if (typeof selected === 'number') this.selected = Math.max(0, Math.min(HOTBAR_SIZE - 1, selected));
    this.refreshHotbar();
  }

  // --- mode / overlays ------------------------------------------------------

  setMode(mode) {
    this.mode = mode;
    this.overlay.classList.toggle('hidden', mode !== 'start');
    this.hud.classList.toggle('hidden', mode === 'start' || mode === 'dead' || mode === 'win');
    this.invOverlay.classList.toggle('hidden', mode !== 'inventory');
    this.deathOverlay.classList.toggle('hidden', mode !== 'dead');
    if (this.winOverlay) this.winOverlay.classList.toggle('hidden', mode !== 'win');
    if (mode === 'inventory') this.refreshInventory();
  }

  // Backwards-compatible helper used by the pointer-lock handler.
  setLocked(locked) {
    this.setMode(locked ? 'play' : 'start');
  }

  // --- course HUD -----------------------------------------------------------

  // Toggle between sandbox HUD (stats + hotbar) and course HUD (timer panel).
  setCourseHud(on) {
    this.courseHud = on;
    if (this.hotbarEl) this.hotbarEl.classList.toggle('hidden', on);
    if (this.coursePanel) this.coursePanel.classList.toggle('hidden', !on);
    const hunger = document.getElementById('hungerStat');
    if (hunger) hunger.classList.toggle('hidden', on);
    if (this.statsEl) this.statsEl.classList.toggle('hidden', !on);
  }

  updateCourseVitals(health, maxHp, strikes, maxStrikes) {
    this.updateStats(health, 0);
    if (this.healthFill && maxHp > 0) {
      this.healthFill.style.width = (Math.max(0, Math.min(maxHp, health)) / maxHp * 100) + '%';
    }
    if (this.lavaStrikeEl) {
      this.lavaStrikeEl.textContent = '岩浆 ' + strikes + '/' + maxStrikes;
    }
  }

  static formatTime(sec) {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const rem = (s % 60).toFixed(1).padStart(4, '0');
    return m + ':' + rem;
  }

  updateCourseTimer(sec) {
    if (this.courseTimerEl) this.courseTimerEl.textContent = '⏱ ' + UI.formatTime(sec);
  }

  setCheckpointText(current, total, name) {
    if (this.courseCheckpointEl) {
      const label = name ? ('检查点 ' + current + '/' + total + ' · ' + name) : ('检查点 ' + current + '/' + total);
      this.courseCheckpointEl.textContent = label;
    }
  }

  checkpointToast() {
    this.flash('检查点 ✔');
  }

  setWinText(time, best, isBest) {
    if (this.winTimeEl) this.winTimeEl.textContent = '用时 ' + UI.formatTime(time);
    if (this.winBestEl) this.winBestEl.textContent = best != null ? ('最佳 ' + UI.formatTime(best)) : '';
    if (this.winMsgEl) this.winMsgEl.textContent = isBest ? '新纪录！🎉' : '';
  }

  // --- inventory grid -------------------------------------------------------

  refreshInventory() {
    this.invGrid.innerHTML = '';
    const owned = this.inventory.ownedItems();
    if (owned.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'inv-empty';
      empty.textContent = '背包是空的 — 去破坏方块收集材料吧';
      this.invGrid.appendChild(empty);
    }
    for (const id of owned) {
      const cell = document.createElement('div');
      cell.className = 'inv-cell';
      cell.title = itemName(id);

      const canvas = document.createElement('canvas');
      canvas.width = 56;
      canvas.height = 56;
      drawItemIcon(canvas.getContext('2d'), id, 0, 0, 56);
      cell.appendChild(canvas);

      const cnt = document.createElement('span');
      cnt.className = 'inv-count';
      cnt.textContent = String(this.inventory.count(id));
      cell.appendChild(cnt);

      const label = document.createElement('span');
      label.className = 'inv-label';
      label.textContent = itemName(id) + (isFood(id) ? ' 🍗' : '');
      cell.appendChild(label);

      cell.addEventListener('click', () => {
        this.assignToSelected(id);
        this.flash(itemName(id) + ' → 第' + (this.selected + 1) + '格');
        this._updateInvHint();
      });

      this.invGrid.appendChild(cell);
    }
    this._updateInvHint();
  }

  _updateInvHint() {
    if (this.invHint) {
      this.invHint.textContent = '点击物品放入当前快捷栏（第 ' + (this.selected + 1) + ' 格）· 按 E / Esc 关闭';
    }
  }

  // --- stats ----------------------------------------------------------------

  updateStats(health, hunger) {
    const hp = Math.max(0, Math.min(HEALTH_MAX, health));
    const fp = Math.max(0, Math.min(HUNGER_MAX, hunger));
    if (this.healthFill) this.healthFill.style.width = (hp / HEALTH_MAX * 100) + '%';
    if (this.hungerFill) this.hungerFill.style.width = (fp / HUNGER_MAX * 100) + '%';
  }

  // --- misc -----------------------------------------------------------------

  showError(msg) {
    if (typeof window !== 'undefined' && typeof window.__showError === 'function') {
      window.__showError(msg);
    } else {
      console.error(msg);
    }
  }

  flash(text) {
    if (!text) return;
    this.flashEl.textContent = text;
    this.flashEl.classList.add('show');
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => {
      this.flashEl.classList.remove('show');
    }, 1200);
  }

  updateFps(dt) {
    this._fpsAccum += dt;
    this._fpsFrames++;
    if (this._fpsAccum >= 0.5) {
      const fps = Math.round(this._fpsFrames / this._fpsAccum);
      this.fpsEl.textContent = fps + ' FPS';
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }
  }
}
