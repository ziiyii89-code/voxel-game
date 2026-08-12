// Entry point: renderer, scene, lighting, and a small mode state machine that
// switches between the free-play sandbox world and the 跑酷迷宫 (parkour + maze)
// course. Owns the main loop, survival ticking (sandbox), course logic
// (timer / checkpoints / hazards / finish), and periodic auto-save (sandbox).
import * as THREE from 'three';
import { World } from './world.js';
import { Player, EYE_HEIGHT } from './player.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { Inventory } from './inventory.js';
import { ITEM } from './items.js';
import { isLava, isWater } from './blocks.js';
import { generateCourse } from './course.js';
import {
  loadSave, writeSave, clearSave, buildSaveData,
  loadMode, saveMode, loadBest, saveBest,
} from './storage.js';

const DAY_LENGTH = 180; // seconds for a full day/night cycle (sandbox)
const STARTING_BREAD = 3;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.id = 'gameCanvas';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ';
scene.fog = new THREE.Fog(0x87ceeb, 40, 16 * 8);

const ambient = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x4a4030, 0.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
scene.add(sun);
scene.add(sun.target);

// Targeted-block highlight (sandbox only).
const highlightGeo = new THREE.BoxGeometry(1.002, 1.002, 1.002);
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(highlightGeo),
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5 })
);
highlight.visible = false;
scene.add(highlight);

// --- shared state -----------------------------------------------------------

const inventory = new Inventory();
const ui = new UI(inventory);

let world = null;
let player = null;
let dayTime = 0.28;
let gameMode = 'sandbox';
let course = null;
let courseState = null;
let controls = null;
const courseLights = [];

function syncControls() {
  if (!controls) return;
  controls.player = player;
  controls.world = world;
  controls.inventory = inventory;
  controls.courseMode = gameMode === 'course';
  controls.course = course;
  controls.courseState = courseState;
}

function primeChunks() {
  world.update(player.position.x, player.position.z);
  world.processMeshQueue(256);
}

function disposeWorld() {
  if (world) world.clearAll();
  removeCourseLights();
}

// --- sandbox mode -----------------------------------------------------------

function startSandbox() {
  disposeWorld();
  const s = loadSave();
  world = new World(scene, s && s.seed ? s.seed : 1337);
  world.mode = 'sandbox';
  world.renderDistance = 6;
  if (s && s.edits) world.loadEdits(s.edits);

  inventory.clear();
  if (s && s.inventory) inventory.loadObject(s.inventory);
  if (s && s.hotbar) ui.setHotbar(s.hotbar, s.selected || 0);
  else { ui.setHotbar(new Array(9).fill(null), 0); inventory.add(ITEM.BREAD, STARTING_BREAD); }

  if (s && s.player) {
    const sp = s.player;
    player = new Player(sp.x, sp.y, sp.z);
    player.yaw = sp.yaw || 0;
    player.pitch = sp.pitch || 0;
    player.flying = !!sp.flying;
    if (typeof sp.health === 'number') player.health = sp.health;
    if (typeof sp.hunger === 'number') player.hunger = sp.hunger;
  } else {
    const sh = world.surfaceHeight(8, 8);
    player = new Player(8.5, sh + 2, 8.5);
  }
  player.fallDamageEnabled = true;

  dayTime = s && typeof s.dayTime === 'number' ? s.dayTime : 0.28;
  course = null;
  courseState = null;
  ui.setCourseHud(false);
  syncControls();
  primeChunks();
}

// --- course mode ------------------------------------------------------------

function startCourse() {
  disposeWorld();
  course = generateCourse(12345);

  console.log('[course] verification:', course.verify);
  if (!course.verify.mazeSolvable) ui.showError('迷宫不可解 / maze not solvable');
  if (!course.verify.allJumpsOk) ui.showError('存在不可能的跳跃 / impossible jump in course');

  world = new World(scene, 1);
  world.setCourse(course);
  world.renderDistance = 6;

  inventory.clear();
  ui.setHotbar(new Array(9).fill(null), 0);

  player = new Player(course.spawn.x, course.spawn.y, course.spawn.z);
  player.fallDamageEnabled = false;
  dayTime = 0.30; // fixed daytime

  courseState = { started: false, elapsed: 0, currentCheckpoint: 0, finished: false };
  addCourseLights();
  ui.setCourseHud(true);
  ui.updateCourseTimer(0);
  ui.setCheckpointText(0, course.checkpoints.length - 1);
  syncControls();
  primeChunks();
}

