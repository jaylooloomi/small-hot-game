import * as THREE from 'three';
import { CELL, FOOD_TYPES, GRID, PALETTE, QUALITY } from './config.js';
import { BOT_DIFFICULTY } from './ai.js';
import { Game } from './game.js';
import { gridToWorld } from './path.js';
import { World } from './world.js';
import { SnakeView } from './snake.js';
import { FoodField, ObstacleView } from './food.js';
import { FX } from './fx.js';
import { AudioEngine } from './audio.js';
import { CameraRig } from './camera.js';
import { UI } from './ui.js';

const canvas = document.getElementById('gl');
const initialQuality = window.innerWidth < 760 ? 'performance' : 'medium';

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
    base: 0x2ef4ff,
    tail: 0x008cff,
    shell: 0x0e3454,
    emissive: 0x0c6298,
    boostBase: 0x98ffff,
    boostTail: 0x16b8ff,
    prismBase: 0x6dffea,
    prismTail: 0x00d4ff,
    eye: 0xb6fbff,
  }),
  new SnakeView(world.scene, QUALITY[initialQuality].shadows, {
    base: 0xff2e97,
    tail: 0xff1e56,
    shell: 0x4d1030,
    emissive: 0x94104d,
    boostBase: 0xff8ad4,
    boostTail: 0xff2b78,
    prismBase: 0xff62c2,
    prismTail: 0xff1c68,
    eye: 0xffd4eb,
  }),
];
const foodField = new FoodField(world.scene, 24);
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

let autoQuality = true;
const ui = new UI({
  onStart: (mode, diff, versus, botDiff) => startRun(mode, diff, versus, botDiff),
  onRestart: () => startRun(ui.mode, ui.diff, ui.versus, ui.activeBotDiff),
  onResume: () => resumeRun(),
  onMenu: () => goMenu(),
  onPauseToggle: () => togglePause(),
  onQuality: (q, manual) => {
    autoQuality = !manual;
    world.applyQuality(q);
  },
  onAudioToggle: () => toggleAudio(),
  onCameraToggle: () => cycleCamera(),
  onPlayerMode: (v, botDiff) => {
    if (game.status === 'menu') {
      game.versus = v;
      game.botDiff = botDiff || null;
      game.reset();
      snakeViews[1].group.visible = v;
    }
  },
  onDirection: (d, id) => game.queueDirection(d, id),
  onBoost: (b, id) => game.setBoost(b, id),
  onBlade: (id) => { audio.unlock(); game.activateBlade(id); },
  onUI: () => { audio.unlock(); audio.playUI(); },
});

game = new Game(onGameEvent);
window.__APEX__ = { game, world, ui, cameraRig, snakeViews };

function playerName(id) {
  if (id === 0) return 'P1';
  return game.isBotMatch ? '電腦' : 'P2';
}

