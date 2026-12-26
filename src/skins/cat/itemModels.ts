import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createCeramicBumpTexture, createMonitorScreenTexture } from './proceduralMaps';

export interface PreloadedItemModels {
  eraser?: THREE.Group;
  vase?: THREE.Group;
  succulent?: THREE.Group;
  laptop?: THREE.Group;
}

let cachedBump: THREE.CanvasTexture | null = null;
let cachedScreen: THREE.CanvasTexture | null = null;
const proceduralTemplateCache = new Map<string, THREE.Group>();

function getBump(): THREE.CanvasTexture {
  if (!cachedBump) cachedBump = createCeramicBumpTexture();
  return cachedBump;
}

function getScreen(): THREE.CanvasTexture {
  if (!cachedScreen) cachedScreen = createMonitorScreenTexture();
  return cachedScreen;
}

function pbr(
  color: number,
  roughness = 0.35,
  metalness = 0.05,
  extra?: THREE.MeshPhysicalMaterialParameters
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function enableShadows(group: THREE.Object3D, castShadow = true): THREE.Group {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
    }
  });
  return group as THREE.Group;
}

/**
 * Hero glazed mustard-yellow stoneware coffee mug matching docs/concept/01-opening.png & 02-push-cup.png.
 * Metric scale: ~0.106m tall, thick rounded rim, left-facing D-handle, glossy clearcoat, dark brewed coffee.
 */
export function createRealisticYellowMug(): THREE.Group {
  const mug = new THREE.Group();
  mug.name = 'YellowCeramicMug';

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d89c1d'),
    roughness: 0.2,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    bumpMap: getBump(),
    bumpScale: 0.0018,
    envMapIntensity: 1.2,
  });

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.041, 0.004),
    new THREE.Vector2(0.0435, 0.015),
    new THREE.Vector2(0.0445, 0.095),
    new THREE.Vector2(0.044, 0.103),
    new THREE.Vector2(0.0415, 0.106),
    new THREE.Vector2(0.0385, 0.103),
    new THREE.Vector2(0.038, 0.014),
    new THREE.Vector2(0.0, 0.012),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), ceramicMat);
  mug.add(body);

  // Ergonomic swept D-handle facing left toward the cat!
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.041, 0.086, 0),
    new THREE.Vector3(-0.068, 0.088, 0),
    new THREE.Vector3(-0.075, 0.056, 0),
    new THREE.Vector3(-0.066, 0.024, 0),
    new THREE.Vector3(-0.041, 0.022, 0),
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 28, 0.0072, 14, false),
    ceramicMat
  );
  mug.add(handle);

  // Dark brewed espresso coffee with rich golden crema ring recessed safely inside
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.0385, 32),
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1d0d05'),
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.091;
  mug.add(coffee);

  const crema = new THREE.Mesh(
    new THREE.RingGeometry(0.025, 0.038, 32),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6f3f1d'),
      roughness: 0.55,
      transparent: true,
      opacity: 0.72,
    })
  );
  crema.rotation.x = -Math.PI / 2;
  crema.position.y = 0.0916;
  mug.add(crema);

  return enableShadows(mug);
}

/**
 * Metric-scale photorealistic PBR 3D models for all 11 Paw-ty Crasher desk items.
 * Uses real photogrammetry CC0 GLB/GLTF models when preloaded (eraser, vase, succulent, laptop),
 * and real-world metric PBR clearcoat/metallic models for all remaining items.
 */
export function createCatItemMesh(
  itemId: string,
  preloaded?: PreloadedItemModels,
  castShadow = true
): THREE.Group {
  if (itemId === 'eraser' && preloaded?.eraser) {
    return enableShadows(preloaded.eraser.clone(true), castShadow);
  }
  if (itemId === 'vase' && preloaded?.vase) {
    return enableShadows(preloaded.vase.clone(true), castShadow);
  }
  if (itemId === 'succulent' && preloaded?.succulent) {
    return enableShadows(preloaded.succulent.clone(true), castShadow);
  }
  if (itemId === 'laptop' && preloaded?.laptop) {
    return enableShadows(preloaded.laptop.clone(true), castShadow);
  }

  const cached = proceduralTemplateCache.get(itemId);
  if (cached) {
    return enableShadows(cached.clone(true), castShadow);
  }

  const built = buildProceduralItemMesh(itemId);
  proceduralTemplateCache.set(itemId, built);
  return enableShadows(built.clone(true), castShadow);
}