function addCourseLights() {
  removeCourseLights();
  // Cap the number of real point lights for performance (Lambert loops all
  // lights per fragment); the glowstone/lamp block textures carry the rest.
  const MAX_LIGHTS = 16;
  const list = course.lights.slice(0, MAX_LIGHTS);
  for (const l of list) {
    const light = new THREE.PointLight(0xffd9a0, 0.9, 22, 1.6);
    light.position.set(l.x + 0.5, l.y + 0.5, l.z + 0.5);
    scene.add(light);
    courseLights.push(light);
  }
}

function removeCourseLights() {
  for (const l of courseLights) scene.remove(l);
  courseLights.length = 0;
}

// --- mode switching ---------------------------------------------------------

function switchGameMode(m) {
  if (m === gameMode && world) return;
  gameMode = m;
  saveMode(m);
  updateModeButtons();
  if (m === 'course') startCourse();
  else startSandbox();
}

function updateModeButtons() {
  const sb = document.getElementById('modeSandbox');
  const cb = document.getElementById('modeCourse');
  if (sb) sb.classList.toggle('selected', gameMode === 'sandbox');
  if (cb) cb.classList.toggle('selected', gameMode === 'course');
}

// --- course helpers ---------------------------------------------------------

function inRegion(r) {
  const p = player.position;
  return p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ && p.y >= r.minY - 1.2 && p.y <= r.maxY + 1.2;
}

function playerInHazard() {
  const a = player.getAABB();
  for (let x = Math.floor(a.minX); x <= Math.floor(a.maxX); x++)
    for (let y = Math.floor(a.minY); y <= Math.floor(a.maxY); y++)
      for (let z = Math.floor(a.minZ); z <= Math.floor(a.maxZ); z++) {
        const b = world.getBlock(x, y, z);
        if (isLava(b) || isWater(b)) return true; // lava or deep water = death
      }
  return false;
}

