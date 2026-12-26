import * as THREE from 'three';
import { createRealisticYellowMug } from './mugFactory';
import { createMonitorScreenTexture } from './proceduralMaps';

let cachedPorcelainTex: THREE.CanvasTexture | null = null;
let cachedLaptopScreenTex: THREE.CanvasTexture | null = null;

/**
 * Generates a high-detail Cobalt-Blue & White Plum Blossom porcelain glaze texture
 * unifying the vase appearance across Scene 03 & Scene 04 (03-turn-warning.png / 04-lick-paw.png).
 */
function getPlumBlossomPorcelainTexture(): THREE.CanvasTexture {
  if (cachedPorcelainTex) return cachedPorcelainTex;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich cobalt-blue crackled porcelain base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#13376c');
  bg.addColorStop(0.5, '#1b4f91');
  bg.addColorStop(1, '#102e5c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle hand-glazed cobalt mottling
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 130, 210, 0.14)' : 'rgba(8, 24, 54, 0.16)';
    ctx.beginPath();
    ctx.arc((i * 73) % w, (i * 137) % h, 14 + (i % 22), 0, Math.PI * 2);
    ctx.fill();
  }

  // Painted plum branches in dark gold-umber
  ctx.strokeStyle = '#5c4328';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const offset of [60, 290]) {
    ctx.beginPath();
    ctx.moveTo(offset, h * 0.85);
    ctx.bezierCurveTo(offset + 45, h * 0.65, offset + 120, h * 0.45, offset + 170, h * 0.22);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset + 72, h * 0.56);
    ctx.quadraticCurveTo(offset + 140, h * 0.58, offset + 185, h * 0.45);
    ctx.stroke();

    // Delicate white 5-petal plum blossoms along branches
    const blossoms = [
      [offset + 45, h * 0.68, 11],
      [offset + 95, h * 0.52, 13],
      [offset + 145, h * 0.34, 12],
      [offset + 165, h * 0.24, 9],
      [offset + 135, h * 0.55, 10],
      [offset + 178, h * 0.46, 11],
    ];
    for (const [bx, by, br] of blossoms) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.fillStyle = '#fff9ee';
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55, br * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(bx, by, br * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedPorcelainTex = tex;
  return tex;
}

