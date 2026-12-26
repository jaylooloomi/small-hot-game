import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BUTTON_Z, DECK_Y, DOOR_H, DOOR_W, DOOR_X, SLOT_W, SLOT_Z } from './layout';

const TAU = Math.PI * 2;

export interface HouseParts {
  root: THREE.Group;
  /** 會跟著機芯抖動的部分（整棟屋子） */
  doorL: THREE.Group;
  doorR: THREE.Group;
  button: THREE.Object3D;
  key: THREE.Object3D;
  lamp: THREE.MeshStandardMaterial;
  inner: THREE.PointLight;
  drawSign(count: number): void;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 磚瓦浮雕：每排錯位半格 */
function shingleBump(): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 4; row++) {
      const g = c.createLinearGradient(0, row * 64, 0, row * 64 + 64);
      g.addColorStop(0, '#8a8a8a');
      g.addColorStop(1, '#ffffff');
      c.fillStyle = g;
      c.fillRect(0, row * 64, 256, 60);
      c.fillStyle = '#303030';
      c.fillRect(0, row * 64 + 59, 256, 5);
      for (let i = 0; i < 3; i++) c.fillRect(((i * 128 + (row % 2) * 64) % 256) - 2, row * 64, 5, 64);
    }
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function trayTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#e8501e';
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#ffd24a';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(256, 256, 226, 0, TAU);
    c.stroke();
    // 兩側貓掌指向按鈕
    c.fillStyle = '#ffe9c9';
    for (const sx of [-1, 1]) {
      c.save();
      c.translate(256 + sx * 158, 262);
      c.rotate(-sx * Math.PI * 0.5);
      c.beginPath();
      c.ellipse(0, 14, 31, 25, 0, 0, TAU);
      c.fill();
      for (const [x, y] of [[-29, -14], [-10, -28], [12, -28], [30, -14]]) {
        c.beginPath();
        c.ellipse(x, y, 10, 13, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    c.fillStyle = '#ffd24a';
    for (const [x, y, r] of [[120, 140, 12], [390, 136, 14], [170, 96, 8], [345, 90, 9]]) {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        const q = i % 2 ? r * 0.45 : r;
        c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      c.fill();
    }
    c.textAlign = 'center';
    c.fillStyle = '#ffd24a';
    c.strokeStyle = '#8c2408';
    c.lineWidth = 9;
    c.lineJoin = 'round';
    c.font = '900 50px "Arial Black", Arial, sans-serif';
    for (const [s, y] of [['PRESS', 398], ['HERE!', 446]] as const) {
      c.strokeText(s, 256, y);
      c.fillText(s, 256, y);
    }
  });
}