function respawnCheckpoint() {
  const cp = course.checkpoints[courseState.currentCheckpoint];
  player.position = { x: cp.x, y: cp.y, z: cp.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  ui.flash('重生 · 检查点 ' + courseState.currentCheckpoint);
}

function courseTick(dt) {
  const cs = courseState;
  const inp = controls.input;

  if (!cs.started) {
    if (inp.forward || inp.back || inp.left || inp.right || inp.jump) cs.started = true;
  } else if (!cs.finished) {
    cs.elapsed += dt;
  }
  ui.updateCourseTimer(cs.elapsed);

  // Hazards: void fall, lava, or deep water -> respawn at last checkpoint.
  if (player.position.y < course.voidY || playerInHazard()) {
    respawnCheckpoint();
    return;
  }

  // Advance checkpoints.
  for (let i = cs.currentCheckpoint + 1; i < course.checkpoints.length; i++) {
    const r = course.checkpointRegions[i];
    if (r && inRegion(r)) {
      cs.currentCheckpoint = i;
      ui.checkpointToast();
      ui.setCheckpointText(i, course.checkpoints.length - 1);
      break;
    }
  }

  // Finish.
  if (!cs.finished && inRegion(course.finish.region)) {
    cs.finished = true;
    const prevBest = loadBest();
    const isBest = prevBest == null || cs.elapsed < prevBest;
    if (isBest) saveBest(cs.elapsed);
    ui.setWinText(cs.elapsed, loadBest(), isBest);
    controls.winCourse();
  }
}

function restartCourse() {
  courseState = { started: false, elapsed: 0, currentCheckpoint: 0, finished: false };
  player.position = { x: course.spawn.x, y: course.spawn.y, z: course.spawn.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.yaw = 0; player.pitch = 0;
  ui.updateCourseTimer(0);
  ui.setCheckpointText(0, course.checkpoints.length - 1);
  syncControls();
  controls.beginPlay();
}

// --- reset / hooks ----------------------------------------------------------

function doReset() {
  if (gameMode === 'course') { restartCourse(); return; }
  clearSave();
  world.clearAll();
  inventory.clear();
  inventory.add(ITEM.BREAD, STARTING_BREAD);
  ui.setHotbar(new Array(9).fill(null), 0);
  ui.autoAssign(ITEM.BREAD);
  ui.refreshHotbar();
  dayTime = 0.28;
  const sh = world.surfaceHeight(8, 8);
  player.position = { x: 8.5, y: sh + 2, z: 8.5 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.yaw = 0; player.pitch = 0;
  player.flying = false;
  player.resetStats();
  controls.dead = false;
  controls.inventoryOpen = false;
  primeChunks();
  ui.flash('世界已重置');
}

function onCourseRestart() { restartCourse(); }
function onCourseMenu() { ui.setMode('start'); }

// --- init -------------------------------------------------------------------

gameMode = loadMode();
if (gameMode === 'course') startCourse(); else startSandbox();

controls = new Controls(camera, player, world, renderer.domElement, ui, inventory, {
  onReset: doReset, onCourseRestart, onCourseMenu,
});
syncControls();
updateModeButtons();

const modeSandboxBtn = document.getElementById('modeSandbox');
if (modeSandboxBtn) modeSandboxBtn.addEventListener('click', () => switchGameMode('sandbox'));
const modeCourseBtn = document.getElementById('modeCourse');
if (modeCourseBtn) modeCourseBtn.addEventListener('click', () => switchGameMode('course'));

// --- day/night --------------------------------------------------------------

const tmpColor = new THREE.Color();
const dayColor = new THREE.Color(0x87ceeb);
const nightColor = new THREE.Color(0x0a0e1a);
const sunsetColor = new THREE.Color(0xff8c42);

function updateDayNight() {
  const angle = dayTime * Math.PI * 2;
  const elev = Math.sin(angle);
  const cosA = Math.cos(angle);
  const px = player.position.x, py = player.position.y, pz = player.position.z;
  sun.position.set(px + cosA * 120, py + elev * 120, pz + 60);
  sun.target.position.set(px, py, pz);

  const brightness = Math.max(0, Math.min(1, (elev + 0.2) / 0.6));
  sun.intensity = Math.max(0, elev) * 0.9 + 0.05;
  // Course mode keeps a higher ambient floor so the large map stays navigable
  // at night (aided by lamp/glowstone point lights).
  const ambientFloor = gameMode === 'course' ? 0.4 : 0.18;
  const hemiFloor = gameMode === 'course' ? 0.4 : 0.2;
  ambient.intensity = ambientFloor + brightness * 0.4;
  hemi.intensity = hemiFloor + brightness * 0.5;

  tmpColor.copy(nightColor).lerp(dayColor, brightness);
  const horizon = 1 - Math.min(1, Math.abs(elev) / 0.25);
  if (horizon > 0 && elev > -0.25) tmpColor.lerp(sunsetColor, horizon * 0.5);
  scene.background = tmpColor.clone();
  if (scene.fog) scene.fog.color.copy(tmpColor);
}

// --- save (sandbox only) ----------------------------------------------------

function save_() {
  if (gameMode !== 'sandbox' || !world) return;
  writeSave(buildSaveData(world, player, dayTime, inventory, ui));
  world.dirty = false;
}
setInterval(save_, 10000);
window.addEventListener('beforeunload', save_);
document.addEventListener('visibilitychange', () => { if (document.hidden) save_(); });

// --- resize -----------------------------------------------------------------

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- main loop --------------------------------------------------------------

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  let dt = clock.getDelta();
  if (dt > 0.1) dt = 0.1;

  const playing = controls.locked && !controls.inventoryOpen && !controls.dead && !controls.won;

  if (playing) {
    dayTime = (dayTime + dt / DAY_LENGTH) % 1; // day/night runs in both modes
    if (gameMode === 'sandbox') {
      player.update(dt, world, controls.input);
      player.survivalTick(dt, controls.input);
      if (player.lastFallDamage > 0) ui.flash('摔伤 -' + player.lastFallDamage);
      if (player.health <= 0) controls.die();
    } else {
      player.update(dt, world, controls.input);
      courseTick(dt);
    }
  }

  camera.position.set(player.position.x, player.position.y + EYE_HEIGHT, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

  world.update(player.position.x, player.position.z);
  world.processMeshQueue(2);

  if (playing && gameMode === 'sandbox') {
    const r = controls.raycast();
    if (r) {
      highlight.position.set(r.hit.x + 0.5, r.hit.y + 0.5, r.hit.z + 0.5);
      highlight.visible = true;
    } else {
      highlight.visible = false;
    }
  } else {
    highlight.visible = false;
  }

  updateDayNight();
  if (gameMode === 'sandbox') ui.updateStats(player.health, player.hunger);
  ui.updateFps(dt);
  renderer.render(scene, camera);
}

// Debug handle (harmless in normal play; used by tests / tuning).
window.__game = {
  get player() { return player; },
  get world() { return world; },
  get inventory() { return inventory; },
  get course() { return course; },
  get courseState() { return courseState; },
  get gameMode() { return gameMode; },
  ui, controls,
  switchGameMode,
  getDayTime: () => dayTime,
};

animate();