function onGameEvent(type, data = {}) {
  const id = data.playerId ?? 0;
  const pan = game.versus ? PLAYER_PAN[id] : 0;
  switch (type) {
    case 'start':
      world.setMode(data.mode);
      world.triggerPulse(PALETTE.cyan);
      fx.shockwave(new THREE.Vector3(0, 0, 0), PALETTE.cyan, 4.5, 0.7);
      snakeViews[1].group.visible = data.versus;
      if (data.botDiff) {
        const label = BOT_DIFFICULTY[data.botDiff]?.label || '中等';
        ui.toast(`1P vs 電腦（${label}）· 90 秒搶分決勝`, 2000);
      } else if (data.versus) {
        ui.toast('雙人搶分對戰 · 90 秒決勝', 1900);
      }
      break;

    case 'go':
      ui.toast('開始！', 900);
      audio.playUI();
      break;

    case 'tenSeconds':
      ui.toast('最後 10 秒！', 1800);
      audio.playHazard();
      break;

    case 'turn':
      audio.playTurn();
      break;

    case 'eat': {
      const p = worldPos(data.position);
      const def = FOOD_TYPES[data.food.type];
      const col = new THREE.Color(data.food.colorOverride ?? def.color);
      snakeViews[id].triggerEat();
      fx.emit(new THREE.Vector3(p.x, CELL * 0.6, p.z), col, data.food.type === 'energy' ? 46 : 90, {
        speed: data.food.type === 'energy' ? 4.2 : 6.5,
        up: 4.2,
        size: 0.28,
        life: 0.9,
        spread: 0.35,
      });
      fx.emit(new THREE.Vector3(p.x, CELL * 0.35, p.z), 0xffffff, 14, { speed: 2.5, up: 2.0, size: 0.16, life: 0.45 });
      fx.shockwave(p, col, data.food.type === 'energy' ? 3.6 : 5.4, 0.62);
      fx.popup(p, (game.versus ? `${playerName(id)} +` : '+') + data.gained, '#' + col.getHexString(), data.food.type === 'energy' ? 1 : 1.28);
      world.triggerPulse(def.color);
      world.shake = Math.min(0.6, world.shake + (data.food.type === 'energy' ? 0.12 : 0.28));
      audio.playEat(data.combo, data.food.type, pan);
      if (data.contested) ui.toast('同時搶到 · 分數均分');
      else if (data.combo >= 3) ui.toast((game.versus ? `${playerName(id)} · ` : '') + `連擊 ×${(1 + (data.combo - 1) * 0.25).toFixed(2)}`);
      else if (data.food.type === 'surge') ui.toast('能量湧動 · 能量全滿');
      else if (data.food.type === 'prism') ui.toast('稜鏡核心 · 超頻');
      else if (data.food.type === 'spin') ui.toast(`🌀 ${playerName(id)} 吃到反轉道具！整張桌子開始旋轉！`, 1500);
      break;
    }

    case 'tableSpinStart': {
      fx.shockwave(new THREE.Vector3(0, 0, 0), PALETTE.violet, 8.5, 0.9);
      fx.emit(new THREE.Vector3(0, 0.8, 0), PALETTE.violet, 110, { speed: 7.2, up: 4.8, size: 0.32, life: 1.0, spread: 1.2 });
      fx.popup(new THREE.Vector3(0, 0, 0), `🌀 翻桌 ${data.degrees}°!`, '#d39bff', 1.5);
      world.triggerImpact(PALETTE.violet, 0.65);
      audio.playTableSpin(data.degrees);
      break;
    }

    case 'tableSpinReact': {
      audio.playSpinReady();
      world.triggerPulse(PALETTE.violet);
      break;
    }

    case 'tableSpinResume': {
      audio.playUI();
      break;
    }

    case 'foodSpawn':
      audio.playSpawn();
      break;

    case 'boostStart':
      audio.playBoostStart();
      if (game.versus) ui.toast(`${playerName(id)} 超頻`, 800);
      else ui.toast('超頻啟動', 900);
      break;

    case 'boostEnd':
      audio.playBoostEnd();
      break;

    case 'bladeStart': {
      const p = worldPos(data.at || game.players[id].cells[0]);
      fx.shockwave(p, PALETTE.gold, 5.2, 0.55);
      fx.emit(new THREE.Vector3(p.x, CELL * 0.5, p.z), 0xfff0a6, 48, { speed: 5.5, up: 3.6, size: 0.28, life: 0.65 });
      world.triggerPulse(PALETTE.gold);
      audio.playBladeActivate(pan);
      ui.toast(game.versus ? `⚔ ${playerName(id)} 刀光開啟！衝過去斬斷對手！` : '⚔ 刀光開啟！可劈碎水晶障礙', 1600);
      break;
    }

    case 'bladeEnd':
      ui.toast(game.versus ? `${playerName(id)} 刀光結束` : '刀光結束', 800);
      break;

    case 'bladeSlash': {
      const p = worldPos(data.at);
      const attackerPan = game.versus ? PLAYER_PAN[data.attackerId] : 0;
      fx.slashArc(p, 0xffdf6b, 5.2);
      fx.shockwave(p, PALETTE.gold, 6.4, 0.72);
      fx.emit(new THREE.Vector3(p.x, CELL * 0.5, p.z), 0xfff0a6, 110, { speed: 7.8, up: 5.2, size: 0.34, life: 1.0, spread: 0.5 });
      fx.emit(new THREE.Vector3(p.x, CELL * 0.45, p.z), PLAYER_TINT[data.victimId], 55, { speed: 5.5, up: 4.2, size: 0.28, life: 0.9, spread: 0.6 });
      fx.popup(p, `⚔ 斬斷×${data.cutCount} +${data.attackerBonus}`, '#ffe066', 1.42);
      world.triggerImpact(PALETTE.gold, 0.75);
      audio.playBladeSlash(attackerPan);
      ui.toast(`⚔ ${playerName(data.attackerId)} 一刀斬斷 ${playerName(data.victimId)} ${data.cutCount} 節尾巴！斷尾爆成高分能量球！`, 2300);
      break;
    }

    case 'bladeHeadCut': {
      const p = worldPos(data.at);
      const attackerPan = game.versus ? PLAYER_PAN[data.attackerId] : 0;
      fx.slashArc(p, 0xfff0a6, 5.6);
      fx.shockwave(p, PALETTE.gold, 6.8, 0.75);
      fx.emit(new THREE.Vector3(p.x, CELL * 0.5, p.z), 0xfff0a6, 95, { speed: 7.5, up: 5.5, size: 0.32, life: 0.95 });
      fx.popup(p, `⚔ 正面破擊 +${data.bonus}`, '#ffe066', 1.38);
      world.triggerImpact(PALETTE.gold, 0.8);
      audio.playBladeSlash(attackerPan);
      ui.toast(`⚔ ${playerName(data.attackerId)} 刀光正面擊破 ${playerName(data.victimId)}！+${data.bonus} 分`, 2100);
      break;
    }

    case 'bladeClash': {
      const p = worldPos(data.at);
      fx.slashArc(p, 0xffffff, 5.8);
      fx.shockwave(p, 0xffffff, 7.2, 0.78);
      fx.emit(new THREE.Vector3(p.x, CELL * 0.5, p.z), 0xfff0a6, 120, { speed: 8.5, up: 5.8, size: 0.32, life: 0.9 });
      fx.popup(p, '⚔ 雙刀互拼！', '#ffffff', 1.45);
      world.triggerImpact(PALETTE.gold, 0.85);
      audio.playBladeClash();
      ui.toast('⚔ 雙刀光正面交鋒！雙方抵消毫髮無傷！', 2000);
      break;
    }

    case 'bladeBreakObstacle': {
      const p = worldPos(data.at);
      fx.slashArc(p, 0xff9a3c, 3.8);
      fx.emit(new THREE.Vector3(p.x, CELL * 0.4, p.z), 0xff8040, 60, { speed: 6.2, up: 4.5, size: 0.28, life: 0.8 });
      fx.popup(p, `⚔ 破障 +${data.gained}`, '#ffcb6b', 1.18);
      world.shake = Math.min(0.7, world.shake + 0.3);
      audio.playBladeSlash(pan);
      break;
    }

    case 'obstacleSpawn':
      audio.playHazard();
      ui.toast('⚠ 水晶障礙生成', 1500);
      for (const o of data) {
        const p = worldPos(o);
        fx.emit(new THREE.Vector3(p.x, 0.2, p.z), 0xff5a3c, 24, { speed: 2.2, up: 2.6, size: 0.2, life: 0.7, spread: 0.8 });
        fx.shockwave(p, 0xff5a3c, 2.8, 0.55);
      }
      break;

    case 'crash': {
      const p = worldPos(data.at);
      const tint = PLAYER_TINT[id];
      snakeViews[id].triggerDeath();
      fx.emit(new THREE.Vector3(p.x, CELL * 0.4, p.z), tint, 90, { speed: 6.5, up: 5, size: 0.3, life: 1.1, spread: 0.5 });
      fx.shockwave(p, tint, 5.5, 0.7);
      world.triggerImpact(tint, 0.6);
      audio.playDeath(pan);
      const causeText = {
        wall: '撞牆',
        self: '撞到自己',
        rival: '撞到對手',
        hazard: '撞上水晶',
        headOn: '正面對撞',
        slashedHead: '遭刀光正面擊破',
      };
      ui.toast(`${playerName(id)} ${causeText[data.cause] || '碰撞'} · −${data.penalty} 分 · 2 秒後重生`, 1800);
      break;
    }

    case 'respawn': {
      const p = worldPos(data.at);
      snakeViews[id].reset();
      fx.shockwave(p, PLAYER_TINT[id], 3.2, 0.55);
      audio.playSpawn();
      ui.toast(`${playerName(id)} 重生 · 短暫無敵`, 1000);
      break;
    }

    case 'matchEnd': {
      const winnerColor = data.winner === 'draw' ? PALETTE.gold : PLAYER_TINT[data.winner];
      audio.playDeath(0);
      world.triggerImpact(winnerColor, 0.7);
      fx.shockwave(new THREE.Vector3(0, 0, 0), winnerColor, 8, 0.9);
      const token = ++runId;
      setTimeout(() => {
        if (token === runId && game.status === 'over') ui.showOver(game);
      }, 450);
      break;
    }
  }
}

