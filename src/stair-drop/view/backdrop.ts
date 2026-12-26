import * as THREE from 'three';
import { SeededRng } from '../../engine/prng';
import { FIELD_W, themeOf } from '../config';
import type { Row } from '../types';
import { GeoBuilder, canvasTexture } from './geo';
import { SIGNS, THEMES } from './themes';

export const CHUNK_H = 9;
const VARIANTS = 2;
const HALF = FIELD_W / 2;
const BACK = -6.5;
const CELL_W = 256;
const CELL_H = 128;

/** 5×4 招牌圖集；直式招牌逐字直排 */
function signAtlas(): THREE.CanvasTexture {
  return canvasTexture(CELL_W * 4, CELL_H * 5, (g) => {
    SIGNS.forEach((row, ti) =>
      row.forEach((s, i) => {
        g.save();
        g.translate(i * CELL_W, ti * CELL_H);
        g.fillStyle = s.bg;
        g.fillRect(0, 0, CELL_W, CELL_H);
        g.strokeStyle = s.fg;
        g.globalAlpha = 0.75;
        g.lineWidth = 5;
        g.strokeRect(8, 8, CELL_W - 16, CELL_H - 16);
        g.globalAlpha = 1;
        g.fillStyle = s.fg;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const chars = [...s.text];
        if (s.vertical) {
          // 整格轉 90 度存放，貼上時再轉回直立
          const step = (CELL_W - 28) / chars.length;
          g.font = `900 ${Math.min(76, step * 0.92)}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
          chars.forEach((c, k) => {
            g.save();
            g.translate(14 + step * (k + 0.5), CELL_H / 2);
            g.rotate(-Math.PI / 2);
            g.fillText(c, 0, 4);
            g.restore();
          });
        } else {
          g.font = `900 ${Math.min(84, (CELL_W - 36) / chars.length)}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
          g.fillText(s.text, CELL_W / 2, CELL_H / 2 + 4);
        }
        g.restore();
      })
    );
  });
}

