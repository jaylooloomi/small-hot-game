import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HOUSE_THEMES, HouseDesign, HouseTheme } from './designs';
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
  /** 換房子時釋放這一棟的 GPU 資源 */
  dispose(): void;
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

function trayTexture(theme: HouseTheme): THREE.CanvasTexture {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = theme.tray;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = theme.ink;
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
    c.fillStyle = theme.ink;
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
    c.fillStyle = theme.ink;
    c.strokeStyle = 'rgba(40, 16, 8, 0.62)';
    c.lineWidth = 9;
    c.lineJoin = 'round';
    c.font = '900 50px "Arial Black", Arial, sans-serif';
    for (const [s, y] of [['PRESS', 398], ['HERE!', 446]] as const) {
      c.strokeText(s, 256, y);
      c.fillText(s, 256, y);
    }
  });
}

export function buildHouse(design: HouseDesign): HouseParts {
  const theme: HouseTheme = HOUSE_THEMES[design.theme];
  const root = new THREE.Group();
  const green = new THREE.MeshPhysicalMaterial({ color: theme.main, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const white = new THREE.MeshPhysicalMaterial({ color: theme.trim, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const wallMat = new THREE.MeshPhysicalMaterial({ color: theme.wall, roughness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.4 });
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
    new THREE.MeshPhysicalMaterial({ map: trayTexture(theme), roughness: 0.3, clearcoat: 0.6 }),
    DOOR_X, DECK_Y + 0.006, BUTTON_Z
  );
  sticker.rotation.x = -Math.PI / 2;
  sticker.castShadow = false;
  const well = add(new THREE.CircleGeometry(0.135, 28), new THREE.MeshStandardMaterial({ color: 0x1b1712, roughness: 0.9 }), DOOR_X, DECK_Y + 0.009, BUTTON_Z);
  well.rotation.x = -Math.PI / 2;
  const button = add(new THREE.SphereGeometry(0.085, 24, 16), white, DOOR_X, DECK_Y + 0.03, BUTTON_Z);
  button.scale.y = 1.15;

  // ── 牆面：門洞直接畫進外框，避免與底座共面閃爍 ──
  const L = -2.35;
  const R = 2.3;
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x3f4a3a, roughness: 0.5 });
  /** top：從右上到左上的屋簷輪廓點 */
  const frontWall = (top: [number, number][], depth = 0.1): void => {
    const o = new THREE.Shape();
    o.moveTo(L, DECK_Y);
    o.lineTo(DOOR_X - DOOR_W / 2, DECK_Y);
    o.lineTo(DOOR_X - DOOR_W / 2, DECK_Y + DOOR_H);
    o.lineTo(DOOR_X + DOOR_W / 2, DECK_Y + DOOR_H);
    o.lineTo(DOOR_X + DOOR_W / 2, DECK_Y);
    o.lineTo(R, DECK_Y);
    for (const [x, y] of top) o.lineTo(x, y);
    add(new THREE.ExtrudeGeometry(o, { depth, bevelEnabled: false }), wallMat, 0, 0, -depth);
  };
  const boxWalls = (top: number): void => {
    for (const x of [L, R - 0.1]) add(new THREE.BoxGeometry(0.1, top - DECK_Y, 2.2), wallMat, x + 0.05, (top + DECK_Y) / 2, -1.2);
    add(new THREE.BoxGeometry(R - L, top - DECK_Y, 0.1), wallMat, (L + R) / 2, (top + DECK_Y) / 2, -2.35);
  };
  const sign = { x: -1.12, y: 3.72, z: -0.42, rx: -0.72, ry: 0 };

  // 屋內暗室
  const room = add(new THREE.BoxGeometry(2.0, 2.2, 2.1), dark, DOOR_X, DECK_Y + 1.11, -1.17);
  room.material = [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ visible: false }), dark];
  room.castShadow = false;
  const inner = new THREE.PointLight(0xffd9a0, 2, 4, 1.6);
  inner.position.set(DOOR_X, DECK_Y + 1.75, -0.12);
  root.add(inner);

  const bump = shingleBump();
  const roofMat = (rx: number, ry: number): THREE.MeshPhysicalMaterial => {
    const m = green.clone();
    m.bumpMap = bump.clone();
    m.bumpMap.repeat.set(rx, ry);
    m.bumpScale = 5;
    return m;
  };
  const shells: Record<HouseDesign['style'], () => void> = {
    cottage: () => {
      const WALL_TOP = 2.95;
      const GX = 1.12; // 右側山牆中線
      frontWall([[R, WALL_TOP], [GX, 4.28], [-0.06, WALL_TOP], [L, WALL_TOP]]);
      boxWalls(WALL_TOP);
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
      const glass = add(new THREE.CircleGeometry(r * 0.62, 32), windowMat, GX, cy, 0.008);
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
    },

    castle: () => {
      const TOP = 3.42;
      frontWall([[R, TOP], [L, TOP]]);
      boxWalls(TOP);
      add(new THREE.BoxGeometry(R - L - 0.2, 0.1, 2.2), wallMat, (L + R) / 2, TOP - 0.05, -1.2);
      // 城垛
      for (let i = 0; i < 9; i++) add(new RoundedBoxGeometry(0.32, 0.34, 0.24, 2, 0.04), green, L + 0.28 + i * 0.52, TOP + 0.15, -0.04);
      const tower = (x: number, z: number, r: number, top: number, cone: number): void => {
        add(new THREE.CylinderGeometry(r, r * 1.05, top - DECK_Y, 40), wallMat, x, (top + DECK_Y) / 2, z);
        add(new THREE.CylinderGeometry(r * 1.2, r * 1.02, 0.24, 40), green, x, top, z);
        const teeth = Math.max(8, Math.round(r * 16));
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * TAU;
          add(new THREE.BoxGeometry(0.13, 0.2, 0.13), green, x + Math.cos(a) * r * 1.1, top + 0.2, z + Math.sin(a) * r * 1.1).rotation.y = -a;
        }
        add(new THREE.ConeGeometry(r * 0.98, cone, 40), roofMat(7, 2), x, top + 0.12 + cone / 2, z);
        const tip = top + 0.12 + cone;
        add(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), white, x, tip + 0.16, z);
        const flag = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.34, -0.1), new THREE.Vector2(0, -0.2)]);
        add(new THREE.ExtrudeGeometry(flag, { depth: 0.02, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: theme.tray, roughness: 0.6 }), x + 0.02, tip + 0.36, z);
      };
      tower(-2.27, -0.4, 0.4, 3.45, 0.8);
      tower(1.18, -0.08, 0.76, 3.3, 1.0);
      // 塔身的拱窗與十字窗櫺
      const arch = (y: number, w: number, h: number): void => {
        const o = new THREE.Shape();
        o.moveTo(-w / 2, 0);
        o.lineTo(w / 2, 0);
        o.lineTo(w / 2, h - w / 2);
        o.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
        o.lineTo(-w / 2, 0);
        const z = 0.68;
        add(new THREE.ExtrudeGeometry(o, { depth: 0.04, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.03, bevelSegments: 2 }), white, 1.18, y, z - 0.06);
        add(new THREE.ShapeGeometry(o), windowMat, 1.18, y, z + 0.03);
        add(new THREE.BoxGeometry(0.04, h, 0.03), white, 1.18, y + h / 2, z + 0.04);
        add(new THREE.BoxGeometry(w, 0.04, 0.03), white, 1.18, y + h * 0.45, z + 0.04);
      };
      arch(1.0, 0.56, 0.95);
      arch(2.3, 0.4, 0.66);
      Object.assign(sign, { x: -0.98, y: 3.2, z: 0.12, rx: -0.12 });
    },

    mushroom: () => {
      const TOP = 2.93;
      frontWall([[R, TOP], [L, TOP]]);
      boxWalls(TOP);
      // 菇傘：半橢球，點點沿著表面法線貼上去
      const c = new THREE.Vector3(-0.02, 2.95, -1.1);
      const e = new THREE.Vector3(3.15, 1.58, 1.75);
      const cap = add(new THREE.SphereGeometry(1, 64, 32, 0, TAU, 0, Math.PI / 2), green, c.x, c.y, c.z);
      cap.scale.copy(e);
      const rim = add(new THREE.TorusGeometry(1, 0.045, 14, 72), green, c.x, c.y, c.z);
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(e.x, e.z, 2);
      const under = add(new THREE.CircleGeometry(1, 56), white, c.x, c.y - 0.03, c.z);
      under.rotation.x = Math.PI / 2;
      under.scale.set(e.x, e.z, 1);
      for (const [x, y, size] of [[-0.86, 0.22, 0.2], [0.06, 0.5, 0.3], [0.42, 0.2, 0.24], [0.62, 0.52, 0.2], [0.8, 0.18, 0.17], [-0.3, 0.86, 0.24], [0.3, 0.86, 0.2], [-0.8, 0.52, 0.14]]) {
        const u = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
        const spot = add(new THREE.SphereGeometry(size, 28, 16), white, c.x + u.x * e.x, c.y + u.y * e.y, c.z + u.z * e.z);
        spot.scale.z = 0.28;
        spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(u.x / e.x, u.y / e.y, u.z / e.z).normalize());
      }
      // 圓窗、窗台花箱、底座上的小蘑菇
      const wx = 1.15;
      const wy = 1.85;
      add(new THREE.CircleGeometry(0.62, 40), windowMat, wx, wy, 0.012);
      add(new THREE.TorusGeometry(0.62, 0.09, 14, 48), green, wx, wy, 0.03);
      add(new THREE.BoxGeometry(1.2, 0.05, 0.05), white, wx, wy, 0.04);
      add(new THREE.BoxGeometry(0.05, 1.2, 0.05), white, wx, wy, 0.04);
      add(new RoundedBoxGeometry(1.3, 0.24, 0.3, 3, 0.06), green, wx, 1.02, 0.16);
      for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.11, 14, 10), i % 2 ? white : new THREE.MeshStandardMaterial({ color: theme.tray, roughness: 0.6 }), wx - 0.5 + i * 0.2, 1.2 + (i % 2) * 0.05, 0.17);
      for (const [x, z, k] of [[2.3, 0.25, 1], [1.95, 0.6, 0.65], [0.55, 0.72, 0.55]]) {
        add(new THREE.CylinderGeometry(0.09 * k, 0.12 * k, 0.4 * k, 16), white, x, DECK_Y + 0.2 * k, z);
        add(new THREE.SphereGeometry(0.27 * k, 24, 12, 0, TAU, 0, Math.PI / 2), green, x, DECK_Y + 0.36 * k, z);
      }
      Object.assign(sign, { x: -1.15, y: 3.62, z: 0.5, rx: -0.42, ry: -0.18 });
    },

    cat: () => {
      // 整棟就是一顆貓頭：圓拱輪廓＋兩隻耳朵，門是嘴巴旁的洞
      const cx = (L + R) / 2;
      const rx = (R - L) / 2;
      const base = 2.62;
      const top: [number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI;
        top.push([cx + Math.cos(a) * rx, base + Math.sin(a) * 1.3]);
      }
      frontWall(top);
      boxWalls(base);
      // 拱頂往後延伸
      const roof = add(new THREE.CylinderGeometry(1, 1, 2.3, 56, 1, false, Math.PI / 2, Math.PI), green, cx, base, -1.2);
      roof.rotation.x = Math.PI / 2;
      roof.scale.set(rx + 0.03, 1, 1.33);
      const ear = (x: number, tilt: number): void => {
        const tri = (k: number): THREE.Shape => {
          const o = new THREE.Shape();
          o.moveTo(-0.62 * k, 0);
          o.quadraticCurveTo(-0.4 * k, 0.75 * k, 0, 1.12 * k);
          o.quadraticCurveTo(0.4 * k, 0.75 * k, 0.62 * k, 0);
          return o;
        };
        const g = new THREE.Group();
        g.position.set(x, 3.28, -0.37);
        g.rotation.z = tilt;
        root.add(g);
        add(new THREE.ExtrudeGeometry(tri(1), { depth: 0.24, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 }), green, 0, 0, 0, g);
        add(new THREE.ShapeGeometry(tri(0.62)), new THREE.MeshStandardMaterial({ color: 0xf2a0a4, roughness: 0.7 }), 0, 0.2, 0.31, g);
      };
      ear(cx - 1.5, 0.34);
      ear(cx + 1.5, -0.34);
      // 五官：大眼睛、鼻子、微笑、鬍鬚、額頭斑紋
      const ink = new THREE.MeshPhysicalMaterial({ color: 0x241a16, roughness: 0.2, clearcoat: 0.8 });
      const fx = 0.32;
      for (const s of [-1, 1]) {
        const eye = add(new THREE.SphereGeometry(0.2, 28, 18), ink, fx + s * 0.62, 3.13, 0.01);
        eye.scale.set(0.85, 1.15, 0.35);
        add(new THREE.SphereGeometry(0.055, 14, 10), white, fx + s * 0.62 - 0.05, 3.22, 0.075);
        const smile = add(new THREE.TorusGeometry(0.13, 0.024, 10, 24, Math.PI), ink, fx + s * 0.13, 2.8, 0.02);
        smile.rotation.z = Math.PI;
        const blush = add(new THREE.CircleGeometry(0.15, 24), new THREE.MeshStandardMaterial({ color: 0xf2a0a4, roughness: 0.8 }), fx + s * 0.98, 2.84, 0.006);
        blush.scale.y = 0.62;
        for (const q of [-1, 1]) {
          const wh = add(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8), ink, fx + s * 1.36, 2.92 + q * 0.09, 0.03);
          wh.rotation.z = Math.PI / 2 + s * q * 0.16;
        }
      }
      const nose = add(new THREE.SphereGeometry(0.09, 18, 12), new THREE.MeshStandardMaterial({ color: 0xe57f86, roughness: 0.4 }), fx, 2.86, 0.03);
      nose.scale.set(1.2, 0.8, 0.5);
      for (const s of [-1, 0, 1]) add(new RoundedBoxGeometry(0.11, s ? 0.3 : 0.4, 0.05, 2, 0.02), green, fx + s * 0.22, s ? 3.62 : 3.6, 0.01);
      Object.assign(sign, { x: 1.14, y: 1.62, z: 0.06, rx: -0.05 });
    },
  };
  shells[design.style]();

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
  const plate = add(new THREE.BoxGeometry(1.7, 0.76, 0.05), [side, side, side, side, board, side], sign.x, sign.y, sign.z);
  plate.rotation.set(sign.rx, sign.ry, -0.03);

  // 房子自己的資源清單；之後掛進來的貓不在內，換房時不會被誤刪
  const owned = new Set<{ dispose(): void }>([bump]);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    owned.add(o.geometry as THREE.BufferGeometry);
    for (const mat of [o.material].flat() as THREE.Material[]) {
      owned.add(mat);
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) owned.add(v);
    }
  });
  const dispose = (): void => owned.forEach((o) => o.dispose());

  return { root, doorL, doorR, button, key, lamp, inner, drawSign, dispose };
}
