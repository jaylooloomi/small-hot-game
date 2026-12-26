import * as THREE from 'three';
import { CELL, FOOD_TYPES, GRID, PALETTE, QUALITY } from './config.js';
import { Game } from './game.js';
import { gridToWorld } from './path.js';
import { World } from './world.js';
import { SnakeView } from './snake.js';
import { FoodView, ObstacleView } from './food.js';
import { FX } from './fx.js';
import { AudioEngine } from './audio.js';
import { CameraRig } from './camera.js';
import { UI } from './ui.js';

const canvas = document.getElementById('gl');
let initialQuality = window.innerWidth < 760 ? 'medium' : 'ultra';
try {
  const saved = JSON.parse(localStorage.getItem('serpent-apex-v1') || '{}');
  if (saved.quality && QUALITY[saved.quality]) initialQuality = saved.quality;
} catch { /* ignore */ }

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[initialQuality].pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = QUALITY[initialQuality].shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;

const cameraRig = new CameraRig(canvas);
const world = new World(renderer, initialQuality);
world.attachCamera(cameraRig.camera);

const snakeViews = [
  new SnakeView(world.scene, QUALITY[initialQuality].shadows, {
    base: PALETTE.cyan, tail: 0x2368ff, shell: 0x1f3b5c, emissive: 0x0c6298,
  }),
  new SnakeView(world.scene, QUALITY[initialQuality].shadows, {
    base: PALETTE.magenta, tail: 0xa13aff, shell: 0x3a1c4a, emissive: 0x7a1a68,
  }),
];
const foodViews = [new FoodView(world.scene), new FoodView(world.scene)];
const obstacleView = new ObstacleView(world.scene);
const fx = new FX(world.scene, QUALITY[initialQuality].particles);
const audio = new AudioEngine();

const PLAYER_TINT = [PALETTE.cyan, PALETTE.magenta];
const PLAYER_PAN = [-0.45, 0.45];

let runId = 0;
let game;

function worldPos(coord) {
  return gridToWorld(coord.x, coord.z, GRID, CELL);
}

const ui = new UI({
  onStart: (mode, diff, versus) => startRun(mode, diff, versus),
  onRestart: () => startRun(ui.mode, ui.diff, ui.versus),
  onResume: () => resumeRun(),
  onMenu: () => goMenu(),
  onPauseToggle: () => togglePause(),
  onQuality: (q) => world.applyQuality(q),
  onAudioToggle: () => toggleAudio(),
  onCameraToggle: () => cycleCamera(),
  onPlayerMode: (v) => {
    if (game.status === 'menu') {
      game.versus = v;
      game.reset();
      snakeViews[1].group.visible = v;
    }
  },
  onDirection: (d, id) => game.queueDirection(d, id),
  onBoost: (b, id) => game.setBoost(b, id),
  onUI: () => { audio.unlock(); audio.playUI(); },
});

game = new Game(onGameEvent);
window.__APEX__ = { game, world, ui, cameraRig, snakeViews };