function buildProceduralItemMesh(itemId: string): THREE.Group {
  const g = new THREE.Group();

  switch (itemId) {
    case 'mug':
      return createRealisticYellowMug();

    case 'eraser': {
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(0.052, 0.018, 0.028, 3, 0.004),
        pbr(0xe89ca6, 0.84, 0)
      );
      body.position.y = 0.009;
      g.add(body);
      break;
    }

    case 'pen': {
      const penGroup = new THREE.Group();
      penGroup.rotation.y = 0.28;
      penGroup.position.y = 0.009;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0068, 0.138, 20),
        pbr(0x1b3668, 0.18, 0.45, { clearcoat: 0.85, clearcoatRoughness: 0.1 })
      );
      barrel.rotation.z = Math.PI / 2;
      penGroup.add(barrel);

      const chrome = pbr(0xe2e8f0, 0.14, 0.94);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.008, 20), chrome);
      ring.rotation.z = Math.PI / 2;
      ring.position.x = 0.016;
      penGroup.add(ring);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.024, 20), chrome);
      tip.rotation.z = -Math.PI / 2;
      tip.position.x = 0.081;
      penGroup.add(tip);

      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0072, 0.0072, 0.036, 20),
        pbr(0x161920, 0.88, 0.02)
      );
      grip.rotation.z = Math.PI / 2;
      grip.position.x = 0.044;
      penGroup.add(grip);

      const clip = new THREE.Mesh(new RoundedBoxGeometry(0.046, 0.0025, 0.0038, 2, 0.001), chrome);
      clip.position.set(-0.034, 0.0082, 0);
      penGroup.add(clip);
      g.add(penGroup);
      break;
    }

    case 'succulent': {
      const potPts = [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.038, 0),
        new THREE.Vector2(0.054, 0.072),
        new THREE.Vector2(0.058, 0.076),
        new THREE.Vector2(0.058, 0.088),
        new THREE.Vector2(0.048, 0.088),
        new THREE.Vector2(0.046, 0.075),
        new THREE.Vector2(0.001, 0.075),
      ];
      g.add(new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), pbr(0xb85d3b, 0.86, 0.02)));
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.006, 20), pbr(0x362417, 0.98, 0));
      soil.position.y = 0.078;
      g.add(soil);
      const leafMat = pbr(0x4f8a52, 0.48, 0.02, { clearcoat: 0.22 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), leafMat);
        leaf.scale.set(1.25, 0.48, 0.82);
        leaf.position.set(Math.cos(a) * 0.026, 0.092, Math.sin(a) * 0.026);
        leaf.rotation.y = -a;
        leaf.rotation.z = 0.35;
        g.add(leaf);
      }
      break;
    }

    case 'remote': {
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(0.155, 0.019, 0.046, 4, 0.006),
        pbr(0x1b1e25, 0.42, 0.08, { clearcoat: 0.25 })
      );
      body.position.y = 0.0095;
      body.rotation.y = -0.25;
      g.add(body);

      const pwr = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0058, 0.005, 16),
        pbr(0xdc2626, 0.28, 0.05, { clearcoat: 0.45 })
      );
      pwr.position.set(-0.055, 0.0205, 0.008);
      body.add(pwr);

      const dpad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.0145, 0.004, 24),
        pbr(0x2f3744, 0.38, 0.14)
      );
      dpad.position.set(-0.024, 0.02, 0);
      body.add(dpad);

      const btnMat = pbr(0x4b5563, 0.45, 0.1);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          const btn = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.004, 0.01, 2, 0.0015), btnMat);
          btn.position.set(0.01 + i * 0.018, 0.02, -0.009 + j * 0.018);
          body.add(btn);
        }
      }
      break;
    }

    case 'gamepad': {
      // Sleek matte-charcoal modern console controller with ergonomic grips, dual sticks, D-pad & glowing ABXY!
      const pad = new THREE.Group();
      pad.rotation.y = -0.28;
      const matteBody = pbr(0x1e222b, 0.44, 0.14, { clearcoat: 0.22, clearcoatRoughness: 0.35 });
      const darkTrim = pbr(0x11141a, 0.32, 0.25, { clearcoat: 0.4 });
      const gripAccent = pbr(0x2d3340, 0.62, 0.08);

      const center = new THREE.Mesh(
        new RoundedBoxGeometry(0.108, 0.024, 0.064, 4, 0.009),
        matteBody
      );
      center.position.y = 0.018;
      pad.add(center);

      // Subtle glowing cyan LED touchpad bar
      const touchpad = new THREE.Mesh(
        new RoundedBoxGeometry(0.044, 0.004, 0.024, 2, 0.0015),
        darkTrim
      );
      touchpad.position.set(0, 0.0305, -0.01);
      pad.add(touchpad);
      const ledStrip = new THREE.Mesh(
        new RoundedBoxGeometry(0.042, 0.0025, 0.003, 1, 0.001),
        pbr(0x38bdf8, 0.1, 0.1, { emissive: 0x0ea5e9, emissiveIntensity: 1.6 })
      );
      ledStrip.position.set(0, 0.031, -0.023);
      pad.add(ledStrip);

      // Tapered ergonomic grips (sleek matte charcoal + subtle grip texture, NOT plastic balloons!)
      for (const side of [-1, 1]) {
        const grip = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0145, 0.042, 10, 16),
          gripAccent
        );
        grip.scale.set(1.0, 1.0, 0.85);
        grip.rotation.x = Math.PI * 0.46;
        grip.rotation.z = -side * 0.34;
        grip.position.set(side * 0.052, 0.015, 0.02);
        pad.add(grip);

        const shoulder = new THREE.Mesh(
          new RoundedBoxGeometry(0.03, 0.011, 0.014, 2, 0.004),
          darkTrim
        );
        shoulder.position.set(side * 0.042, 0.025, -0.03);
        pad.add(shoulder);
      }

      // Concave thumbsticks
      for (const sx of [-0.024, 0.024]) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0055, 0.01, 14), darkTrim);
        stem.position.set(sx, 0.032, 0.012);
        pad.add(stem);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0095, 0.0045, 18), pbr(0x14171e, 0.72, 0.04));
        cap.position.set(sx, 0.0375, 0.012);
        pad.add(cap);
      }

      // Crisp left D-pad cross
      const dH = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.004, 0.0065, 1, 0.001), darkTrim);
      dH.position.set(-0.04, 0.0305, -0.004);
      pad.add(dH);
      const dV = new THREE.Mesh(new RoundedBoxGeometry(0.0065, 0.004, 0.02, 1, 0.001), darkTrim);
      dV.position.set(-0.04, 0.0305, -0.004);
      pad.add(dV);

      // Colored ABXY face buttons
      const abxy: Array<[number, number, number]> = [
        [0, -0.009, 0x38bdf8],
        [0.009, 0, 0xf43f5e],
        [0, 0.009, 0x22c55e],
        [-0.009, 0, 0xf59e0b],
      ];
      for (const [bx, bz, col] of abxy) {
        const btn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0038, 0.004, 0.004, 12),
          pbr(col, 0.22, 0.1, { clearcoat: 0.7, emissive: col, emissiveIntensity: 0.28 })
        );
        btn.position.set(0.04 + bx, 0.0305, -0.004 + bz);
        pad.add(btn);
      }
      g.add(pad);
      break;
    }

    case 'vase': {
      const pts = [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.042, 0.002),
        new THREE.Vector2(0.068, 0.068),
        new THREE.Vector2(0.064, 0.125),
        new THREE.Vector2(0.032, 0.162),
        new THREE.Vector2(0.046, 0.192),
        new THREE.Vector2(0.04, 0.192),
      ];
      g.add(
        new THREE.Mesh(
          new THREE.LatheGeometry(pts, 36),
          pbr(0x21498f, 0.12, 0.04, { clearcoat: 1.0, clearcoatRoughness: 0.06, bumpMap: getBump(), bumpScale: 0.001 })
        )
      );
      break;
    }

    case 'glasses': {
      // Natural resting designer tortoiseshell-and-gold eyeglasses angled cleanly on desk (never awkward upright eyeballs!)
      const frameMat = pbr(0x3a2216, 0.16, 0.28, { clearcoat: 0.88 });
      const goldMat = pbr(0xdcb448, 0.16, 0.94);
      const lensMat = pbr(0xdff3ff, 0.04, 0.08, {
        transparent: true,
        opacity: 0.34,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
      });
      const gl = new THREE.Group();
      gl.rotation.y = -0.58;
      gl.rotation.x = 0.22;
      gl.position.y = 0.004;
      for (const sx of [-0.032, 0.032]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0028, 12, 28), frameMat);
        rim.position.set(sx, 0.021, 0.032);
        gl.add(rim);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 24), lensMat);
        lens.position.set(sx, 0.021, 0.032);
        gl.add(lens);

        const hinge = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.0035, 0.005, 1, 0.001), goldMat);
        hinge.position.set(sx > 0 ? 0.054 : -0.054, 0.024, 0.03);
        gl.add(hinge);

        const arm = new THREE.Mesh(new RoundedBoxGeometry(0.0032, 0.0038, 0.102, 2, 0.001), frameMat);
        arm.position.set(sx > 0 ? 0.054 : -0.054, 0.023, -0.019);
        arm.rotation.y = sx > 0 ? -0.06 : 0.06;
        gl.add(arm);
      }
      const bridge = new THREE.Mesh(
        new THREE.TorusGeometry(0.0095, 0.002, 10, 16, Math.PI),
        goldMat
      );
      bridge.position.set(0, 0.022, 0.032);
      gl.add(bridge);
      g.add(gl);
      break;
    }

    case 'phone': {
      const ph = new THREE.Group();
      ph.rotation.y = -0.35;
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(0.074, 0.009, 0.148, 4, 0.004),
        pbr(0x353942, 0.22, 0.88, { clearcoat: 0.5 })
      );
      body.position.y = 0.005;
      ph.add(body);

      const screenTex = getScreen();
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.066, 0.138),
        pbr(0xffffff, 0.05, 0.05, {
          map: screenTex,
          emissiveMap: screenTex,
          emissive: 0x99d6ff,
          emissiveIntensity: 0.55,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        })
      );
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.0098;
      ph.add(screen);
      g.add(ph);
      break;
    }

    case 'laptop': {
      const alum = pbr(0xcfd5de, 0.22, 0.88, { clearcoat: 0.25 });
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.011, 0.16, 4, 0.003), alum);
      base.position.y = 0.0055;
      g.add(base);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.011, -0.078);
      lidPivot.rotation.x = -0.22;

      const lid = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.155, 0.007, 3, 0.002), alum);
      lid.position.y = 0.078;
      lidPivot.add(lid);

      const screenTex = getScreen();
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 0.135),
        pbr(0xffffff, 0.06, 0, {
          map: screenTex,
          emissiveMap: screenTex,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.6,
          clearcoat: 0.9,
        })
      );
      screen.position.set(0, 0.078, 0.0042);
      lidPivot.add(screen);
      g.add(lidPivot);
      break;
    }

    case 'figure': {
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.062, 0.014, 32),
        pbr(0x1a1d24, 0.22, 0.86, { clearcoat: 0.5 })
      );
      stand.position.y = 0.007;
      g.add(stand);

      const goldMat = pbr(0xffcf40, 0.14, 0.96, {
        clearcoat: 0.8,
        emissive: 0x5c3c00,
        emissiveIntensity: 0.22,
      });
      const armorBlue = pbr(0x1d4ed8, 0.18, 0.52, { clearcoat: 0.88 });
      const armorWhite = pbr(0xf1f5f9, 0.16, 0.18, { clearcoat: 0.92 });
      const armorRed = pbr(0xc81e1e, 0.2, 0.42, { clearcoat: 0.85 });

      const torso = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.062, 0.038, 3, 0.006), armorBlue);
      torso.position.y = 0.088;
      g.add(torso);

      const chest = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.026, 0.042, 2, 0.004), goldMat);
      chest.position.y = 0.098;
      g.add(chest);

      for (const sx of [-0.038, 0.038]) {
        const pauldron = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.03, 0.034, 3, 0.005), armorWhite);
        pauldron.position.set(sx, 0.106, 0);
        pauldron.rotation.z = sx < 0 ? 0.25 : -0.25;
        g.add(pauldron);
      }

      const head = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.04, 0.04, 3, 0.005), armorWhite);
      head.position.y = 0.145;
      g.add(head);

      const visor = new THREE.Mesh(
        new RoundedBoxGeometry(0.036, 0.012, 0.042, 2, 0.003),
        pbr(0x00f5d4, 0.08, 0.2, {
          emissive: 0x00e0c0,
          emissiveIntensity: 1.4,
          clearcoat: 1.0,
        })
      );
      visor.position.y = 0.146;
      g.add(visor);

      for (const sx of [-1, 1]) {
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.038, 0.005, 0.004, 2, 0.001), goldMat);
        fin.position.set(sx * 0.016, 0.175, 0.018);
        fin.rotation.z = sx * 0.45;
        g.add(fin);

        const wing = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.095, 0.022, 2, 0.002), armorBlue);
        wing.position.set(sx * 0.048, 0.11, -0.024);
        wing.rotation.z = -sx * 0.42;
        g.add(wing);

        const leg = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.048, 0.024, 2, 0.004), armorRed);
        leg.position.set(sx * 0.018, 0.042, 0);
        g.add(leg);
      }
      break;
    }

    default: {
      const box = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.08, 0.08, 3, 0.008), pbr(0xd89c1d, 0.25, 0.1));
      box.position.y = 0.04;
      g.add(box);
    }
  }

  return enableShadows(g);
}