function clearActiveFocus() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function startRun(mode, diff, versus, botDiff = null) {
  clearActiveFocus();
  runId++;
  audio.unlock();
  audio.startAmbient();
  audio.playUI();
  for (const v of snakeViews) v.reset();
  obstacleView.clear();
  fx.clear();
  game.start(mode, diff, versus, botDiff);
  for (let i = 0; i < 2; i++) game.setBoost(false, i);
  ui.showPlaying();
}

function goMenu() {
  clearActiveFocus();
  runId++;
  game.versus = ui.versus;
  game.botDiff = ui.activeBotDiff;
  game.reset();
  for (const v of snakeViews) v.reset();
  obstacleView.clear();
  fx.clear();
  foodField.update(0, []);
  world.setMode('classic');
  snakeViews[1].group.visible = ui.versus;
  ui.showMenu();
}

function togglePause() {
  if (game.status === 'playing' || game.status === 'countdown') {
    for (let i = 0; i < 2; i++) game.setBoost(false, i);
    game.pause();
    ui.showPause();
    audio.playUI();
  } else if (game.status === 'paused') {
    resumeRun();
  }
}

function resumeRun() {
  clearActiveFocus();
  if (game.status !== 'paused') return;
  for (let i = 0; i < 2; i++) game.setBoost(false, i);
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
  const names = {
    dynamic: '2.5D 立體斜角',
    tactical: '高空戰術俯視',
    orbit: '自由 3D 環繞（可滑鼠拖曳旋轉）',
  };
  ui.toast('視角切換 · ' + (names[mode] || mode), 1200);
}