function onGameEvent(type, data = {}) {
  const id = data.playerId ?? 0;
  const pan = game.versus ? PLAYER_PAN[id] : 0;
  switch (type) {
    case 'start':
      world.setMode(data.mode);
      world.triggerPulse(PALETTE.cyan);
      fx.shockwave(new THREE.Vector3(0, 0, 0), PALETTE.cyan, 4.5, 0.7);
      snakeViews[1].group.visible = data.versus;
      if (data.versus) ui.toast('VERSUS DUEL · LAST SNAKE STANDING', 1900);
      break;

    case 'turn':
      audio.playTurn();
      break;

    case 'eat': {
      const p = worldPos(data.position);
      const def = FOOD_TYPES[data.food.type];
      const col = new THREE.Color(def.color);
      snakeViews[id].triggerEat();
      fx.emit(new THREE.Vector3(p.x, CELL * 0.6, p.z), col, data.food.type === 'energy' ? 46 : 90, {
        speed: data.food.type === 'energy' ? 4.2 : 6.5,
        up: 4.2,
        size: 0.28,
        life: 0.9,
        spread: 0.35,
      });
      fx.emit(new THREE.Vector3(p.x, CELL * 0.35, p.z), 0xffffff, 14, { speed: 2.5, up: 2.0, size: 0.16, life: 0.45 });
      fx.shockwave(p, def.color, data.food.type === 'energy' ? 3.6 : 5.4, 0.62);
      fx.popup(p, (game.versus ? `P${id + 1} +` : '+') + data.gained, '#' + col.getHexString(), data.food.type === 'energy' ? 1 : 1.28);
      world.triggerPulse(def.color);
      world.shake = Math.min(0.6, world.shake + (data.food.type === 'energy' ? 0.12 : 0.28));
      audio.playEat(data.combo, data.food.type, pan);
      if (data.contested) ui.toast('CONTESTED · SPLIT POINTS');
      else if (data.combo >= 3) ui.toast((game.versus ? `P${id + 1} · ` : '') + `CHAIN ×${(1 + (data.combo - 1) * 0.25).toFixed(2)}`);
      else if (data.food.type === 'surge') ui.toast('SURGE ORB · ENERGY FULL');
      else if (data.food.type === 'prism') ui.toast('PRISM CORE · OVERCLOCK');
      break;
    }

    case 'foodSpawn':
      audio.playSpawn();
      break;

    case 'boostStart':
      audio.playBoostStart();
      if (game.versus) ui.toast(`P${id + 1} OVERDRIVE`, 800);
      else ui.toast('OVERDRIVE ENGAGED', 900);
      break;

    case 'boostEnd':
      audio.playBoostEnd();
      break;

    case 'obstacleSpawn':
      audio.playHazard();
      ui.toast('⚠ CRYSTAL HAZARD DETECTED', 1500);
      for (const o of data) {
        const p = worldPos(o);
        fx.emit(new THREE.Vector3(p.x, 0.2, p.z), 0xff5a3c, 24, { speed: 2.2, up: 2.6, size: 0.2, life: 0.7, spread: 0.8 });
        fx.shockwave(p, 0xff5a3c, 2.8, 0.55);
      }
      break;

    case 'playerDeath': {
      const p = worldPos(data.at || game.players[id].cells[0]);
      const tint = PLAYER_TINT[id];
      snakeViews[id].triggerDeath();
      fx.emit(new THREE.Vector3(p.x, CELL * 0.4, p.z), tint, 90, { speed: 6.5, up: 5, size: 0.3, life: 1.1, spread: 0.5 });
      fx.shockwave(p, tint, 5.5, 0.7);
      if (game.versus) {
        const causeText = { wall: 'HIT THE PERIMETER', self: 'SELF-COLLISION', rival: 'CUT OFF BY RIVAL', hazard: 'CRYSTAL IMPACT', headOn: 'HEAD-ON COLLISION' };
        ui.toast(`P${id + 1} ELIMINATED · ${causeText[data.cause] || 'DOWN'}`, 1400);
      }
      break;
    }

    case 'death': {
      const winnerColor = data.versus
        ? (data.winner === 'draw' ? PALETTE.gold : PLAYER_TINT[data.winner])
        : 0xff3a5c;
      audio.playDeath(0);
      world.triggerImpact(winnerColor, 0.8);
      if (!data.versus) {
        const p = worldPos(data.at || game.players[0].cells[0]);
        fx.emit(new THREE.Vector3(p.x, CELL * 0.4, p.z), 0xff3a5c, 130, { speed: 7.5, up: 6, size: 0.34, life: 1.25, spread: 0.6 });
        fx.emit(new THREE.Vector3(p.x, CELL * 0.4, p.z), PALETTE.cyan, 60, { speed: 5.5, up: 4, size: 0.22, life: 0.95, spread: 0.5 });
        fx.shockwave(p, 0xff3a5c, 6, 0.7);
      } else {
        const survivor = typeof data.winner === 'number' ? game.players[data.winner] : null;
        const center = survivor ? snakeViews[survivor.id].headPos : new THREE.Vector3();
        fx.shockwave(center, winnerColor, 7.5, 0.85);
        fx.emit(new THREE.Vector3(center.x, 1.0, center.z), winnerColor, 110, { speed: 6.2, up: 5.5, size: 0.3, life: 1.2, spread: 0.5 });
      }
      const token = ++runId;
      setTimeout(() => {
        if (token === runId && game.status === 'over') ui.showOver(game);
      }, 620);
      break;
    }
  }
}

function startRun(mode, diff, versus) {
  runId++;
  audio.unlock();
  audio.startAmbient();
  audio.playUI();
  for (const v of snakeViews) v.reset();
  obstacleView.clear();
  fx.clear();
  game.start(mode, diff, versus);
  ui.showPlaying();
}