function signQuad(theme: number, i: number, x: number, y: number, z: number, h: number): THREE.BufferGeometry {
  const vertical = SIGNS[theme][i].vertical === true;
  const g = new THREE.PlaneGeometry(h * 2, h);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / 4, 1 - (theme + 1 - uv.getY(k)) / 5);
  if (vertical) g.rotateZ(-Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

interface Built {
  solid: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
  signs: THREE.BufferGeometry;
}

/** 窗：框、玻璃、鐵窗格 */
function windowUnit(s: GeoBuilder, g: GeoBuilder, x: number, y: number, z: number, w: number, h: number, frame: number, lit: number | null, grille: boolean): void {
  s.box(w + 0.16, h + 0.16, 0.12, frame, [x, y, z]);
  if (lit !== null) g.box(w, h, 0.05, lit, [x, y, z + 0.07], [0, 0, 0], 0.35);
  else s.box(w, h, 0.05, 0x4c5270, [x, y, z + 0.07]);
  s.box(0.06, h, 0.05, frame, [x, y, z + 0.11]);
  if (grille) {
    for (let i = 1; i < 5; i++) s.box(0.03, h + 0.1, 0.03, 0x6f6276, [x - w / 2 + (i * w) / 5, y, z + 0.3], [0, 0, 0], 0);
    for (let i = 0; i < 3; i++) s.box(w + 0.1, 0.03, 0.03, 0x6f6276, [x, y - h / 2 + (i * h) / 2, z + 0.3], [0, 0, 0], 0);
  }
}

function build(theme: number, variant: number): Built {
  const look = THEMES[theme];
  const r = new SeededRng(theme * 97 + variant * 31 + 7);
  const s = new GeoBuilder();
  const g = new GeoBuilder();
  const signs: THREE.BufferGeometry[] = [];
  const H = CHUNK_H;

  // 後牆：中央平靜，左右才有細節
  s.box(40, H, 0.4, look.wall, [0, -H / 2, BACK - 0.2], [0, 0, 0], 0.12);
  s.box(40, 0.34, 0.7, look.wall2, [0, -0.17, BACK + 0.1]);

  // 樓梯井兩側的牆柱，清楚界定可移動範圍
  for (const d of [-1, 1]) {
    s.box(0.5, H, 1.9, look.column, [d * (HALF + 0.25), -H / 2, 0], [0, 0, 0], 0);
    s.box(0.1, H, 0.06, look.columnTrim, [d * (HALF + 0.07), -H / 2, 0.96], [0, 0, 0], 0);
    for (let i = 0; i < 3; i++) s.box(0.54, 0.12, 1.94, look.columnTrim, [d * (HALF + 0.25), -i * 3 - 0.3, 0], [0, 0, 0], 0.2);
    // 側面往後延伸的牆，做出樓梯井的深度
    s.box(0.3, H, 5.6, look.wall2, [d * (HALF + 0.55), -H / 2, -3.7], [0, 0, 0], 0.2);
  }

  const sides = [-1, 1];
  const outX = (d: number, u: number) => d * (HALF + 1.6 + u);

  if (theme === 0) {
    for (let i = 0; i < 2; i++) {
      const y = -2.4 - i * 4.4;
      windowUnit(s, g, -2 + r.range(-0.4, 0.4), y, BACK, 1.7, 1.7, 0x8a6a78, i === variant ? 0xc99a72 : null, true);
      windowUnit(s, g, 2 + r.range(-0.4, 0.4), y - 0.5, BACK, 1.7, 1.7, 0x8a6a78, i !== variant ? 0xc4946e : null, true);
    }
    s.cyl(0.08, 0.08, H, 0x7e6577, [0.1, -H / 2, BACK + 0.2]);
    for (const d of sides) {
      for (let i = 0; i < 2; i++) {
        const y = -2.3 - i * 4.5;
        for (let k = 0; k < 3; k++) {
          const x = outX(d, 0.9 + k * 3.3);
          windowUnit(s, g, x, y, -3, 1.9, 1.9, 0x6f5468, r.next() < 0.5 ? 0xf3b877 : null, r.next() < 0.7);
          // 陽台、冷氣、盆栽、晾衣桿
          s.box(2.7, 0.16, 1.1, 0x80606f, [x, y - 1.25, -2.4]);
          for (let q = 0; q < 7; q++) s.box(0.05, 0.7, 0.05, 0x5e4a63, [x - 1.2 + q * 0.4, y - 0.85, -1.9], [0, 0, 0], 0);
          s.box(2.6, 0.07, 0.07, 0x5e4a63, [x, y - 0.5, -1.9], [0, 0, 0], 0);
          const pick = r.next();
          if (pick < 0.4) {
            s.rbox(0.9, 0.62, 0.5, 0.05, 0xc9bcc0, [x + 0.7, y - 1.7, -2.3]);
            s.cyl(0.22, 0.22, 0.04, 0x857985, [x + 0.62, y - 1.7, -2.03], [Math.PI / 2, 0, 0]);
          } else if (pick < 0.75) {
            s.cyl(0.03, 0.03, 2.5, 0xd8c9b8, [x, y + 0.75, -1.8], [0, 0, Math.PI / 2], 6);
            const cs = [0xb8625a, 0xd9cdb8, 0x5e7fa0, 0xc79a58];
            for (let q = 0; q < 3; q++) {
              const c = cs[r.int(0, 3)];
              s.box(0.5, 0.62, 0.05, c, [x - 0.75 + q * 0.72, y + 0.42, -1.78]);
              s.box(0.74, 0.18, 0.05, c, [x - 0.75 + q * 0.72, y + 0.62, -1.78]);
            }
          } else {
            s.cyl(0.18, 0.13, 0.26, 0x9c5238, [x - 0.8, y - 1.04, -2.2]);
            s.ball(0.3, 0x5c7a58, [x - 0.8, y - 0.72, -2.2], [1, 1.1, 1], 0.4, 8);
          }
        }
      }
      signs.push(signQuad(0, d < 0 ? 0 : 2, outX(d, -0.35), -5 - variant, -1.6, 1.15));
      signs.push(signQuad(0, d < 0 ? 1 : 3, outX(d, 4), -4.6, -1.7, 0.75));
    }
  } else if (theme === 1) {
    // 燈籠串橫過中央，壓暗以免干擾
    for (let i = 0; i < 9; i++) {
      const x = -4 + i;
      g.ball(0.2, 0x9c4a4e, [x, -1.2 - Math.sin((i / 8) * Math.PI) * 0.7, BACK + 0.7], [1, 0.85, 1], 0.2, 8);
    }
    s.box(6.4, 0.12, 0.2, 0x4b4680, [0, -5.4, BACK + 0.2]);
    for (const d of sides) {
      for (let i = 0; i < 2; i++) {
        const y = -3.6 - i * 4.5;
        for (let k = 0; k < 2; k++) {
          const x = outX(d, 1.7 + k * 4.4);
          // 攤位：檯面、內部暖光、條紋遮陽棚
          s.box(3.6, 1.0, 1.4, 0x6b3f45, [x, y - 0.4, -2.6]);
          g.box(3.4, 1.35, 0.1, k === i ? 0xd98a4a : 0xc9764f, [x, y + 0.85, -3.4], [0, 0, 0], 0.4);
          s.box(3.7, 0.1, 1.5, 0xb98a5c, [x, y + 0.13, -2.55]);
          for (let q = 0; q < 8; q++) {
            const c = q % 2 ? 0xe4d2c0 : [0xb8463f, 0x3f7d73, 0xb98a2f, 0x6a4f9c][(k + i * 2 + variant) % 4];
            s.box(0.47, 0.08, 1.5, c, [x - 1.65 + q * 0.47, y + 1.75, -2.2], [0.35, 0, 0], 0);
            s.ball(0.235, c, [x - 1.65 + q * 0.47, y + 1.46, -1.52], [1, 0.8, 0.2], 0, 8);
          }
          for (let q = 0; q < 5; q++) {
            const hx = x - 1.4 + q * 0.7;
            if ((k + i) % 2) s.cyl(0.16, 0.12, 0.34, [0xe3cfae, 0xc99a6a][q % 2], [hx, y + 0.36, -2.2], [0, 0, 0], 10);
            else {
              s.ball(0.15, [0xc7803e, 0xd8a24a, 0xa8553a][q % 3], [hx, y + 0.3, -2.2], [1.1, 0.8, 1], 0.3, 8);
            }
          }
          for (let q = 0; q < 4; q++) g.ball(0.13, 0xffd98a, [x - 1.4 + q * 0.95, y + 1.25, -1.9], [1, 1, 1], 0, 8);
        }
        for (let q = 0; q < 4; q++) g.ball(0.26, 0xe8604c, [outX(d, 1 + q * 2.4), y + 2.6 - (q % 2) * 0.2, -1.4], [1, 0.85, 1], 0.3, 10);
      }
      signs.push(signQuad(1, d < 0 ? 0 : 2, outX(d, -0.3), -5.2, -1.2, 1.25));
      signs.push(signQuad(1, d < 0 ? 1 : 3, outX(d, 3.9), -5.3 + variant * 4.3, -1.3, 0.85));
    }
  } else if (theme === 2) {
    for (const x of [-2.6, 0, 2.6]) {
      s.box(1.9, 6.4, 0.1, 0xa98ba6, [x, -4.8, BACK + 0.06], [0, 0, 0], 0.1);
      s.box(1.5, 0.07, 0.12, 0xc3a273, [x, -1.4, BACK + 0.12]);
    }
    for (const d of sides) {
      for (let i = 0; i < 2; i++) {
        const y = -2.4 - i * 4.5;
        for (let k = 0; k < 2; k++) {
          const x = outX(d, 2 + k * 4.7);
          s.box(4.1, 3.0, 0.3, 0xc9b0c2, [x, y, -3.6]);
          g.box(3.6, 2.5, 0.06, [0xf2d3bd, 0xd9cbe8, 0xf0d9a8][(k + i + variant) % 3], [x, y - 0.05, -3.4], [0, 0, 0], 0.3);
          s.box(4.4, 0.14, 1.7, 0xd6b061, [x, y - 1.6, -2.6]);
          s.box(4.3, 0.55, 0.04, 0xb9cfd6, [x, y - 1.25, -1.8]);
          s.box(4.3, 0.06, 0.08, 0xd6b061, [x, y - 0.95, -1.8]);
          // 櫥窗：模特兒、禮盒
          for (let q = 0; q < 2; q++) {
            const mx = x - 0.9 + q * 1.5;
            const c = [0xa8506a, 0x4f6f94, 0xb98a3a, 0x5a8a74][(q + k + i * 2) % 4];
            s.ball(0.17, 0xf1e6e0, [mx, y + 0.72, -3.1], [0.85, 1.1, 0.85], 0.1, 10);
            s.cone(0.42, 1.25, c, [mx, y - 0.1, -3.1], [0, 0, 0], 12);
            s.cyl(0.05, 0.05, 0.6, 0xf1e6e0, [mx, y - 0.95, -3.1], [0, 0, 0], 6);
          }
          s.box(0.5, 0.4, 0.4, 0xc4576f, [x + 1.4, y - 1.02, -3.0]);
          s.box(0.09, 0.42, 0.42, 0xf5e0a0, [x + 1.4, y - 1.02, -2.99], [0, 0, 0], 0);
        }
      }
      signs.push(signQuad(2, d < 0 ? 0 : 2, outX(d, -0.35), -4.4, -1.3, 1.3));
      signs.push(signQuad(2, d < 0 ? 1 : 3, outX(d, 4.3), -4.75 + variant * 0.1, -1.4, 0.72));
    }
  } else if (theme === 3) {
    s.box(9, 1.0, 0.06, 0x57757c, [0, -6.4, BACK + 0.05], [0, 0, 0], 0);
    for (const x of [-3, 3]) s.box(0.7, H, 0.5, 0x4d6971, [x, -H / 2, BACK + 0.2], [0, 0, 0], 0);
    g.box(3.2, 0.09, 0.2, 0x8fc4bd, [0, -0.8, BACK + 0.4], [0, 0, 0], 0);
    for (const d of sides) {
      for (let i = 0; i < 2; i++) {
        const y = -3.7 - i * 4.5;
        s.box(14, 0.4, 5, 0x3c545b, [outX(d, 6), y - 0.55, -3.6]);
        g.box(2.6, 0.1, 0.2, 0xd8fff2, [outX(d, 2.6), y + 3.0, -2.6], [0, 0, 0], 0);
        g.box(2.6, 0.1, 0.2, 0xd8fff2, [outX(d, 7.4), y + 3.0, -2.6], [0, 0, 0], 0);
        for (let k = 0; k < 2; k++) {
          const x = outX(d, 2.2 + k * 4.6);
          // 柱子的黃黑警示帶
          const px = outX(d, 4.5 + k * 4.6);
          s.box(0.6, 3.9, 0.6, 0x5a767d, [px, y + 1.5, -2.4]);
          for (let q = 0; q < 4; q++) s.box(0.64, 0.17, 0.64, q % 2 ? 0x2b3338 : 0xc9a233, [px, y - 0.1 + q * 0.17, -2.4], [0, 0, 0], 0);
          if ((i + k + variant) % 2) {
            const c = [0xa84f45, 0x4a7494, 0xb0a48c, 0x5c8a6e][(k + i * 2 + variant) % 4];
            s.rbox(3.0, 0.62, 1.4, 0.2, c, [x, y + 0.12, -2.6]);
            s.rbox(1.75, 0.6, 1.25, 0.22, c, [x - 0.1, y + 0.62, -2.6]);
            s.box(0.72, 0.34, 1.28, 0x2c3d48, [x - 0.5, y + 0.64, -2.6]);
            s.box(0.66, 0.34, 1.28, 0x2c3d48, [x + 0.3, y + 0.64, -2.6]);
            for (const q of [-0.95, 0.95]) {
              s.cyl(0.3, 0.3, 0.16, 0x1f262b, [x + q, y - 0.14, -1.9], [Math.PI / 2, 0, 0], 14);
              s.cyl(0.13, 0.13, 0.18, 0xaab6ba, [x + q, y - 0.14, -1.89], [Math.PI / 2, 0, 0], 8);
            }
            g.box(0.08, 0.16, 0.3, 0xffe9b0, [x + 1.5, y + 0.2, -2.2], [0, 0, 0], 0);
          } else {
            // 一整排機車
            for (let q = 0; q < 3; q++) {
              const mx = x - 1.1 + q * 1.1;
              const c = [0xc7b04a, 0x9c4b58, 0x4f8294][q];
              for (const u of [-0.36, 0.36]) s.cyl(0.21, 0.21, 0.12, 0x1f262b, [mx + u, y - 0.18, -2.2], [Math.PI / 2, 0, 0], 12);
              s.rbox(0.62, 0.3, 0.3, 0.1, c, [mx - 0.14, y + 0.12, -2.2]);
              s.rbox(0.42, 0.09, 0.28, 0.04, 0x2a2f36, [mx - 0.16, y + 0.32, -2.2]);
              s.rbox(0.12, 0.66, 0.26, 0.05, c, [mx + 0.3, y + 0.24, -2.2], [0, 0, 0.25]);
              s.box(0.06, 0.05, 0.6, 0x2a2f36, [mx + 0.22, y + 0.6, -2.2]);
            }
          }
        }
      }
      signs.push(signQuad(3, d < 0 ? 0 : 1, outX(d, 3), -2.0, -1.9, 0.8));
      signs.push(signQuad(3, d < 0 ? 3 : 2, d < 0 ? outX(d, -0.35) : outX(d, 1.4), -5.9, -1.4, d < 0 ? 1.15 : 0.75));
    }
  } else {
    for (let i = 0; i < 9; i++) s.ball(r.range(0.7, 1.3), i % 2 ? 0x643a4a : 0x764858, [r.range(-4.4, 4.4), -i - 0.4, BACK + 0.1], [1.4, 0.8, 0.4], 0.3, 9);
    for (const d of sides) {
      for (let i = 0; i < 2; i++) {
        const y = -3.4 - i * 4.5;
        for (let q = 0; q < 8; q++) s.ball(r.range(0.6, 1.15), [0x5c3444, 0x6d4050, 0x7b4a58][q % 3], [outX(d, q * 1.35), y - 0.9, r.range(-2.7, -2)], [1.3, 0.85, 1], 0.4, 9);
        // 冒煙的池子與木桶、竹籬、燈籠
        g.box(7.4, 0.12, 2.2, i === variant ? 0x4fb3a8 : 0xd0864a, [outX(d, 4.6), y - 0.28, -3], [0, 0, 0], 0);
        for (let q = 0; q < 13; q++) s.cyl(0.13, 0.13, 2.1, q % 2 ? 0x8a6a45 : 0x7a5c3d, [outX(d, 0.6 + q * 0.75), y + 0.9, -4.4], [0, 0, 0], 7);
        for (const u of [0.5, 1.5]) s.box(9.6, 0.1, 0.1, 0x5a3f30, [outX(d, 5), y + u, -4.25]);
        s.cyl(0.36, 0.3, 0.46, 0xb9824e, [outX(d, 1.1), y + 0.12, -2.1], [0, 0, 0], 12);
        s.torus(0.35, 0.03, 0x5a3f30, [outX(d, 1.1), y + 0.14, -2.1], [Math.PI / 2, 0, 0]);
        for (const u of [2.8, 6.8]) {
          s.box(0.12, 1.7, 0.12, 0x4a2f2a, [outX(d, u), y + 0.5, -1.9]);
          s.box(0.7, 0.1, 0.7, 0x4a2f2a, [outX(d, u), y + 1.5, -1.9]);
          g.box(0.46, 0.55, 0.46, 0xffc06a, [outX(d, u), y + 1.15, -1.9], [0, 0, 0], 0.25);
        }
        // 泡湯的猴子
        const mx = outX(d, 4.7);
        s.ball(0.34, 0xa58a78, [mx, y + 0.08, -2.4], [1, 1, 0.9], 0.2, 12);
        s.ball(0.22, 0xe29a86, [mx, y + 0.05, -2.16], [1, 0.95, 0.6], 0, 10);
        s.rbox(0.42, 0.1, 0.3, 0.04, 0xf4efe4, [mx, y + 0.42, -2.35]);
        for (const u of [-0.08, 0.08]) s.box(0.09, 0.025, 0.02, 0x3a2420, [mx + u, y + 0.1, -2.01], [0, 0, 0], 0);
      }
      signs.push(signQuad(4, d < 0 ? 0 : 2, outX(d, 3.2), -6.0 + variant, -0.9, 0.8));
      signs.push(signQuad(4, d < 0 ? 1 : 3, outX(d, -0.35), -4.6, -0.8, 1.15));
    }
  }

  const merged = mergeSigns(signs);
  return { solid: s.build(), glow: g.empty ? null : g.build(), signs: merged };
}

function mergeSigns(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  for (const g0 of list) {
    const g = g0.toNonIndexed();
    pos.push(...(g.attributes.position.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    g.dispose();
    g0.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

interface Chunk {
  index: number;
  root: THREE.Group;
  solid: THREE.Mesh;
  glow: THREE.Mesh;
  signs: THREE.Mesh;
}

/** 背景以固定高度的區塊接續；只有 5 個物件輪流使用 */
export class Backdrop {
  readonly group = new THREE.Group();
  private built = new Map<string, Built>();
  private chunks: Chunk[] = [];
  private empty = new THREE.BufferGeometry();

  constructor() {
    const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xd6d2dc });
    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
    const signMat = new THREE.MeshBasicMaterial({ map: signAtlas(), fog: true, color: 0xd8d0d8 });
    for (let i = 0; i < 5; i++) {
      const root = new THREE.Group();
      const c: Chunk = {
        index: -1,
        root,
        solid: new THREE.Mesh(this.empty, solidMat),
        glow: new THREE.Mesh(this.empty, glowMat),
        signs: new THREE.Mesh(this.empty, signMat),
      };
      root.add(c.solid, c.glow, c.signs);
      root.visible = false;
      this.group.add(root);
      this.chunks.push(c);
    }
  }

  private get(theme: number, variant: number): Built {
    const key = `${theme}-${variant}`;
    let b = this.built.get(key);
    if (!b) {
      b = build(theme, variant);
      this.built.set(key, b);
    }
    return b;
  }

  /** 預先建好下一個主題，避免換主題時頓一下 */
  warm(theme: number): void {
    for (let v = 0; v < VARIANTS; v++) {
      if (!this.built.has(`${theme}-${v}`)) {
        this.get(theme, v);
        return;
      }
    }
  }

  reset(): void {
    for (const c of this.chunks) c.index = -99;
  }

  update(topY: number, bottomY: number, rows: readonly Row[], rowAt: (y: number) => number): void {
    const a = Math.floor(topY / CHUNK_H);
    const b = Math.floor(bottomY / CHUNK_H);
    for (const c of this.chunks) if (c.index < a || c.index > b) c.root.visible = false;
    for (let i = a; i <= b; i++) {
      if (this.chunks.some((c) => c.index === i && c.root.visible)) continue;
      const free = this.chunks.find((c) => !c.root.visible);
      if (!free) break;
      const mid = (i + 0.35) * CHUNK_H;
      const theme = themeOf(mid <= 0 ? 0 : rows[rowAt(mid)].floor);
      const built = this.get(theme, ((i % VARIANTS) + VARIANTS) % VARIANTS);
      free.index = i;
      free.solid.geometry = built.solid;
      free.glow.geometry = built.glow ?? this.empty;
      free.glow.visible = built.glow !== null;
      free.signs.geometry = built.signs;
      free.root.position.y = -i * CHUNK_H;
      free.root.visible = true;
    }
  }
}