export function buildHouse(): HouseParts {
  const root = new THREE.Group();
  const green = new THREE.MeshPhysicalMaterial({ color: 0x6fb80f, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f1e8, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x33402a, roughness: 0.95, side: THREE.DoubleSide });
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    x = 0, y = 0, z = 0,
    parent: THREE.Object3D = root
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ── 綠色波浪底座：正面三個圓弧凸台，最左邊是投幣台 ──
  const bumps = [
    { x: DOOR_X, r: 0.92, z: 0.72 },
    { x: 1.15, r: 1.0, z: 0.05 },
    { x: 2.35, r: 0.55, z: 0.12 },
  ];
  const outline: THREE.Vector2[] = [new THREE.Vector2(-2.75, -2.6)];
  const steps = 220;
  for (let i = 0; i <= steps; i++) {
    const x = -2.75 + (5.6 * i) / steps;
    let z = 0.5;
    for (const b of bumps) {
      const d = Math.abs(x - b.x);
      if (d < b.r) z = Math.max(z, b.z + Math.sqrt(b.r * b.r - d * d));
    }
    outline.push(new THREE.Vector2(x, z));
  }
  outline.push(new THREE.Vector2(2.85, -2.6));
  const baseGeo = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: DECK_Y - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 4,
  });
  baseGeo.rotateX(Math.PI / 2);
  add(baseGeo, green, 0, DECK_Y - 0.06, 0);

  // 投幣台貼紙＋按鈕
  const sticker = add(
    new THREE.CircleGeometry(0.72, 56),
    new THREE.MeshPhysicalMaterial({ map: trayTexture(), roughness: 0.3, clearcoat: 0.6 }),
    DOOR_X, DECK_Y + 0.006, BUTTON_Z
  );
  sticker.rotation.x = -Math.PI / 2;
  sticker.castShadow = false;
  const well = add(new THREE.CircleGeometry(0.135, 28), new THREE.MeshStandardMaterial({ color: 0x1b1712, roughness: 0.9 }), DOOR_X, DECK_Y + 0.009, BUTTON_Z);
  well.rotation.x = -Math.PI / 2;
  const button = add(new THREE.SphereGeometry(0.085, 24, 16), white, DOOR_X, DECK_Y + 0.03, BUTTON_Z);
  button.scale.y = 1.15;

  // ── 白色牆面（門口真的挖洞）──
  const L = -2.35;
  const R = 2.3;
  const WALL_TOP = 2.95;
  const GX = 1.12; // 右側山牆中線
  const wall = new THREE.Shape();
  // 門洞直接畫進外框，避免與底座共面閃爍
  wall.moveTo(L, DECK_Y);
  wall.lineTo(DOOR_X - DOOR_W / 2, DECK_Y);
  wall.lineTo(DOOR_X - DOOR_W / 2, DECK_Y + DOOR_H);
  wall.lineTo(DOOR_X + DOOR_W / 2, DECK_Y + DOOR_H);
  wall.lineTo(DOOR_X + DOOR_W / 2, DECK_Y);
  wall.lineTo(R, DECK_Y);
  wall.lineTo(R, WALL_TOP);
  wall.lineTo(GX, 4.28);
  wall.lineTo(-0.06, WALL_TOP);
  wall.lineTo(L, WALL_TOP);
  add(new THREE.ExtrudeGeometry(wall, { depth: 0.1, bevelEnabled: false }), white, 0, 0, -0.1);
  for (const x of [L, R - 0.1]) add(new THREE.BoxGeometry(0.1, WALL_TOP - DECK_Y, 2.3), white, x + 0.05, (WALL_TOP + DECK_Y) / 2, -1.2);
  add(new THREE.BoxGeometry(R - L, WALL_TOP - DECK_Y, 0.1), white, (L + R) / 2, (WALL_TOP + DECK_Y) / 2, -2.35);

  // 屋內暗室
  const room = add(new THREE.BoxGeometry(2.0, 2.2, 2.1), dark, DOOR_X, DECK_Y + 1.11, -1.17);
  room.material = [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ visible: false }), dark];
  room.castShadow = false;
  const inner = new THREE.PointLight(0xffd9a0, 2, 4, 1.6);
  inner.position.set(DOOR_X, DECK_Y + 1.75, -0.12);
  root.add(inner);

  // ── 磚瓦屋頂 ──
  const bump = shingleBump();
  const roofMat = (rx: number, ry: number): THREE.MeshPhysicalMaterial => {
    const m = green.clone();
    m.bumpMap = bump.clone();
    m.bumpMap.repeat.set(rx, ry);
    m.bumpScale = 5;
    return m;
  };
  const slab = (w: number, len: number, rx: number, ry: number): THREE.BufferGeometry & { mats?: THREE.Material[] } => {
    const g = new THREE.BoxGeometry(w, 0.12, len) as THREE.BufferGeometry & { mats?: THREE.Material[] };
    g.mats = [green, green, roofMat(rx, ry), green, green, green];
    return g;
  };
  // 主屋頂：屋脊沿 x
  const ridgeY = 4.3;
  const eaveZ = 0.28;
  const slopeLen = Math.hypot(ridgeY - WALL_TOP + 0.22, 1.2 + eaveZ);
  const slopeA = Math.atan2(ridgeY - WALL_TOP + 0.22, 1.2 + eaveZ);
  for (const s of [1, -1]) {
    const g = slab(4.95, slopeLen, 6, 2.4);
    const m = add(g, g.mats!, -0.02, (ridgeY + WALL_TOP - 0.22) / 2, -1.2 + (s * (1.2 + eaveZ)) / 2);
    m.rotation.x = s * slopeA;
  }
  const ridge = add(new THREE.CylinderGeometry(0.09, 0.09, 4.98, 16), green, -0.02, ridgeY + 0.04, -1.2);
  ridge.rotation.z = Math.PI / 2;
  // 右側山牆屋頂：屋脊沿 z
  const half = 1.42;
  const rise = 4.42 - (WALL_TOP - 0.16);
  const gLen = Math.hypot(half, rise);
  for (const s of [1, -1]) {
    const m = add(new RoundedBoxGeometry(gLen + 0.06, 0.13, 1.75, 2, 0.04), green, GX + (s * half) / 2, WALL_TOP - 0.16 + rise / 2, -0.52);
    m.rotation.z = -s * Math.atan2(rise, half);
  }

  // ── 雙開門（門軸在兩側，往外開）──
  const frame = add(new THREE.BoxGeometry(DOOR_W + 0.26, 0.13, 0.16), green, DOOR_X, DECK_Y + DOOR_H + 0.04, 0.03);
  frame.name = 'lintel';
  add(new RoundedBoxGeometry(0.34, 0.14, 0.14, 2, 0.04), green, DOOR_X, DECK_Y + DOOR_H + 0.16, 0.04);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.11, DOOR_H, 0.14), green, DOOR_X + s * (DOOR_W / 2 + 0.05), DECK_Y + DOOR_H / 2, 0.02);
    add(new THREE.CylinderGeometry(0.07, 0.08, 0.62, 16), green, DOOR_X + s * (DOOR_W / 2 + 0.2), DECK_Y + 0.31, 0.12);
    add(new THREE.SphereGeometry(0.085, 16, 12), white, DOOR_X + s * (DOOR_W / 2 + 0.2), DECK_Y + 0.68, 0.12);
    // 進幣導軌：一枚寬
    add(new RoundedBoxGeometry(0.1, 0.17, 0.46, 3, 0.04), white, DOOR_X + s * (SLOT_W / 2 + 0.05), DECK_Y + 0.08, SLOT_Z - 0.23);
  }
  const leaf = (s: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(DOOR_X + s * (DOOR_W / 2 - 0.01), DECK_Y + 0.07, 0.07);
    const w = DOOR_W / 2 - 0.025;
    const h = DOOR_H - 0.12;
    // 靠門軸的下緣挖缺口讓導軌通過；外側門片到底，所以會夾到硬幣
    const notch = 0.34;
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.15);
    sh.lineTo(-s * notch, 0.15);
    sh.lineTo(-s * notch, 0);
    sh.lineTo(-s * w, 0);
    sh.lineTo(-s * w, h);
    sh.lineTo(0, h);
    add(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 2 }), green, 0, 0, -0.02, g);
    for (const [y, ph] of [[h * 0.3, h * 0.32], [h * 0.72, h * 0.4]]) {
      for (const f of [1, -1]) add(new RoundedBoxGeometry(w * 0.62, ph, 0.035, 2, 0.015), green, (-s * w) / 2, y, f * 0.03, g);
    }
    add(new THREE.SphereGeometry(0.04, 14, 10), white, -s * (w - 0.08), h * 0.48, 0.06, g);
    root.add(g);
    return g;
  };
  const doorL = leaf(-1);
  const doorR = leaf(1);

  // ── 圓塔窗（白色格柵＋綠色陽台＋尖塔屋頂）──
  const cage = (r: number, y0: number, y1: number, bars: number, rings: number): void => {
    const cy = (y0 + y1) / 2;
    for (let i = 0; i < bars; i++) {
      const a = (i / (bars - 1)) * Math.PI * 1.06 - Math.PI * 0.03;
      add(new THREE.BoxGeometry(0.055, y1 - y0, 0.055), white, GX + Math.cos(a) * r, cy, 0.02 + Math.sin(a) * r).rotation.y = -a;
    }
    for (let i = 0; i <= rings; i++) {
      const edge = i === 0 || i === rings;
      const ring = add(new THREE.TorusGeometry(r, edge ? 0.06 : 0.032, 10, 40, Math.PI), white, GX, y0 + ((y1 - y0) * i) / rings, 0.02);
      ring.rotation.x = Math.PI / 2;
    }
    const glass = add(new THREE.CircleGeometry(r * 0.62, 32), new THREE.MeshStandardMaterial({ color: 0x4b5a3a, roughness: 0.5 }), GX, cy, 0.008);
    glass.castShadow = false;
  };
  cage(0.82, DECK_Y + 0.05, 1.86, 8, 3);
  add(new THREE.CylinderGeometry(0.95, 0.9, 0.3, 48, 1, false, -Math.PI / 2, Math.PI), green, GX, 2.03, 0);
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI;
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), green, GX + Math.cos(a) * 0.945, 2.03, Math.sin(a) * 0.945);
  }
  cage(0.52, 2.2, 2.96, 7, 2);
  const coneMat = roofMat(7, 2.5);
  add(new THREE.ConeGeometry(0.72, 0.98, 48), coneMat, GX, 3.48, 0.05);
  add(new THREE.SphereGeometry(0.11, 20, 14), green, GX, 4.03, 0.05);

  // 門楣上的狀態燈：綠＝正常，紅閃＝卡幣
  const lamp = new THREE.MeshStandardMaterial({ color: 0x223311, emissive: 0x46ff5a, emissiveIntensity: 1.2, roughness: 0.3 });
  add(new THREE.SphereGeometry(0.07, 18, 14), lamp, DOOR_X, DECK_Y + DOOR_H + 0.32, 0.03);

  // 側面發條鑰匙
  const key = new THREE.Group();
  key.position.set(-2.5, 1.2, -0.9);
  const shaft = add(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 14), white, -0.12, 0, 0, key);
  shaft.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    const wing = add(new THREE.TorusGeometry(0.17, 0.065, 12, 28), white, -0.36, s * 0.2, 0, key);
    wing.rotation.y = Math.PI / 2;
  }
  root.add(key);

  // ── 屋頂上的手寫紙板牌 ──
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 288;
  const signTex = new THREE.CanvasTexture(cv);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;
  const drawSign = (count: number): void => {
    const c = cv.getContext('2d')!;
    c.fillStyle = '#b48e63';
    c.fillRect(0, 0, 640, 288);
    for (let i = 0; i < 2600; i++) {
      const g = 120 + ((i * 53) % 90);
      c.fillStyle = `rgba(${g + 30},${g},${g - 45},0.35)`;
      c.fillRect((i * 137.5) % 640, (i * 71.3) % 288, 2 + (i % 4), 1.5);
    }
    c.fillStyle = '#2e1c12';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.save();
    c.translate(320, 150);
    c.rotate(-0.025);
    c.font = '900 122px "Zen Maru Gothic", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    c.fillText(`餵貓 ×${count}`, 0, 0, 580);
    c.restore();
    signTex.needsUpdate = true;
  };
  drawSign(0);
  const board = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.95 });
  const side = new THREE.MeshStandardMaterial({ color: 0x8d6b45, roughness: 1 });
  const sign = add(new THREE.BoxGeometry(1.7, 0.76, 0.05), [side, side, side, side, board, side], -1.12, 3.72, -0.42);
  sign.rotation.set(-0.72, 0, -0.03);

  return { root, doorL, doorR, button, key, lamp, inner, drawSign };
}
