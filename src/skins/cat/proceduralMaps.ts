import * as THREE from 'three';

/**
 * Photorealistic golden-hour Taipei 101 sunset skyline seen through the Venetian blinds
 * and framed in the wall art print (homage to docs/concept/01-opening.png).
 */
export function createTaipeiSkylineTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich golden-hour atmospheric sunset sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#465d78');
  sky.addColorStop(0.22, '#7b7c8a');
  sky.addColorStop(0.45, '#d18e62');
  sky.addColorStop(0.68, '#f5b873');
  sky.addColorStop(0.84, '#ffe1a8');
  sky.addColorStop(1.0, '#d98952');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Molten golden sun glow low behind Xiangshan horizon
  const sunX = w * 0.34;
  const sunY = h * 0.67;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 460);
  sunGlow.addColorStop(0.0, 'rgba(255, 250, 224, 0.96)');
  sunGlow.addColorStop(0.22, 'rgba(255, 214, 138, 0.72)');
  sunGlow.addColorStop(0.55, 'rgba(255, 162, 86, 0.28)');
  sunGlow.addColorStop(1.0, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Dramatic backlit sunset clouds (warm underside, deep cool-violet tops)
  const clouds = [
    [180, 230, 240, 34, 0.45],
    [680, 190, 290, 42, 0.42],
    [420, 320, 340, 36, 0.38],
    [790, 370, 220, 28, 0.35],
    [220, 420, 260, 26, 0.32],
  ];
  for (const [cx, cy, rx, ry, alpha] of clouds) {
    const topGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    topGrad.addColorStop(0, `rgba(74, 72, 92, ${alpha})`);
    topGrad.addColorStop(0.65, `rgba(218, 128, 78, ${alpha * 1.1})`);
    topGrad.addColorStop(1, `rgba(255, 214, 145, ${alpha * 1.25})`);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant misty Yangmingshan / Xiangshan layered mountain silhouettes
  ctx.fillStyle = 'rgba(116, 98, 102, 0.58)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.18, h * 0.62, w * 0.38, h * 0.69);
  ctx.quadraticCurveTo(w * 0.65, h * 0.64, w, h * 0.71);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(84, 72, 74, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.79);
  ctx.quadraticCurveTo(w * 0.28, h * 0.71, w * 0.54, h * 0.77);
  ctx.quadraticCurveTo(w * 0.78, h * 0.72, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Iconic Taipei 101 Silhouette (crisp architectural tiers + warm sunset rim light)
  const tx = w * 0.53;
  const baseY = h * 0.92;
  ctx.fillStyle = '#475c6a';

  // Needle & pinnacle
  ctx.fillRect(tx - 3, h * 0.21, 6, h * 0.08);
  ctx.fillRect(tx - 10, h * 0.28, 20, h * 0.045);
  ctx.fillRect(tx - 16, h * 0.32, 32, h * 0.042);

  // 8 iconic flared ruyi pagoda segments
  for (let tier = 0; tier < 8; tier++) {
    const yTop = h * 0.358 + tier * 39;
    const topW = 54;
    const botW = 40;
    ctx.fillStyle = '#465d6c';
    ctx.beginPath();
    ctx.moveTo(tx - topW / 2, yTop);
    ctx.lineTo(tx + topW / 2, yTop);
    ctx.lineTo(tx + botW / 2, yTop + 37);
    ctx.lineTo(tx - botW / 2, yTop + 37);
    ctx.closePath();
    ctx.fill();

    // Warm sunset specular rim on left facade
    ctx.fillStyle = 'rgba(255, 208, 138, 0.65)';
    ctx.beginPath();
    ctx.moveTo(tx - topW / 2, yTop);
    ctx.lineTo(tx - topW / 2 + 8, yTop);
    ctx.lineTo(tx - botW / 2 + 7, yTop + 37);
    ctx.lineTo(tx - botW / 2, yTop + 37);
    ctx.closePath();
    ctx.fill();

    // Subtle glass curtain horizontal bands
    ctx.fillStyle = 'rgba(255, 232, 188, 0.25)';
    ctx.fillRect(tx - botW / 2 + 4, yTop + 14, botW - 8, 2);
  }
  // Tapered podium base
  ctx.fillStyle = '#3c4e59';
  ctx.fillRect(tx - 34, h * 0.67, 68, baseY - h * 0.67);

  // Dense foreground Taipei city skyline with warm sunlit edges & tiny glowing office windows
  for (let i = 0; i < 42; i++) {
    const bx = i * 26 - 10;
    const bh = 95 + ((i * 73) % 165);
    const bw = 20 + ((i * 19) % 24);
    ctx.fillStyle = i % 3 === 0 ? '#4d413e' : i % 3 === 1 ? '#5b4b45' : '#3d3739';
    ctx.fillRect(bx, h - bh, bw, bh);

    // Golden sunset rim edge on left side of each building
    ctx.fillStyle = 'rgba(255, 198, 128, 0.42)';
    ctx.fillRect(bx, h - bh, 3, bh);

    // Subtle warm lit windows
    ctx.fillStyle = 'rgba(255, 224, 158, 0.45)';
    for (let wy = h - bh + 12; wy < h - 14; wy += 12) {
      if ((wy + i * 7) % 3 === 0) {
        ctx.fillRect(bx + 5, wy, Math.max(4, bw - 10), 3);
      }
    }
  }

  // Atmospheric golden sunset mist near horizon
  const haze = ctx.createLinearGradient(0, h * 0.52, 0, h);
  haze.addColorStop(0, 'rgba(255, 198, 130, 0)');
  haze.addColorStop(0.55, 'rgba(255, 184, 114, 0.28)');
  haze.addColorStop(1, 'rgba(72, 46, 32, 0.42)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Dual-pane ultrawide monitor texture:
 * Left: dark TypeScript/UE5 IDE; Right: 3D DCC viewport with metallic chrome sphere on floor grid.
 */
export function createMonitorScreenTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, w, h);

  // Top menu bar
  ctx.fillStyle = '#1a202c';
  ctx.fillRect(0, 0, w, 24);

  // Left pane: Sidebar + Code lines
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

  // Center pane divider
  ctx.fillStyle = '#2a3342';
  ctx.fillRect(w * 0.52, 24, 4, h - 24);

  // Right pane: 3D PBR Viewport (exact homage to 01-opening.png)
  const rx = w * 0.525;
  const rw = w - rx;
  const bg = ctx.createLinearGradient(rx, 24, rx, h);
  bg.addColorStop(0, '#2a303c');
  bg.addColorStop(0.62, '#1e232c');
  bg.addColorStop(1, '#111419');
  ctx.fillStyle = bg;
  ctx.fillRect(rx, 24, rw, h - 24);

  // Perspective floor grid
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

  // Glossy metallic PBR sphere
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
 * Tactile stoneware ceramic micro-bump texture for glazed mugs.
 */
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

/**
 * Subtle matte architectural plaster wall micro-bump & roughness map.
 */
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

/**
 * Textured lunar surface emissive map for the warm bookshelf moon lamp.
 */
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
