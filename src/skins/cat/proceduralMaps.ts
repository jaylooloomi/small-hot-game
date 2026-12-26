import * as THREE from 'three';
import { RoomStyle, TimeOfDay } from './roomThemes';

/**
 * Photorealistic Taipei 101 skyline supporting Day, Golden-Hour Sunset, and Neon Night!
 */
export function createTaipeiSkylineTexture(time: TimeOfDay = 'sunset'): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (time === 'day') {
    sky.addColorStop(0.0, '#2f78c4');
    sky.addColorStop(0.32, '#5ca4e6');
    sky.addColorStop(0.65, '#a8d5f7');
    sky.addColorStop(0.88, '#e3f1fc');
    sky.addColorStop(1.0, '#d8e6f0');
  } else if (time === 'night') {
    sky.addColorStop(0.0, '#050914');
    sky.addColorStop(0.35, '#0b142c');
    sky.addColorStop(0.68, '#162547');
    sky.addColorStop(0.9, '#233052');
    sky.addColorStop(1.0, '#2a2b44');
  } else {
    sky.addColorStop(0.0, '#465d78');
    sky.addColorStop(0.22, '#7b7c8a');
    sky.addColorStop(0.45, '#d18e62');
    sky.addColorStop(0.68, '#f5b873');
    sky.addColorStop(0.84, '#ffe1a8');
    sky.addColorStop(1.0, '#d98952');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // 2. Celestial body / Clouds / Stars
  if (time === 'night') {
    // Twinkling stars
    for (let i = 0; i < 120; i++) {
      const sx = (i * 197 + 43) % w;
      const sy = (i * 113 + 29) % Math.floor(h * 0.58);
      const sr = 0.8 + (i % 3) * 0.6;
      ctx.fillStyle = `rgba(225, 238, 255, ${0.35 + (i % 5) * 0.14})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soft glowing moonlight halo + crescent moon
    const mx = w * 0.28;
    const my = h * 0.26;
    const moonGlow = ctx.createRadialGradient(mx, my, 10, mx, my, 170);
    moonGlow.addColorStop(0, 'rgba(210, 230, 255, 0.55)');
    moonGlow.addColorStop(0.4, 'rgba(120, 165, 235, 0.22)');
    moonGlow.addColorStop(1, 'rgba(80, 120, 200, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#eef5ff';
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#091126';
    ctx.beginPath();
    ctx.arc(mx + 9, my - 5, 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sunX = time === 'day' ? w * 0.26 : w * 0.34;
    const sunY = time === 'day' ? h * 0.28 : h * 0.67;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 440);
    if (time === 'day') {
      sunGlow.addColorStop(0.0, 'rgba(255, 255, 245, 0.95)');
      sunGlow.addColorStop(0.25, 'rgba(255, 248, 220, 0.45)');
      sunGlow.addColorStop(1.0, 'rgba(220, 240, 255, 0)');
    } else {
      sunGlow.addColorStop(0.0, 'rgba(255, 250, 224, 0.96)');
      sunGlow.addColorStop(0.22, 'rgba(255, 214, 138, 0.72)');
      sunGlow.addColorStop(0.55, 'rgba(255, 162, 86, 0.28)');
      sunGlow.addColorStop(1.0, 'rgba(255, 140, 66, 0)');
    }
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Clouds
    const clouds = [
      [180, 230, 240, 34, 0.45],
      [680, 190, 290, 42, 0.42],
      [420, 320, 340, 36, 0.38],
      [790, 370, 220, 28, 0.35],
      [220, 420, 260, 26, 0.32],
    ];
    for (const [cx, cy, rx, ry, alpha] of clouds) {
      const cg = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
      if (time === 'day') {
        cg.addColorStop(0, `rgba(255, 255, 255, ${alpha * 1.65})`);
        cg.addColorStop(0.75, `rgba(232, 242, 252, ${alpha * 1.2})`);
        cg.addColorStop(1, `rgba(185, 206, 228, ${alpha * 0.75})`);
      } else {
        cg.addColorStop(0, `rgba(74, 72, 92, ${alpha})`);
        cg.addColorStop(0.65, `rgba(218, 128, 78, ${alpha * 1.1})`);
        cg.addColorStop(1, `rgba(255, 214, 145, ${alpha * 1.25})`);
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Layered Xiangshan / Yangmingshan mountain ridges
  ctx.fillStyle =
    time === 'day'
      ? 'rgba(104, 142, 134, 0.56)'
      : time === 'night'
        ? 'rgba(14, 22, 42, 0.85)'
        : 'rgba(116, 98, 102, 0.58)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.18, h * 0.62, w * 0.38, h * 0.69);
  ctx.quadraticCurveTo(w * 0.65, h * 0.64, w, h * 0.71);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle =
    time === 'day'
      ? 'rgba(78, 118, 98, 0.72)'
      : time === 'night'
        ? 'rgba(9, 15, 30, 0.92)'
        : 'rgba(84, 72, 74, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.79);
  ctx.quadraticCurveTo(w * 0.28, h * 0.71, w * 0.54, h * 0.77);
  ctx.quadraticCurveTo(w * 0.78, h * 0.72, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 4. Iconic Taipei 101 Silhouette
  const tx = w * 0.53;
  const baseY = h * 0.92;
  const towerFill = time === 'day' ? '#588296' : time === 'night' ? '#142038' : '#465d6c';
  const rimFill =
    time === 'day'
      ? 'rgba(230, 248, 255, 0.72)'
      : time === 'night'
        ? 'rgba(110, 215, 255, 0.55)'
        : 'rgba(255, 208, 138, 0.65)';

  ctx.fillStyle = towerFill;
  ctx.fillRect(tx - 3, h * 0.21, 6, h * 0.08);
  ctx.fillRect(tx - 10, h * 0.28, 20, h * 0.045);
  ctx.fillRect(tx - 16, h * 0.32, 32, h * 0.042);

  // Night red aviation beacon on top of Taipei 101 spire!
  if (time === 'night') {
    const beacon = ctx.createRadialGradient(tx, h * 0.21, 1, tx, h * 0.21, 18);
    beacon.addColorStop(0, 'rgba(255, 80, 80, 1)');
    beacon.addColorStop(1, 'rgba(255, 50, 50, 0)');
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(tx, h * 0.21, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let tier = 0; tier < 8; tier++) {
    const yTop = h * 0.358 + tier * 39;
    const topW = 54;
    const botW = 40;
    ctx.fillStyle = towerFill;
    ctx.beginPath();
    ctx.moveTo(tx - topW / 2, yTop);
    ctx.lineTo(tx + topW / 2, yTop);
    ctx.lineTo(tx + botW / 2, yTop + 37);
    ctx.lineTo(tx - botW / 2, yTop + 37);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rimFill;
    ctx.beginPath();
    ctx.moveTo(tx - topW / 2, yTop);
    ctx.lineTo(tx - topW / 2 + 7, yTop);
    ctx.lineTo(tx - botW / 2 + 6, yTop + 37);
    ctx.lineTo(tx - botW / 2, yTop + 37);
    ctx.closePath();
    ctx.fill();

    // Glowing architectural tier bands (iconic golden-amber Taipei 101 night lights!)
    ctx.fillStyle =
      time === 'night'
        ? 'rgba(255, 214, 118, 0.85)'
        : time === 'day'
          ? 'rgba(220, 245, 255, 0.45)'
          : 'rgba(255, 232, 188, 0.25)';
    ctx.fillRect(tx - topW / 2 + 5, yTop + 3, topW - 10, time === 'night' ? 4 : 2);
    if (time === 'night') {
      ctx.fillStyle = 'rgba(120, 225, 245, 0.55)';
      ctx.fillRect(tx - botW / 2 + 5, yTop + 17, botW - 10, 3);
    }
  }
  ctx.fillStyle = time === 'night' ? '#0e172a' : time === 'day' ? '#4f6e7d' : '#3c4e59';
  ctx.fillRect(tx - 34, h * 0.67, 68, baseY - h * 0.67);

  // 5. Dense Taipei Cityscape
  for (let i = 0; i < 42; i++) {
    const bx = i * 26 - 10;
    const bh = 95 + ((i * 73) % 165);
    const bw = 20 + ((i * 19) % 24);
    if (time === 'day') {
      ctx.fillStyle = i % 3 === 0 ? '#7d8e99' : i % 3 === 1 ? '#8fa0ab' : '#6c7d88';
    } else if (time === 'night') {
      ctx.fillStyle = i % 3 === 0 ? '#0d1426' : i % 3 === 1 ? '#121c33' : '#0a101f';
    } else {
      ctx.fillStyle = i % 3 === 0 ? '#4d413e' : i % 3 === 1 ? '#5b4b45' : '#3d3739';
    }
    ctx.fillRect(bx, h - bh, bw, bh);

    if (time !== 'night') {
      ctx.fillStyle = time === 'day' ? 'rgba(240, 250, 255, 0.45)' : 'rgba(255, 198, 128, 0.42)';
      ctx.fillRect(bx, h - bh, 3, bh);
    }

    // Lit city windows (dramatic sparkling Taipei skyline at night!)
    for (let wy = h - bh + 10; wy < h - 12; wy += 10) {
      if (time === 'night' ? (wy + i * 11) % 2 === 0 : (wy + i * 7) % 4 === 0) {
        ctx.fillStyle =
          time === 'night'
            ? (i + wy) % 5 === 0
              ? 'rgba(130, 215, 255, 0.85)'
              : 'rgba(255, 216, 130, 0.88)'
            : time === 'day'
              ? 'rgba(215, 238, 255, 0.35)'
              : 'rgba(255, 224, 158, 0.45)';
        ctx.fillRect(bx + 4, wy, Math.max(4, bw - 8), 3);
      }
    }
  }

  // 6. Horizon atmospheric mist
  const haze = ctx.createLinearGradient(0, h * 0.52, 0, h);
  if (time === 'day') {
    haze.addColorStop(0, 'rgba(220, 240, 255, 0)');
    haze.addColorStop(0.65, 'rgba(220, 238, 250, 0.25)');
    haze.addColorStop(1, 'rgba(195, 218, 235, 0.38)');
  } else if (time === 'night') {
    haze.addColorStop(0, 'rgba(28, 42, 78, 0)');
    haze.addColorStop(0.7, 'rgba(42, 54, 92, 0.3)');
    haze.addColorStop(1, 'rgba(72, 62, 88, 0.42)');
  } else {
    haze.addColorStop(0, 'rgba(255, 198, 130, 0)');
    haze.addColorStop(0.55, 'rgba(255, 184, 114, 0.28)');
    haze.addColorStop(1, 'rgba(72, 46, 32, 0.42)');
  }
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
/**
 * Dual-pane ultrawide monitor texture:
 * - 'studio': Dark TypeScript/UE5 IDE + 3D DCC metallic sphere viewport
 * - 'girls': Warm cozy aesthetic study desktop (pastel illustration + music player + planner)
 */
export function createMonitorScreenTexture(room: RoomStyle = 'studio'): THREE.CanvasTexture {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (room === 'girls') {
    // Cozy warm dusty-plum & rose-latte dusk wallpaper (rich contrast so ACES never clips to white!)
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#5a3f52');
    bg.addColorStop(0.52, '#8b6074');
    bg.addColorStop(1, '#c48f97');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Top translucent macOS-style menu bar
    ctx.fillStyle = 'rgba(32, 20, 28, 0.55)';
    ctx.fillRect(0, 0, w, 26);

    // Left aesthetic journal / Notion study notes window
    ctx.fillStyle = 'rgba(248, 236, 234, 0.94)';
    ctx.fillRect(46, 52, 434, 340);
    ctx.fillStyle = '#c9788b';
    ctx.fillRect(46, 52, 434, 52);
    // Window traffic-light dots
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = d === 0 ? '#ffd2d8' : d === 1 ? '#ffe6b8' : '#c8ead6';
      ctx.beginPath();
      ctx.arc(72 + d * 18, 78, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 11; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#b85c74' : '#735b63';
      ctx.fillRect(76, 126 + i * 22, 130 + ((i * 53) % 220), 8);
    }

    // Right Lo-Fi Music & Sunset Illustration card
    ctx.fillStyle = 'rgba(46, 32, 42, 0.88)';
    ctx.fillRect(520, 52, 452, 340);
    const artBg = ctx.createLinearGradient(546, 74, 546, 294);
    artBg.addColorStop(0, '#4f3a65');
    artBg.addColorStop(0.55, '#c97b8b');
    artBg.addColorStop(1, '#f2b88b');
    ctx.fillStyle = artBg;
    ctx.fillRect(546, 74, 400, 218);
    // Glowing moon & silhouette hills
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(746, 152, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332238';
    ctx.beginPath();
    ctx.moveTo(546, 292);
    ctx.quadraticCurveTo(646, 236, 746, 266);
    ctx.quadraticCurveTo(846, 292, 946, 240);
    ctx.lineTo(946, 292);
    ctx.closePath();
    ctx.fill();
    // Music progress bar & play controls
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(546, 330, 400, 9);
    ctx.fillStyle = '#f29eb0';
    ctx.fillRect(546, 330, 248, 9);
    ctx.fillStyle = '#fff3f5';
    ctx.beginPath();
    ctx.arc(794, 334.5, 7, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1a202c';
  ctx.fillRect(0, 0, w, 24);

  ctx.fillStyle = '#151b26';
  ctx.fillRect(0, 24, 72, h - 24);
  const colors = ['#7dd3fc', '#c084fc', '#fbbf24', '#86efac', '#94a3b8', '#f87171'];
  for (let row = 0; row < 27; row++) {
    const y = 40 + row * 14;
    const indent = (row % 5) * 14;
    let x = 92 + indent;
    const segs = 2 + (row % 4);
    for (let s = 0; s < segs; s++) {
      const len = 26 + ((row * 17 + s * 31) % 64);
      ctx.fillStyle = colors[(row + s) % colors.length];
      ctx.globalAlpha = 0.78;
      ctx.fillRect(x, y, len, 5);
      x += len + 10;
    }
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#2a3342';
  ctx.fillRect(w * 0.52, 24, 4, h - 24);

  const rx = w * 0.525;
  const rw = w - rx;
  const bg = ctx.createLinearGradient(rx, 24, rx, h);
  bg.addColorStop(0, '#2a303c');
  bg.addColorStop(0.62, '#1e232c');
  bg.addColorStop(1, '#111419');
  ctx.fillStyle = bg;
  ctx.fillRect(rx, 24, rw, h - 24);

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, h * 0.64, rw, h * 0.36);
  ctx.clip();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.25)';
      ctx.fillRect(rx + col * 48, h * 0.64 + row * 22, 48, 22);
    }
  }
  ctx.restore();

  const cx = rx + rw * 0.5;
  const cy = h * 0.54;
  const cr = 74;
  const sphereGrad = ctx.createRadialGradient(cx - 24, cy - 26, 6, cx, cy, cr);
  sphereGrad.addColorStop(0, '#ffffff');
  sphereGrad.addColorStop(0.26, '#e2e8f0');
  sphereGrad.addColorStop(0.62, '#475569');
  sphereGrad.addColorStop(0.9, '#1e293b');
  sphereGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, cr, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
/**
 * Framed pastel floral & golden-arch botanical print for the Girls' Room wall!
 */
export function createGirlsWallArtTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fbf4ee';
  ctx.fillRect(0, 0, w, h);

  // Soft blush arch
  ctx.fillStyle = '#e8c4be';
  ctx.beginPath();
  ctx.arc(w / 2, 270, 150, Math.PI, 0);
  ctx.lineTo(w / 2 + 150, 540);
  ctx.lineTo(w / 2 - 150, 540);
  ctx.closePath();
  ctx.fill();

  // Warm terracotta sun
  ctx.fillStyle = '#d98a73';
  ctx.beginPath();
  ctx.arc(w / 2 + 35, 225, 58, 0, Math.PI * 2);
  ctx.fill();

  // Delicate eucalyptus botanical branch
  ctx.strokeStyle = '#536b58';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 45, 540);
  ctx.quadraticCurveTo(w / 2 - 10, 380, w / 2 + 30, 215);
  ctx.stroke();

  ctx.fillStyle = '#6c8770';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const lx = w / 2 - 35 + t * 62;
    const ly = 500 - t * 265;
    const side = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.ellipse(lx + side * 26, ly, 26, 13, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Woven dusty-rose-linen felt desk mat with fine textile grain & stitched border for Girls' Room.
 */
export function createDeskMatTexture(): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c4a19b';
  ctx.fillRect(0, 0, s, s);

  // Subtle woven linen warp & weft fibers
  for (let y = 0; y < s; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,245,242,0.09)' : 'rgba(92,58,54,0.07)';
    ctx.fillRect(0, y, s, 1);
  }
  for (let x = 0; x < s; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,244,240,0.07)' : 'rgba(84,52,48,0.06)';
    ctx.fillRect(x, 0, 1, s);
  }

  // Organic felt speckle grain
  for (let i = 0; i < 2400; i++) {
    const px = (i * 197) % s;
    const py = (i * 353) % s;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,246,242,0.12)' : 'rgba(98,64,58,0.1)';
    ctx.fillRect(px, py, 2, 1);
  }

  // Delicate stitched cream border inset
  ctx.strokeStyle = 'rgba(246, 232, 224, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(18, 18, s - 36, s - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cozy minimalist Polaroid snapshot textures clipped along the Girls' Room fairy light wall.
 */
export function createPolaroidTexture(variant: 0 | 1 | 2): THREE.CanvasTexture {
  const w = 192;
  const h = 232;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm matte Polaroid white paper frame
  ctx.fillStyle = '#f8f2ec';
  ctx.fillRect(0, 0, w, h);

  const px = 14;
  const py = 14;
  const pw = w - 28;
  const ph = 158;

  if (variant === 0) {
    // Sunset ocean horizon
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#c88ea7');
    g.addColorStop(0.55, '#f2b898');
    g.addColorStop(0.56, '#6e7e98');
    g.addColorStop(1, '#4b5a73');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(px + pw * 0.55, py + ph * 0.44, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    // Cute cat silhouette in sunlit window
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#f3d4c2');
    g.addColorStop(1, '#d89b84');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#5c4036';
    ctx.beginPath();
    ctx.arc(px + pw * 0.5, py + ph * 0.72, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + pw * 0.5, py + ph * 0.46, 18, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.38, py + ph * 0.42);
    ctx.lineTo(px + pw * 0.41, py + ph * 0.28);
    ctx.lineTo(px + pw * 0.48, py + ph * 0.38);
    ctx.moveTo(px + pw * 0.62, py + ph * 0.42);
    ctx.lineTo(px + pw * 0.59, py + ph * 0.28);
    ctx.lineTo(px + pw * 0.52, py + ph * 0.38);
    ctx.fill();
  } else {
    // Pastel cherry blossoms against soft blue sky
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#9bc2df');
    g.addColorStop(1, '#e8dce6');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#6c4f48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, py + ph * 0.7);
    ctx.quadraticCurveTo(px + pw * 0.45, py + ph * 0.48, px + pw * 0.85, py + ph * 0.25);
    ctx.stroke();
    for (let b = 0; b < 14; b++) {
      ctx.fillStyle = b % 2 === 0 ? '#f7c5d2' : '#fce4ec';
      ctx.beginPath();
      ctx.arc(px + 25 + ((b * 37) % 120), py + 28 + ((b * 29) % 88), 9 + (b % 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Recolors a GLB's original PBR albedo texture on an offscreen canvas ONCE so Girls' Room
 * furniture (cream lacquer bookshelf + pastel books, oat-blush woven chair) preserves 100%
 * of the original ambient occlusion, wood/fabric grain, and crevice shading with ZERO chalk flatness!
 */
export function recolorTextureForGirls(
  source: THREE.Texture,
  kind: 'shelf' | 'chair'
): THREE.CanvasTexture | null {
  const img = source.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || !('width' in img) || !img.width || !img.height) return null;

  const w = Math.min(512, img.width);
  const h = Math.min(512, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (kind === 'shelf') {
      // Preserve dark book-gap AO & wood grain while shifting deep teal -> warm cream lacquer & pastel spines!
      const tealness = Math.max(0, g + b - 2 * r);
      const shade = Math.min(1, 0.34 + Math.pow(lum, 0.58) * 0.72);
      if (tealness > 0.16 && lum < 0.36) {
        // Bookshelf frame & dark teal books -> warm creamy ivory lacquer with soft blush/oat undertone
        d[i] = Math.min(255, Math.round(240 * shade));
        d[i + 1] = Math.min(255, Math.round(226 * shade));
        d[i + 2] = Math.min(255, Math.round(216 * shade));
      } else if (g > r + 0.04 && g > b) {
        // Sage vase / greenish accents -> soft celadon-sage pastel!
        d[i] = Math.min(255, Math.round(182 * shade));
        d[i + 1] = Math.min(255, Math.round(206 * shade));
        d[i + 2] = Math.min(255, Math.round(188 * shade));
      } else {
        // Lighter book pages / highlights -> dusty rose-blush & warm linen accents
        d[i] = Math.min(255, Math.round(234 * shade));
        d[i + 1] = Math.min(255, Math.round(202 * shade));
        d[i + 2] = Math.min(255, Math.round(204 * shade));
      }
    } else {
      // Dark ergonomic chair -> cozy woven oat-blush upholstery preserving stitch & mesh contrast
      const shade = Math.min(1, 0.38 + Math.pow(lum, 0.52) * 0.68);
      d[i] = Math.min(255, Math.round(220 * shade));
      d[i + 1] = Math.min(255, Math.round(196 * shade));
      d[i + 2] = Math.min(255, Math.round(192 * shade));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = source.flipY;
  tex.wrapS = source.wrapS;
  tex.wrapT = source.wrapT;
  tex.needsUpdate = true;
  return tex;
}

export function createCeramicBumpTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 120 + Math.floor(Math.random() * 18);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createPlasterWallBumpTexture(): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 400; i++) {
    const x = (i * 137) % s;
    const y = (i * 251) % s;
    const r = 12 + (i % 34);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const val = i % 2 === 0 ? 'rgba(150,150,150,0.14)' : 'rgba(105,105,105,0.14)';
    g.addColorStop(0, val);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

export function createMoonLampTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffdfa0';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 65; i++) {
    const x = (i * 83) % s;
    const y = (i * 149) % s;
    const r = 5 + (i % 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 130, 62, 0.28)' : 'rgba(255, 248, 224, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft circular radial bokeh glow sprite so floating sunlit dust motes look dreamy & cinematic
 * instead of hard raw WebGL point squares!
 */
export function createSoftBokehTexture(): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255, 252, 240, 1.0)');
  g.addColorStop(0.32, 'rgba(255, 236, 198, 0.78)');
  g.addColorStop(0.68, 'rgba(255, 214, 150, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 200, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Delicate translucent wispy ginger/cream cat-fur tuft sprite so floating petted fur
 * looks airy & silky rather than solid oval blobs!
 */
export function createWispyFurTuftTexture(tint: string): THREE.CanvasTexture {
  const w = 96;
  const h = 48;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const spreadY = (i - 6.5) * 2.1;
    const curveY = Math.sin(i * 1.1) * 6;
    ctx.strokeStyle = tint;
    ctx.globalAlpha = 0.25 + (1 - Math.abs(i - 6.5) / 7.5) * 0.52;
    ctx.lineWidth = 1.1 + (i % 3) * 0.6;
    ctx.beginPath();
    ctx.moveTo(10 + (i % 4) * 3, h / 2 + spreadY * 0.7);
    ctx.quadraticCurveTo(w * 0.48, h / 2 + curveY + spreadY * 0.35, w - 10 - (i % 3) * 4, h / 2 + spreadY * 0.9);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Photorealistic warm Taipei oak/walnut hardwood plank floor texture for the Floor Crash-Cam PiP!
 */
export function createWoodFloorTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(0, 0, w, h);

  const plankH = 64;
  const plankShades = ['#66462e', '#583b26', '#6e4d34', '#503421', '#62422b'];
  for (let row = 0; row < h / plankH; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 180 + ((row * 73) % 90);
    for (let seg = -1; seg <= 2; seg++) {
      const x = seg * 256 + (offset % 256);
      ctx.fillStyle = plankShades[(row * 3 + seg + 6) % plankShades.length];
      ctx.fillRect(x, y, 254, plankH - 2);

      // Subtle warm wood grain lines
      for (let g = 0; g < 16; g++) {
        const gy = y + 3 + (g / 16) * (plankH - 6);
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(32, 17, 8, 0.22)' : 'rgba(225, 178, 128, 0.1)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + 85, gy + Math.sin(row + g) * 2.5, x + 170, gy - Math.cos(row + g) * 2.5, x + 254, gy);
        ctx.stroke();
      }
      // Plank end seam
      ctx.fillStyle = 'rgba(22, 11, 5, 0.55)';
      ctx.fillRect(x + 253, y, 2, plankH);
    }
    // Horizontal plank bevel seam
    ctx.fillStyle = 'rgba(20, 10, 4, 0.62)';
    ctx.fillRect(0, y + plankH - 2, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

/**
 * Organic multi-lobe splash puddle / potting-soil / ink splatter decal for persistent floor wreckage.
 */
export function createLiquidSplatterTexture(
  kind: 'coffee' | 'water' | 'soil' | 'ink'
): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const cx = s / 2;
  const cy = s / 2;

  const palette = {
    coffee: { main: 'rgba(42, 19, 6, 0.92)', edge: 'rgba(92, 46, 15, 0.72)', spec: 'rgba(255, 224, 175, 0.28)' },
    water: { main: 'rgba(130, 196, 224, 0.48)', edge: 'rgba(195, 232, 248, 0.62)', spec: 'rgba(255, 255, 255, 0.45)' },
    soil: { main: 'rgba(54, 36, 20, 0.94)', edge: 'rgba(84, 58, 34, 0.78)', spec: 'rgba(122, 88, 52, 0.35)' },
    ink: { main: 'rgba(18, 36, 86, 0.92)', edge: 'rgba(37, 78, 168, 0.72)', spec: 'rgba(148, 190, 255, 0.22)' },
  }[kind];

  // Irregular splash body
  ctx.beginPath();
  const lobes = 18;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const r = 56 + Math.sin(i * 2.7) * 18 + Math.cos(i * 4.3) * 12;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx - 8, cy - 8, 8, cx, cy, 86);
  grad.addColorStop(0, palette.main);
  grad.addColorStop(0.75, palette.edge);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Radiating splash droplets / soil granules
  const dropCount = kind === 'soil' ? 42 : 24;
  for (let i = 0; i < dropCount; i++) {
    const a = (i / dropCount) * Math.PI * 2 + (i % 3) * 0.14;
    const dist = 54 + ((i * 37) % 58);
    const rx = (kind === 'soil' ? 3 : 4) + ((i * 19) % 8);
    const ry = kind === 'soil' ? rx * 0.9 : rx * 1.55;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? palette.edge : palette.main;
    ctx.beginPath();
    ctx.ellipse(0, 0, ry, rx * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Glossy liquid highlight arc
  if (kind !== 'soil') {
    ctx.fillStyle = palette.spec;
    ctx.beginPath();
    ctx.ellipse(cx - 18, cy - 16, 22, 9, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Spiderweb shattered glass + cyan glitch LCD screen texture for smashed phones & laptops on the floor!
 */
export function createCrackedScreenTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Dark broken LCD base + vertical glitch bands
  ctx.fillStyle = '#0d1520';
  ctx.fillRect(0, 0, w, h);
  const glitchColors = ['#38bdf8', '#f43f5e', '#a855f7', '#22d3ee', '#fbbf24'];
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = glitchColors[i % glitchColors.length];
    ctx.globalAlpha = 0.25 + (i % 3) * 0.18;
    ctx.fillRect(18 + ((i * 31) % (w - 36)), 0, 3 + (i % 5) * 3, h);
  }
  ctx.globalAlpha = 1;

  // Impact spiderweb point
  const ix = w * 0.62;
  const iy = h * 0.44;
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.92)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 15; r++) {
    const a = (r / 15) * Math.PI * 2 + (r % 2) * 0.1;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    const midX = ix + Math.cos(a) * 48 + Math.sin(r * 3) * 7;
    const midY = iy + Math.sin(a) * 48 + Math.cos(r * 2) * 7;
    ctx.lineTo(midX, midY);
    ctx.lineTo(ix + Math.cos(a + 0.06) * 145, iy + Math.sin(a + 0.06) * 145);
    ctx.stroke();
  }
  // Concentric fracture rings
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(210, 244, 255, 0.72)';
  for (const rad of [16, 34, 58, 86]) {
    ctx.beginPath();
    for (let s = 0; s <= 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      const rr = rad + Math.sin(s * 3.1 + rad) * 4;
      const px = ix + Math.cos(a) * rr;
      const py = iy + Math.sin(a) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // Bright crack impact core
  const core = ctx.createRadialGradient(ix, iy, 1, ix, iy, 16);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  core.addColorStop(0.5, 'rgba(125, 211, 252, 0.65)');
  core.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(ix, iy, 16, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
