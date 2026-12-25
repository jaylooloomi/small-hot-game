import * as THREE from 'three';

/**
 * Generates a high-resolution Taipei golden-hour sunset skyline texture (with Taipei 101)
 * placed outside the Venetian blinds window. Strictly procedural — never uses concept images.
 */
export function createTaipeiSkylineTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm Taipei golden-hour sunset gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#6e9ec2');
  sky.addColorStop(0.28, '#c5b7b4');
  sky.addColorStop(0.5, '#f4ba7c');
  sky.addColorStop(0.68, '#ff9c4e');
  sky.addColorStop(0.84, '#df7644');
  sky.addColorStop(1.0, '#5a3a2d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft warm sunset glow halo
  const sun = ctx.createRadialGradient(w * 0.25, h * 0.62, 10, w * 0.25, h * 0.62, 420);
  sun.addColorStop(0, 'rgba(255, 240, 195, 0.92)');
  sun.addColorStop(0.45, 'rgba(255, 180, 96, 0.45)');
  sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit sunset clouds
  ctx.fillStyle = 'rgba(255, 218, 175, 0.35)';
  for (let i = 0; i < 14; i++) {
    const cx = (i * 97 + 40) % w;
    const cy = 140 + (i % 5) * 65;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130 + (i % 3) * 50, 18 + (i % 4) * 6, -0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant Yangmingshan / Xiangshan mountain silhouette
  ctx.fillStyle = 'rgba(130, 88, 72, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.66);
  ctx.quadraticCurveTo(w * 0.24, h * 0.56, w * 0.48, h * 0.63);
  ctx.quadraticCurveTo(w * 0.74, h * 0.54, w, h * 0.61);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Iconic Taipei 101 segmented pagoda silhouette (center-right of window)
  const tx = w * 0.56;
  const baseY = h * 0.85;
  ctx.fillStyle = '#4e6776';
  // Spire
  ctx.fillRect(tx - 2.5, h * 0.22, 5, h * 0.08);
  ctx.fillRect(tx - 7, h * 0.29, 14, h * 0.045);
  ctx.fillRect(tx - 14, h * 0.33, 28, h * 0.04);

  // 8 stacked flared ruyi tiers
  for (let tier = 0; tier < 8; tier++) {
    const yTop = h * 0.37 + tier * 39;
    const topW = 48;
    const botW = 36;
    ctx.beginPath();
    ctx.moveTo(tx - topW / 2, yTop);
    ctx.lineTo(tx + topW / 2, yTop);
    ctx.lineTo(tx + botW / 2, yTop + 37);
    ctx.lineTo(tx - botW / 2, yTop + 37);
    ctx.closePath();
    ctx.fill();

    // Warm sunset rim highlight on left edge of tower
    ctx.fillStyle = 'rgba(255, 198, 128, 0.48)';
    ctx.fillRect(tx - topW / 2, yTop, 5, 36);
    ctx.fillStyle = '#4e6776';
  }
  // Podium base
  ctx.fillRect(tx - 32, h * 0.68, 64, baseY - h * 0.68);

  // Midground Taipei apartment & office skyline
  for (let i = 0; i < 36; i++) {
    const bx = i * 30 - 10;
    const bh = 110 + ((i * 73) % 150);
    const bw = 22 + ((i * 19) % 24);
    ctx.fillStyle = i % 3 === 0 ? '#5c4b47' : i % 3 === 1 ? '#6c5a53' : '#4a4344';
    ctx.fillRect(bx, h - bh, bw, bh);
    // Golden sunset rim edge on buildings
    ctx.fillStyle = 'rgba(255, 196, 130, 0.32)';
    ctx.fillRect(bx, h - bh, 3, bh);
  }

  // Atmospheric golden haze veil near horizon
  const haze = ctx.createLinearGradient(0, h * 0.55, 0, h);
  haze.addColorStop(0, 'rgba(255, 190, 125, 0)');
  haze.addColorStop(0.55, 'rgba(255, 180, 110, 0.25)');
  haze.addColorStop(1, 'rgba(92, 58, 42, 0.45)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the dual-pane ultrawide monitor texture:
 * Left side: dark code editor (TypeScript syntax highlights).
 * Right side: 3D DCC viewport with glossy metallic PBR sphere on a grid (homage to 01-opening.png).
 */
export function createMonitorScreenTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Dark IDE chrome
  ctx.fillStyle = '#141820';
  ctx.fillRect(0, 0, w, h);

  // Top title bar
  ctx.fillStyle = '#1d232e';
  ctx.fillRect(0, 0, w, 26);

  // Left pane: Sidebar + Code lines
  ctx.fillStyle = '#181e28';
  ctx.fillRect(0, 26, 76, h - 26);
  const colors = ['#7dd3fc', '#c084fc', '#fbbf24', '#86efac', '#94a3b8', '#f87171'];
  for (let row = 0; row < 26; row++) {
    const y = 44 + row * 14;
    const indent = (row % 5) * 14;
    let x = 96 + indent;
    const segs = 2 + (row % 4);
    for (let s = 0; s < segs; s++) {
      const len = 28 + ((row * 17 + s * 31) % 62);
      ctx.fillStyle = colors[(row + s) % colors.length];
      ctx.globalAlpha = 0.72;
      ctx.fillRect(x, y, len, 6);
      x += len + 10;
    }
  }
  ctx.globalAlpha = 1;

  // Divider
  ctx.fillStyle = '#2c3545';
  ctx.fillRect(w * 0.52, 26, 4, h - 26);

  // Right pane: 3D Blender / Three.js viewport with metallic sphere on checkerboard floor
  const rx = w * 0.525;
  const rw = w - rx;
  const bg = ctx.createLinearGradient(rx, 26, rx, h);
  bg.addColorStop(0, '#272c36');
  bg.addColorStop(0.6, '#1f242c');
  bg.addColorStop(1, '#12151a');
  ctx.fillStyle = bg;
  ctx.fillRect(rx, 26, rw, h - 26);

  // Subtle perspective checkerboard floor
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, h * 0.65, rw, h * 0.35);
  ctx.clip();
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 10; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(rx + col * 48, h * 0.65 + row * 22, 48, 22);
    }
  }
  ctx.restore();

  // Metallic chrome preview sphere
  const cx = rx + rw * 0.5;
  const cy = h * 0.54;
  const cr = 72;
  const sphereGrad = ctx.createRadialGradient(cx - 24, cy - 26, 6, cx, cy, cr);
  sphereGrad.addColorStop(0, '#ffffff');
  sphereGrad.addColorStop(0.28, '#cbd5e1');
  sphereGrad.addColorStop(0.65, '#475569');
  sphereGrad.addColorStop(0.92, '#1e293b');
  sphereGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, cr, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a subtle tactile stoneware glaze micro-bump texture for ceramic mugs.
 */
export function createCeramicBumpTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 122 + Math.floor(Math.random() * 14);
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