function goMenu() {
  runId++;
  game.versus = ui.versus;
  game.reset();
  for (const v of snakeViews) v.reset();
  obstacleView.clear();
  fx.clear();
  for (const fv of foodViews) fv.update(0, null);
  world.setMode('classic');
  snakeViews[1].group.visible = ui.versus;
  ui.showMenu();
}

function togglePause() {
  if (game.status === 'playing') {
    game.pause();
    ui.showPause();
    audio.playUI();
  } else if (game.status === 'paused') {
    resumeRun();
  }
}

function resumeRun() {
  if (game.status !== 'paused') return;
  audio.unlock();
  game.resume();
  ui.hidePause();
  audio.playUI();
}

function toggleAudio() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  ui.setMuted(audio.muted);
}

function cycleCamera() {
  const mode = cameraRig.cycleMode();
  ui.setCamera(mode);
  audio.unlock();
  audio.playUI();
  ui.toast('CAMERA · ' + mode.toUpperCase(), 900);
}

ui.setCamera(cameraRig.mode);
ui.setMuted(false);
ui.showMenu();
snakeViews[1].group.visible = ui.versus;

const KEY_DIR = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const P1_KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
const P2_KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

window.addEventListener('keydown', (e) => {
  if (KEY_DIR[e.code]) {
    e.preventDefault();
    audio.unlock();
    if (game.versus) {
      if (P1_KEYS[e.code]) game.queueDirection(P1_KEYS[e.code], 0);
      else if (P2_KEYS[e.code]) game.queueDirection(P2_KEYS[e.code], 1);
    } else {
      game.queueDirection(KEY_DIR[e.code], 0);
    }
    return;
  }
  if (e.code === 'ShiftLeft' || e.code === 'KeyQ') {
    e.preventDefault();
    audio.unlock();
    game.setBoost(true, 0);
  } else if (e.code === 'ShiftRight' || e.code === 'Space' || e.code === 'ControlRight' || e.code === 'Slash') {
    e.preventDefault();
    audio.unlock();
    game.setBoost(true, game.versus ? 1 : 0);
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    e.preventDefault();
    togglePause();
  } else if (e.code === 'KeyC') {
    cycleCamera();
  } else if (e.code === 'KeyM') {
    toggleAudio();
  } else if (e.code === 'Enter') {
    e.preventDefault();
    if (game.status === 'menu' || game.status === 'over') startRun(ui.mode, ui.diff, ui.versus);
    else if (game.status === 'paused') resumeRun();
  } else if (e.code === 'KeyR' && game.status !== 'menu') {
    startRun(ui.mode, ui.diff, ui.versus);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ShiftLeft' || e.code === 'KeyQ') game.setBoost(false, 0);
  if (e.code === 'ShiftRight' || e.code === 'Space' || e.code === 'ControlRight' || e.code === 'Slash') game.setBoost(false, game.versus ? 1 : 0);
});

window.addEventListener('blur', () => {
  for (let i = 0; i < 2; i++) game.setBoost(false, i);
  if (game.status === 'playing') {
    game.pause();
    ui.showPause();
  }
});

let touchStart = null;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length) touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (!touchStart || !e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - touchStart.x;
  const dy = e.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) < 24) return;
  game.queueDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), 0);
}, { passive: true });

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  cameraRig.resize(w, h);
  world.resize(w, h);
});

const headInfos = [null, null];
let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  game.update(dt);
  for (let i = 0; i < 2; i++) foodViews[i].update(dt, game.foods[i] || null);
  obstacleView.update(dt, game.obstacles);

  const headPositions = [];
  for (let i = 0; i < game.players.length; i++) {
    const player = game.players[i];
    const view = snakeViews[i];
    view.group.visible = true;
    const pos = view.update(dt, player, game.foods, game.mode.wrap, game.status);
    headPositions.push(pos);
    headInfos[i] = {
      pos,
      color: i === 0 ? PALETTE.cyan : PALETTE.magenta,
      boosting: player.boosting,
      alive: player.alive,
    };

    if (game.status === 'playing' && player.boosting && Math.random() < 0.85) {
      const back = view.headForward.clone().negate();
      fx.trail(pos, player.overclockTimer > 0 ? PALETTE.magenta : PLAYER_TINT[i], back);
    }
  }
  for (let i = game.players.length; i < 2; i++) {
    headInfos[i] = null;
    if (game.status !== 'menu') snakeViews[i].group.visible = false;
  }

  fx.update(dt);
  world.update(dt, game, headInfos);
  cameraRig.update(dt, game, headPositions, world.time, world.shake);
  ui.update(game, dt);
  world.render();
}
requestAnimationFrame(animate);
