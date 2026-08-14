// Entry point: renderer, scene, lighting, and the 跑酷迷宫 loop
// (timer / checkpoints / lava health / finish).
import * as THREE from 'three';
import { World } from './world.js';
import { Player, EYE_HEIGHT } from './player.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { Inventory } from './inventory.js';
import { generateCourse } from './course.js';
import { loadBest, saveBest } from './storage.js';

const DAY_LENGTH = 180;
const COURSE_HP = 3;
const LAVA_MAX_STRIKES = 3;
const LAVA_HEAL_SEC = 120;
const LAVA_SAFE_RESET = 1.5;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.id = 'gameCanvas';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ';
scene.fog = new THREE.Fog(0x87ceeb, 70, 220);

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
let dayTime = 0.30;
let course = null;
let courseState = null;
let controls = null;
const courseLights = [];

function syncControls() {
  if (!controls) return;
  controls.player = player;
  controls.world = world;
  controls.inventory = inventory;
  controls.courseMode = true;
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

// --- course mode ------------------------------------------------------------

function freshCourseState() {
  return {
    started: false,
    elapsed: 0,
    currentCheckpoint: 0,
    finished: false,
    lavaStrikes: 0,
    inLavaPrev: false,
    safeTimer: 0,
    healClock: 0,
    healAt: [],
  };
}

function startCourse() {
  disposeWorld();
  course = generateCourse(12345);

  console.log('[course] verification:', course.verify);
  if (!course.verify.mazeSolvable) ui.showError('迷宫不可解 / maze not solvable');
  if (!course.verify.allJumpsOk) ui.showError('存在不可能的跳跃 / impossible jump in course');
  if (!course.verify.voxelPathOk) ui.showError('体素路径不通 / voxel path spawn→finish failed');

  world = new World(scene, 1);
  world.setCourse(course);
  world.renderDistance = 6;

  inventory.clear();
  ui.setHotbar(new Array(9).fill(null), 0);

  player = new Player(course.spawn.x, course.spawn.y, course.spawn.z);
  player.yaw = course.spawnYaw != null ? course.spawnYaw : -Math.PI / 2;
  player.fallDamageEnabled = false;
  player.health = COURSE_HP;
  player.flying = false;
  dayTime = 0.30;

  courseState = freshCourseState();
  addCourseLights();
  ui.setCourseHud(true);
  ui.updateCourseTimer(0);
  ui.setCheckpointText(0, course.checkpoints.length - 1, course.checkpoints[0] && course.checkpoints[0].name);
  ui.updateCourseVitals(player.health, COURSE_HP, 0, LAVA_MAX_STRIKES);
  syncControls();
  primeChunks();
}

function addCourseLights() {
  removeCourseLights();
  // Cap the number of real point lights for performance (Lambert loops all
  // lights per fragment); the glowstone/lamp block textures carry the rest.
  const MAX_LIGHTS = 28;
  const list = [...course.lights].sort((a, b) => (b.prio || 0) - (a.prio || 0)).slice(0, MAX_LIGHTS);
  for (const l of list) {
    const light = new THREE.PointLight(l.color || 0xffd9a0, l.intensity || 0.9, l.distance || 24, 1.6);
    light.position.set(l.x + 0.5, l.y + 0.5, l.z + 0.5);
    scene.add(light);
    courseLights.push(light);
  }
}

function removeCourseLights() {
  for (const l of courseLights) scene.remove(l);
  courseLights.length = 0;
}

// --- course helpers ---------------------------------------------------------

function inRegion(r) {
  const p = player.position;
  return p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ && p.y >= r.minY - 1.2 && p.y <= r.maxY + 1.2;
}

function respawnCheckpoint() {
  const cp = course.checkpoints[courseState.currentCheckpoint];
  player.position = { x: cp.x, y: cp.y, z: cp.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  courseState.inLavaPrev = false;
  ui.flash('重生 · 检查点 ' + courseState.currentCheckpoint);
}

function applyLavaHit() {
  const cs = courseState;
  cs.lavaStrikes += 1;
  player.health = Math.max(0, player.health - 1);
  cs.healAt.push(cs.healClock + LAVA_HEAL_SEC);
  cs.safeTimer = 0;
  ui.flash('岩浆灼伤 · ' + cs.lavaStrikes + '/' + LAVA_MAX_STRIKES);
  ui.updateCourseVitals(player.health, COURSE_HP, cs.lavaStrikes, LAVA_MAX_STRIKES);
  if (cs.lavaStrikes >= LAVA_MAX_STRIKES) {
    ui.flash('连续掉入岩浆三次 · 重新开始');
    restartCourse();
    return true;
  }
  return false;
}

function tickLavaHeals(dt) {
  const cs = courseState;
  cs.healClock += dt;
  let healed = false;
  while (cs.healAt.length && cs.healClock >= cs.healAt[0]) {
    cs.healAt.shift();
    if (player.health < COURSE_HP) {
      player.health += 1;
      healed = true;
    }
  }
  if (healed) {
    ui.flash('生命恢复');
    ui.updateCourseVitals(player.health, COURSE_HP, cs.lavaStrikes, LAVA_MAX_STRIKES);
  }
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

  // Void still fails the current attempt; water never restarts.
  if (player.position.y < course.voidY) {
    respawnCheckpoint();
    return;
  }

  tickLavaHeals(dt);

  const inLava = !!player.inLava;
  if (inLava && !cs.inLavaPrev) {
    if (applyLavaHit()) return;
  }
  cs.inLavaPrev = inLava;

  // Consecutive lava count resets after standing safely on solid ground.
  if (!inLava && player.onGround && !player.inWater) {
    cs.safeTimer += dt;
    if (cs.safeTimer >= LAVA_SAFE_RESET && cs.lavaStrikes > 0) {
      cs.lavaStrikes = 0;
      ui.updateCourseVitals(player.health, COURSE_HP, 0, LAVA_MAX_STRIKES);
    }
  } else if (inLava) {
    cs.safeTimer = 0;
  }

  // Advance checkpoints.
  for (let i = cs.currentCheckpoint + 1; i < course.checkpoints.length; i++) {
    const r = course.checkpointRegions[i];
    if (r && inRegion(r)) {
      cs.currentCheckpoint = i;
      ui.checkpointToast();
      ui.setCheckpointText(i, course.checkpoints.length - 1, course.checkpoints[i] && course.checkpoints[i].name);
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
  courseState = freshCourseState();
  player.position = { x: course.spawn.x, y: course.spawn.y, z: course.spawn.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.yaw = course.spawnYaw != null ? course.spawnYaw : -Math.PI / 2;
  player.pitch = 0;
  player.health = COURSE_HP;
  player.flying = false;
  ui.updateCourseTimer(0);
  ui.setCheckpointText(0, course.checkpoints.length - 1, course.checkpoints[0] && course.checkpoints[0].name);
  ui.updateCourseVitals(COURSE_HP, COURSE_HP, 0, LAVA_MAX_STRIKES);
  syncControls();
  controls.beginPlay();
}

// --- reset / hooks ----------------------------------------------------------

function doReset() {
  restartCourse();
}

function onCourseRestart() { restartCourse(); }
function onCourseMenu() { ui.setMode('start'); }

// --- init -------------------------------------------------------------------

startCourse();

controls = new Controls(camera, player, world, renderer.domElement, ui, inventory, {
  onReset: doReset, onCourseRestart, onCourseMenu,
});
syncControls();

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
  const ambientFloor = 0.4;
  const hemiFloor = 0.4;
  ambient.intensity = ambientFloor + brightness * 0.4;
  hemi.intensity = hemiFloor + brightness * 0.5;

  tmpColor.copy(nightColor).lerp(dayColor, brightness);
  const horizon = 1 - Math.min(1, Math.abs(elev) / 0.25);
  if (horizon > 0 && elev > -0.25) tmpColor.lerp(sunsetColor, horizon * 0.5);
  scene.background = tmpColor.clone();
  if (scene.fog) scene.fog.color.copy(tmpColor);
}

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
    dayTime = (dayTime + dt / DAY_LENGTH) % 1;
    player.update(dt, world, controls.input);
    courseTick(dt);
  }

  camera.position.set(player.position.x, player.position.y + EYE_HEIGHT, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');

  world.update(player.position.x, player.position.z);
  world.processMeshQueue(2);
  highlight.visible = false;

  updateDayNight();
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
  ui, controls,
  getDayTime: () => dayTime,
  skipHeal(sec = 120) {
    if (!courseState || !player) return;
    courseState.healClock += sec;
    while (courseState.healAt.length && courseState.healClock >= courseState.healAt[0]) {
      courseState.healAt.shift();
      if (player.health < COURSE_HP) player.health += 1;
    }
    ui.updateCourseVitals(player.health, COURSE_HP, courseState.lavaStrikes, LAVA_MAX_STRIKES);
  },
};

animate();