function enableShadows(g: THREE.Group): THREE.Group {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/**
 * Factory creating physically scaled (real-world meter proportions) photorealistic PBR 3D models
 * for all 11 Paw-ty Crasher items defined in src/skins/cat/tuning.ts.
 */
export function createRealisticItemMesh(
  itemId: string,
  eraserTemplate?: THREE.Object3D | null
): THREE.Group {
  if (itemId === 'mug') {
    const mug = createRealisticYellowMug();
    mug.rotation.y = -0.15;
    return mug;
  }

  if (itemId === 'eraser' && eraserTemplate) {
    const g = new THREE.Group();
    const clone = eraserTemplate.clone(true);
    clone.scale.multiplyScalar(1.35);
    g.add(clone);
    return enableShadows(g);
  }

  const g = new THREE.Group();
  g.name = `Item_${itemId}`;

  switch (itemId) {
    case 'eraser': {
      const mat = new THREE.MeshPhysicalMaterial({
        color: '#e8a2a8',
        roughness: 0.72,
        clearcoat: 0.08,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.032), mat);
      body.position.y = 0.009;
      g.add(body);
      break;
    }

    case 'pen': {
      const barrelMat = new THREE.MeshPhysicalMaterial({
        color: '#1b3a6b',
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 0.9,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: '#d8dee6',
        roughness: 0.18,
        metalness: 0.92,
      });
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0065, 0.14, 16), barrelMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.rotation.y = 0.25;
      barrel.position.y = 0.007;
      g.add(barrel);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.022, 16), chromeMat);
      tip.rotation.z = -Math.PI / 2;
      tip.rotation.y = 0.25;
      tip.position.set(0.078, 0.007, -0.02);
      g.add(tip);

      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.003, 0.003), chromeMat);
      clip.rotation.y = 0.25;
      clip.position.set(-0.032, 0.014, 0.008);
      g.add(clip);
      break;
    }

    case 'succulent': {
      const potMat = new THREE.MeshStandardMaterial({ color: '#b8623d', roughness: 0.82 });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.034, 0.068, 24), potMat);
      pot.position.y = 0.034;
      g.add(pot);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.049, 0.014, 24), potMat);
      rim.position.y = 0.064;
      g.add(rim);
      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.006, 20),
        new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.96 })
      );
      soil.position.y = 0.068;
      g.add(soil);

      const leafMat1 = new THREE.MeshPhysicalMaterial({
        color: '#4e8a4a',
        roughness: 0.45,
        clearcoat: 0.25,
      });
      const leafMat2 = new THREE.MeshPhysicalMaterial({
        color: '#73b567',
        roughness: 0.4,
        clearcoat: 0.3,
      });
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 9 : 6;
        const radius = ring === 0 ? 0.028 : 0.014;
        const y = ring === 0 ? 0.08 : 0.094;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ring * 0.4;
          const leaf = new THREE.Mesh(
            new THREE.SphereGeometry(ring === 0 ? 0.019 : 0.015, 12, 10),
            ring === 0 ? leafMat1 : leafMat2
          );
          leaf.scale.set(1.3, 0.5, 0.78);
          leaf.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
          leaf.rotation.y = -a;
          leaf.rotation.z = ring === 0 ? 0.4 : 0.65;
          g.add(leaf);
        }
      }
      break;
    }

    case 'remote': {
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#1e2128', roughness: 0.55 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.016, 0.046), bodyMat);
      body.position.y = 0.008;
      g.add(body);
      const power = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 14),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.25 })
      );
      power.position.set(0.055, 0.017, -0.011);
      g.add(power);
      const btnMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.42 });
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const btn = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.004, 0.008), btnMat);
          btn.position.set(-0.048 + r * 0.022, 0.017, -0.012 + c * 0.012);
          g.add(btn);
        }
      }
      break;
    }

    case 'gamepad': {
      const shellMat = new THREE.MeshPhysicalMaterial({
        color: '#22262e',
        roughness: 0.34,
        metalness: 0.15,
        clearcoat: 0.4,
      });
      const center = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.032, 0.068), shellMat);
      center.position.y = 0.024;
      g.add(center);

      const leftGrip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.019, 0.048, 8, 12),
        new THREE.MeshPhysicalMaterial({ color: '#1d4ed8', roughness: 0.32, clearcoat: 0.5 })
      );
      leftGrip.rotation.x = Math.PI / 2;
      leftGrip.rotation.z = 0.28;
      leftGrip.position.set(-0.052, 0.02, 0.016);
      g.add(leftGrip);

      const rightGrip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.019, 0.048, 8, 12),
        new THREE.MeshPhysicalMaterial({ color: '#be123c', roughness: 0.32, clearcoat: 0.5 })
      );
      rightGrip.rotation.x = Math.PI / 2;
      rightGrip.rotation.z = -0.28;
      rightGrip.position.set(0.052, 0.02, 0.016);
      g.add(rightGrip);

      const stickMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 });
      for (const sx of [-0.024, 0.024]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.007, 0.014, 14), stickMat);
        stick.position.set(sx, 0.044, 0.006);
        g.add(stick);
      }
      break;
    }

    case 'vase': {
      const porcelainMat = new THREE.MeshPhysicalMaterial({
        map: getPlumBlossomPorcelainTexture(),
        roughness: 0.12,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.4,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#d4a33b',
        roughness: 0.22,
        metalness: 0.92,
      });
      // Classic unified porcelain silhouette (~0.175m tall matching Scene 03/04!)
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.036, 0.002),
        new THREE.Vector2(0.058, 0.058),
        new THREE.Vector2(0.06, 0.102),
        new THREE.Vector2(0.034, 0.142),
        new THREE.Vector2(0.042, 0.172),
        new THREE.Vector2(0.037, 0.175),
        new THREE.Vector2(0.028, 0.142),
      ];
      const vaseMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 44), porcelainMat);
      g.add(vaseMesh);

      const topGold = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0032, 10, 32), goldMat);
      topGold.rotation.x = Math.PI / 2;
      topGold.position.y = 0.173;
      g.add(topGold);

      const botGold = new THREE.Mesh(new THREE.TorusGeometry(0.0365, 0.0025, 8, 32), goldMat);
      botGold.rotation.x = Math.PI / 2;
      botGold.position.y = 0.004;
      g.add(botGold);
      break;
    }

    case 'glasses': {
      const frameMat = new THREE.MeshPhysicalMaterial({
        color: '#2c1e16',
        roughness: 0.24,
        metalness: 0.35,
        clearcoat: 0.8,
      });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: '#e6f4ff',
        roughness: 0.05,
        metalness: 0.0,
        transmission: 0.72,
        transparent: true,
        opacity: 0.52,
        clearcoat: 1.0,
      });
      for (const sx of [-0.031, 0.031]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0032, 10, 24), frameMat);
        rim.position.set(sx, 0.025, 0.026);
        g.add(rim);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 22), lensMat);
        lens.position.set(sx, 0.025, 0.026);
        g.add(lens);
        const temple = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.11), frameMat);
        temple.position.set(sx > 0 ? 0.053 : -0.053, 0.028, -0.026);
        g.add(temple);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), frameMat);
      bridge.position.set(0, 0.029, 0.026);
      g.add(bridge);
      break;
    }

    case 'phone': {
      const titanium = new THREE.MeshStandardMaterial({
        color: '#4b5563',
        roughness: 0.24,
        metalness: 0.88,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.009, 0.146), titanium);
      body.position.y = 0.0045;
      g.add(body);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.066, 0.138),
        new THREE.MeshPhysicalMaterial({
          color: '#0f172a',
          emissive: new THREE.Color('#2563eb'),
          emissiveIntensity: 0.35,
          roughness: 0.06,
          clearcoat: 1.0,
        })
      );
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.0095;
      g.add(screen);
      break;
    }

    case 'laptop': {
      const aluMat = new THREE.MeshStandardMaterial({
        color: '#c7cdd6',
        roughness: 0.24,
        metalness: 0.82,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.01, 0.15), aluMat);
      base.position.y = 0.005;
      g.add(base);
      const kb = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.003, 0.078),
        new THREE.MeshStandardMaterial({ color: '#1e222a', roughness: 0.55 })
      );
      kb.position.set(0, 0.011, -0.012);
      g.add(kb);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.01, -0.073);
      lidPivot.rotation.x = -0.22;

      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.142, 0.006), aluMat);
      lid.position.y = 0.071;
      lidPivot.add(lid);

      if (!cachedLaptopScreenTex) cachedLaptopScreenTex = createMonitorScreenTexture();
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.204, 0.126),
        new THREE.MeshStandardMaterial({
          map: cachedLaptopScreenTex,
          emissiveMap: cachedLaptopScreenTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.72,
          roughness: 0.12,
        })
      );
      screen.position.set(0, 0.071, 0.0036);
      lidPivot.add(screen);
      g.add(lidPivot);
      break;
    }

    case 'figure': {
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.056, 0.014, 24),
        new THREE.MeshPhysicalMaterial({ color: '#181a20', roughness: 0.18, clearcoat: 0.9 })
      );
      pedestal.position.y = 0.007;
      g.add(pedestal);

      const goldMat = new THREE.MeshStandardMaterial({
        color: '#f5be36',
        roughness: 0.18,
        metalness: 0.92,
      });
      const pearlMat = new THREE.MeshPhysicalMaterial({
        color: '#f8fafc',
        roughness: 0.2,
        clearcoat: 0.9,
      });
      const cobaltMat = new THREE.MeshPhysicalMaterial({
        color: '#1d4ed8',
        roughness: 0.22,
        metalness: 0.45,
        clearcoat: 0.85,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.066, 0.036), cobaltMat);
      body.position.y = 0.082;
      g.add(body);
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.04), goldMat);
      chest.position.y = 0.092;
      g.add(chest);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.044), pearlMat);
      head.position.y = 0.138;
      g.add(head);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.012, 0.046),
        new THREE.MeshStandardMaterial({
          color: '#2dd4bf',
          emissive: new THREE.Color('#14b8a6'),
          emissiveIntensity: 1.4,
          roughness: 0.1,
        })
      );
      visor.position.y = 0.14;
      g.add(visor);
      const vFin = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.044, 4), goldMat);
      vFin.position.set(0, 0.175, 0.01);
      g.add(vFin);
      for (const sx of [-0.016, 0.016]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.04, 0.02), pearlMat);
        leg.position.set(sx, 0.032, 0);
        g.add(leg);
      }
      break;
    }

    default: {
      return createRealisticYellowMug();
    }
  }

  return enableShadows(g);
}
