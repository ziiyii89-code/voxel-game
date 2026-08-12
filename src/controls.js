// Input handling: pointer-lock mouse look, keyboard state, hotbar selection,
// inventory toggle, death/respawn, and a voxel ray cast for breaking / placing
// blocks and eating food.
import * as THREE from 'three';
import { BLOCK } from './blocks.js';
import { isFood, isPlaceable, foodValue, blockOf, blockDrop, itemName } from './items.js';

const SENS = 0.0022;
const REACH = 6;
const BREAK_EXHAUSTION = 0.12;
const PLACE_EXHAUSTION = 0.04;

export class Controls {
  constructor(camera, player, world, domElement, ui, inventory, hooks = {}) {
    this.camera = camera;
    this.player = player;
    this.world = world;
    this.dom = domElement;
    this.ui = ui;
    this.inventory = inventory;
    this.hooks = hooks; // { onReset }

    this.locked = false;
    this.inventoryOpen = false;
    this.dead = false;
    this.won = false;
    this.courseMode = false;
    this.course = null;
    this.courseState = null;
    this.input = { forward: false, back: false, left: false, right: false, jump: false, down: false, sprint: false };

    this._lastSpace = 0;
    this._tmpDir = new THREE.Vector3();

    this._bind();
  }

  _bind() {
    // Request pointer lock on the renderer canvas (this.dom) specifically.
    // NOTE: do not use document.querySelector('canvas') here — the hotbar
    // builds its own <canvas> icons that appear earlier in the DOM, so a
    // generic query would lock the wrong element and the game wouldn't start.
    const requestLock = () => {
      if (this.locked) return;
      const ret = this.dom.requestPointerLock();
      if (ret && typeof ret.catch === 'function') {
        ret.catch((e) => this.ui.showError('无法锁定鼠标指针 (pointer lock failed): ' + e.message));
      }
    };
    this._requestLock = requestLock;

    this.dom.addEventListener('click', () => {
      if (!this.inventoryOpen && !this.dead && !this.won) requestLock();
    });

    const startBtn = document.getElementById('startBtn');
    if (startBtn) startBtn.addEventListener('click', (e) => { e.stopPropagation(); requestLock(); });

    const respawnBtn = document.getElementById('respawnBtn');
    if (respawnBtn) respawnBtn.addEventListener('click', (e) => { e.stopPropagation(); this.respawn(); });

    const winRestartBtn = document.getElementById('winRestartBtn');
    if (winRestartBtn) winRestartBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.won = false;
      if (this.hooks.onCourseRestart) this.hooks.onCourseRestart();
    });

    const winMenuBtn = document.getElementById('winMenuBtn');
    if (winMenuBtn) winMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.won = false;
      if (this.hooks.onCourseMenu) this.hooks.onCourseMenu();
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      if (this.locked) {
        this.ui.setMode('play');
      } else {
        for (const k of Object.keys(this.input)) this.input[k] = false;
        // Don't bounce back to the start screen if we intentionally released
        // the cursor for the inventory / death / win screens.
        if (this.inventoryOpen) this.ui.setMode('inventory');
        else if (this.won) this.ui.setMode('win');
        else if (this.dead) this.ui.setMode('dead');
        else this.ui.setMode('start');
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.player.yaw -= e.movementX * SENS;
      this.player.pitch -= e.movementY * SENS;
      const limit = Math.PI / 2 - 0.01;
      this.player.pitch = Math.max(-limit, Math.min(limit, this.player.pitch));
    });

    this.dom.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      e.preventDefault();
      if (this.courseMode) return; // no breaking/placing/eating in the course
      if (e.button === 0) this._breakBlock();
      else if (e.button === 2) this._useItem();
    });

    this.dom.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (!this.locked) return;
      this.ui.scrollHotbar(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener('keydown', (e) => this._onKey(e, true));
    document.addEventListener('keyup', (e) => this._onKey(e, false));
  }

  _onKey(e, down) {
    // Inventory / death screens swallow gameplay keys (except toggles).
    switch (e.code) {
      case 'KeyW': this.input.forward = down; break;
      case 'KeyS': this.input.back = down; break;
      case 'KeyA': this.input.left = down; break;
      case 'KeyD': this.input.right = down; break;
      case 'ShiftLeft': case 'ShiftRight':
        this.input.sprint = down;
        this.input.down = down; // also descend while flying
        break;
      case 'Space':
        this.input.jump = down;
        if (down && this.locked && !this.courseMode) {
          const now = performance.now();
          if (now - this._lastSpace < 280) {
            this.ui.flash(this.player.toggleFly() ? '飞行: 开' : '飞行: 关');
          }
          this._lastSpace = now;
        }
        break;
      case 'KeyF':
        if (down && this.locked && !this.courseMode) this.ui.flash(this.player.toggleFly() ? '飞行: 开' : '飞行: 关');
        break;
      case 'KeyE':
        if (down && !this.courseMode) this._toggleInventory();
        break;
      case 'Escape':
        if (down && this.inventoryOpen) this._closeInventory();
        break;
      case 'KeyR':
        if (down && this.hooks.onReset) this.hooks.onReset();
        break;
      default:
        if (down && e.code.startsWith('Digit')) {
          const n = parseInt(e.code.slice(5), 10);
          if (n >= 1 && n <= 9) this.ui.selectHotbar(n - 1);
        }
        break;
    }
  }

  // --- inventory / death / respawn ------------------------------------------

  _toggleInventory() {
    if (this.dead) return;
    if (this.inventoryOpen) this._closeInventory();
    else if (this.locked) this._openInventory();
  }

  _openInventory() {
    this.inventoryOpen = true;
    this.ui.setMode('inventory');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  _closeInventory() {
    this.inventoryOpen = false;
    this.ui.setMode('play');
    if (this._requestLock) this._requestLock();
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.ui.setMode('dead');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // Course finished: release the cursor; the win overlay is shown by the
  // pointer-lock change handler (mode 'win').
  winCourse() {
    if (this.won) return;
    this.won = true;
    if (document.pointerLockElement) document.exitPointerLock();
    else this.ui.setMode('win');
  }

  // Re-enter play (used by course restart) — request pointer lock again.
  beginPlay() {
    if (this._requestLock) this._requestLock();
  }

  respawn() {
    this.dead = false;
    this.inventoryOpen = false;
    this.player.resetStats();
    const sx = 8, sz = 8;
    const sh = this.world.surfaceHeight(sx, sz);
    this.player.position = { x: sx + 0.5, y: sh + 2, z: sz + 0.5 };
    this.player.velocity = { x: 0, y: 0, z: 0 };
    this.player.flying = false;
    if (this._requestLock) this._requestLock();
  }

  // --- ray cast -------------------------------------------------------------

  // Amanatides & Woo voxel traversal. Returns { hit, normal } or null.
  raycast() {
    const cam = this.camera;
    cam.updateMatrixWorld();
    const origin = cam.position;
    cam.getWorldDirection(this._tmpDir);
    const dir = this._tmpDir;

    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = Math.sign(dir.x);
    const stepY = Math.sign(dir.y);
    const stepZ = Math.sign(dir.z);

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;

    const distToBoundary = (o, s) => {
      if (s > 0) return (Math.floor(o) + 1 - o);
      if (s < 0) return (o - Math.floor(o));
      return Infinity;
    };
    let tMaxX = dir.x !== 0 ? distToBoundary(origin.x, stepX) * tDeltaX : Infinity;
    let tMaxY = dir.y !== 0 ? distToBoundary(origin.y, stepY) * tDeltaY : Infinity;
    let tMaxZ = dir.z !== 0 ? distToBoundary(origin.z, stepZ) * tDeltaZ : Infinity;

    let normal = { x: 0, y: 0, z: 0 };
    let t = 0;

    while (t <= REACH) {
      const block = this.world.getBlock(x, y, z);
      if (block !== BLOCK.AIR && block !== BLOCK.WATER) {
        return { hit: { x, y, z }, normal };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; t = tMaxX; tMaxX += tDeltaX; normal = { x: -stepX, y: 0, z: 0 };
      } else if (tMaxY < tMaxZ) {
        y += stepY; t = tMaxY; tMaxY += tDeltaY; normal = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; normal = { x: 0, y: 0, z: -stepZ };
      }
    }
    return null;
  }

  // --- actions --------------------------------------------------------------

  _breakBlock() {
    const r = this.raycast();
    if (!r) return;
    const id = this.world.getBlock(r.hit.x, r.hit.y, r.hit.z);
    if (id === BLOCK.BEDROCK) {
      this.ui.flash('无法破坏基岩');
      return;
    }
    this.world.setBlock(r.hit.x, r.hit.y, r.hit.z, BLOCK.AIR);
    this.player.addExhaustion(BREAK_EXHAUSTION);

    const drop = blockDrop(id);
    if (drop) {
      this.inventory.add(drop.item, drop.count);
      this.ui.refreshHotbar();
      this.ui.flash('+' + drop.count + ' ' + itemName(drop.item));
    }
  }

  // Right-click: eat (food) or place (block), consuming from inventory.
  _useItem() {
    const slotItem = this.ui.hotbarItems[this.ui.selected];
    if (slotItem == null) return;
    if (this.inventory.count(slotItem) <= 0) {
      this.ui.flash('材料不足');
      return;
    }
    if (isFood(slotItem)) this._eat(slotItem);
    else if (isPlaceable(slotItem)) this._placeBlock(slotItem);
  }

  _eat(itemId) {
    if (!this.player.eat(foodValue(itemId))) {
      this.ui.flash('饥饿值已满');
      return;
    }
    this.inventory.remove(itemId, 1);
    this.ui.refreshHotbar();
    this.ui.flash('吃下 ' + itemName(itemId));
  }

  _placeBlock(itemId) {
    const r = this.raycast();
    if (!r) return;
    const px = r.hit.x + r.normal.x;
    const py = r.hit.y + r.normal.y;
    const pz = r.hit.z + r.normal.z;

    // Don't place into a non-air block or inside the player.
    if (this.world.getBlock(px, py, pz) !== BLOCK.AIR) return;
    if (this.player.intersectsBlock(px, py, pz)) return;

    const blockId = blockOf(itemId);
    if (blockId == null) return;

    this.world.setBlock(px, py, pz, blockId);
    this.inventory.remove(itemId, 1);
    this.player.addExhaustion(PLACE_EXHAUSTION);
    this.ui.refreshHotbar();
  }
}