ui.setCamera(cameraRig.mode);
ui.setMuted(false);
game.versus = ui.versus;
game.botDiff = ui.activeBotDiff;
game.reset();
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
  const isTwoHuman = game.versus && !game.isBotMatch;
  if (KEY_DIR[e.code]) {
    e.preventDefault();
    audio.unlock();
    if (isTwoHuman) {
      if (P1_KEYS[e.code]) game.queueDirection(P1_KEYS[e.code], 0);
      else if (P2_KEYS[e.code]) game.queueDirection(P2_KEYS[e.code], 1);
    } else {
      game.queueDirection(KEY_DIR[e.code], 0);
    }
    return;
  }
  if (e.code === 'Space' && (game.status === 'menu' || game.status === 'over')) {
    if (e.repeat) return;
    e.preventDefault();
    startRun(ui.mode, ui.diff, ui.versus, ui.activeBotDiff);
  } else if (e.code === 'KeyE') {
    if (e.repeat) return;
    e.preventDefault();
    audio.unlock();
    game.activateBlade(0);
  } else if (e.code === 'Slash' || e.code === 'Period' || e.code === 'Numpad0') {
    if (e.repeat) return;
    e.preventDefault();
    audio.unlock();
    game.activateBlade(isTwoHuman ? 1 : 0);
  } else if (e.code === 'ShiftLeft' || e.code === 'KeyQ') {
    e.preventDefault();
    audio.unlock();
    if (game.status === 'playing') game.setBoost(true, 0);
  } else if (e.code === 'ShiftRight' || e.code === 'Space' || e.code === 'ControlRight') {
    e.preventDefault();
    audio.unlock();
    if (game.status === 'playing') game.setBoost(true, isTwoHuman ? 1 : 0);
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return;
    e.preventDefault();
    togglePause();
  } else if (e.code === 'KeyC') {
    if (e.repeat) return;
    cycleCamera();
  } else if (e.code === 'KeyM') {
    if (e.repeat) return;
    toggleAudio();
  } else if (e.code === 'Enter') {
    if (e.repeat) return;
    e.preventDefault();
    if (game.status === 'menu' || game.status === 'over') startRun(ui.mode, ui.diff, ui.versus, ui.activeBotDiff);
    else if (game.status === 'paused') resumeRun();
    else if (game.status === 'playing' && isTwoHuman) {
      audio.unlock();
      game.activateBlade(1);
    }
  } else if (e.code === 'KeyR' && game.status !== 'menu') {
    if (e.repeat) return;
    startRun(ui.mode, ui.diff, ui.versus, ui.activeBotDiff);
  }
});

window.addEventListener('keyup', (e) => {
  const isTwoHuman = game.versus && !game.isBotMatch;
  if (e.code === 'ShiftLeft' || e.code === 'KeyQ') game.setBoost(false, 0);
  if (e.code === 'ShiftRight' || e.code === 'Space' || e.code === 'ControlRight') game.setBoost(false, isTwoHuman ? 1 : 0);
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
let perfWindow = 0;
let perfFrames = 0;
let perfSlow = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt);
  last = now;

  perfWindow += rawDt;
  perfFrames++;
  if (perfWindow >= 1.5) {
    const fps = perfFrames / perfWindow;
    perfWindow = 0;
    perfFrames = 0;
    if (autoQuality && fps < 50 && game.status === 'playing') {
      perfSlow++;
      if (perfSlow >= 2) {
        perfSlow = 0;
        if (ui.quality !== 'performance') {
          world.applyQuality('performance');
          ui.setQuality('performance');
        } else if (world.renderer.getPixelRatio() > 0.55) {
          world.renderer.setPixelRatio(Math.max(0.55, world.renderer.getPixelRatio() - 0.1));
          world.resize(window.innerWidth, window.innerHeight);
        }
      }
    } else {
      perfSlow = 0;
    }
  }

  game.update(dt);
  foodField.update(dt, game.foods);
  obstacleView.update(dt, game.obstacles);

  const headPositions = [];
  for (let i = 0; i < game.players.length; i++) {
    const player = game.players[i];
    const view = snakeViews[i];
    view.group.visible = player.alive;
    const pos = player.alive ? view.update(dt, player, game.foods, game.mode.wrap || player.invincibleTimer > 0, game.status) : null;
    headPositions.push(pos);
    headInfos[i] = pos ? {
      pos,
      color: i === 0 ? PALETTE.cyan : PALETTE.magenta,
      boosting: player.boosting,
      alive: player.alive,
    } : null;

    if (pos && game.status === 'playing' && !game.spinPhase && (player.boosting || player.bladeTimer > 0) && Math.random() < 0.88) {
      const back = view.headForward.clone().negate();
      fx.trail(pos, player.bladeTimer > 0 ? 0xffe066 : PLAYER_TINT[i], back);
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
  ui.setCountdown(game.status === 'countdown' ? game.countdown : null);
  world.render();
}
requestAnimationFrame(animate);
