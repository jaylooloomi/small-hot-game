import * as THREE from 'three';
import { TopId } from './specs';
import { castNormal, streakMap, woodMap } from './textures';

/**
 * Each top is a rotationally symmetric body plus parts that visibly rotate (claws, ears, petals).
 * At speed those parts are replaced by a long-exposure shell whose opacity is the fraction of
 * the circle the part covers at that radius: what a camera shutter would actually record.
 */
export interface TopModel {
  root: THREE.Group;
  setSpin(spin: number, angle: number): void;
  setGlow(color: THREE.Color, amount: number): void;
  dispose(): void;
}

type Profile = readonly (readonly [number, number])[];

const lathe = (p: Profile, seg = 56) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Lathe whose vertex alpha follows the profile: [radius, height, coverage]. */
function blurShell(p: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
  const seg = 56;
  const g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = p[i % p.length][2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}

interface Skin { main: number; accent: number; metal: number }
const SKINS: Record<TopId, readonly [Skin, Skin]> = {
  ember: [{ main: 0xb8201a, accent: 0xf0b64a, metal: 0xd9dde2 }, { main: 0x3a2a78, accent: 0xe8a7d0, metal: 0xcfd4e6 }],
  wok: [{ main: 0x3b3f45, accent: 0xc98b3a, metal: 0x565b63 }, { main: 0x6b3d2c, accent: 0xe0c9a0, metal: 0x7d5442 }],
  lotus: [{ main: 0x4fbf96, accent: 0xf2cd74, metal: 0xc6f2de }, { main: 0xd987a6, accent: 0xf5e3b0, metal: 0xffdbe8 }],
  heart: [{ main: 0xffffff, accent: 0xb3301f, metal: 0xd9a548 }, { main: 0x9fb4c8, accent: 0x1f5a7a, metal: 0xc9ced4 }],
};

let shared: { streak: THREE.Texture; cast: THREE.Texture; wood: THREE.Texture } | null = null;

export function buildTop(id: TopId, alt: boolean): TopModel {
  shared ??= { streak: streakMap(), cast: castNormal(3), wood: woodMap('#c98d52', '#6a3a18', 4) };
  const skin = SKINS[id][alt ? 1 : 0];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];
  const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(o); mats.push(m); return m; };
  const root = new THREE.Group();
  const spinner = new THREE.Group();
  const blurGroup = new THREE.Group();
  root.add(spinner, blurGroup);
  const body = (g: THREE.BufferGeometry, m: THREE.Material) => { geos.push(g); const x = new THREE.Mesh(g, m); x.castShadow = true; root.add(x); return x; };
  const part = (g: THREE.BufferGeometry, m: THREE.Material) => { geos.push(g); const x = new THREE.Mesh(g, m); spinner.add(x); return x; };
  const streak = shared.streak.clone();
  const blurMat = (color: number, metalness: number, roughness: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    std({ color, metalness, roughness, map: streak, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5, ...o });
  const blurs: THREE.MeshStandardMaterial[] = [];
  const blur = (p: readonly (readonly [number, number, number])[], m: THREE.MeshStandardMaterial) => { const g = blurShell(p); geos.push(g); const x = new THREE.Mesh(g, m); x.castShadow = true; blurs.push(m); blurGroup.add(x); };

  const steel = std({ color: skin.metal, metalness: 0.9, roughness: 0.32 });
  const accent = std({ color: skin.accent, metalness: 0.95, roughness: 0.28 });
  // Parts that fade out as the blur takes over.
  const fading: THREE.MeshStandardMaterial[] = [];
  const fade = (o: THREE.MeshStandardMaterialParameters) => { const m = std({ transparent: true, ...o }); fading.push(m); return m; };

  if (id === 'ember') {
    const lacquer = std({ color: skin.main, metalness: 0.15, roughness: 0.22 });
    body(lathe([[0, 0], [0.035, 0.01], [0.07, 0.07], [0.12, 0.12]]), steel);
    body(lathe([[0.12, 0.12], [0.3, 0.2], [0.44, 0.29], [0.46, 0.36], [0.4, 0.44], [0.24, 0.5], [0.16, 0.52]]), lacquer);
    body(lathe([[0.47, 0.31], [0.5, 0.33], [0.5, 0.37], [0.46, 0.39]]), accent);
    // Firecracker cap: paper tube, gold collars, short fuse.
    body(lathe([[0.16, 0.52], [0.15, 0.55], [0.15, 0.78], [0.13, 0.8], [0, 0.8]]), lacquer);
    body(lathe([[0.168, 0.54], [0.168, 0.59], [0.15, 0.59]]), accent);
    body(lathe([[0.15, 0.72], [0.168, 0.72], [0.168, 0.77], [0.14, 0.79]]), accent);
    body(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 6).translate(0, 0.86, 0), std({ color: 0xe9dcc0, roughness: 0.9 }));
    const claw = new THREE.Shape();
    claw.moveTo(0.3, -0.24);
    claw.quadraticCurveTo(0.62, -0.32, 0.7, 0.05);
    claw.quadraticCurveTo(0.72, 0.22, 0.58, 0.4);
    claw.quadraticCurveTo(0.6, 0.2, 0.46, 0.14);
    claw.quadraticCurveTo(0.34, 0.08, 0.3, -0.24);
    const g = new THREE.ExtrudeGeometry(claw, { depth: 0.1, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(Math.PI / 2).translate(0, 0.4, 0);
    const m = fade({ color: skin.metal, metalness: 0.75, roughness: 0.34, envMapIntensity: 1.6 });
    for (let i = 0; i < 3; i++) part(g, m).rotation.y = (i * Math.PI * 2) / 3;
    blur([[0.42, 0.44, 0.9], [0.56, 0.43, 0.62], [0.68, 0.4, 0.34], [0.73, 0.36, 0.16], [0.68, 0.3, 0.34], [0.44, 0.29, 0.8]], blurMat(skin.metal, 0.55, 0.34));
  } else if (id === 'wok') {
    const iron = std({ color: skin.main, metalness: 0.85, roughness: 0.5, normalMap: shared.cast, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide });
    body(lathe([[0, 0], [0.05, 0.01], [0.09, 0.06], [0.2, 0.1], [0.42, 0.17], [0.62, 0.29], [0.74, 0.44], [0.78, 0.47]]), iron);
    body(lathe([[0.76, 0.42], [0.81, 0.43], [0.825, 0.48], [0.81, 0.54], [0.75, 0.55], [0.7, 0.5]]), std({ color: skin.metal, metalness: 1, roughness: 0.3 }));
    body(lathe([[0.72, 0.51], [0.5, 0.42], [0.36, 0.4]]), iron);
    body(lathe([[0.4, 0.39], [0.36, 0.5], [0.24, 0.58], [0.1, 0.61], [0.09, 0.66], [0.13, 0.7], [0.1, 0.76], [0, 0.78]]), accent);
    const m = fade({ color: skin.accent, metalness: 1, roughness: 0.3 });
    const ear = new THREE.TorusGeometry(0.15, 0.042, 8, 16, Math.PI).rotateX(-0.5).translate(0, 0.54, 0.69);
    for (let i = 0; i < 2; i++) part(ear, m).rotation.y = i * Math.PI;
    const stud = new THREE.SphereGeometry(0.045, 10, 6);
    for (let i = 0; i < 8; i++) { const s = part(stud, m); const a = (i / 8) * Math.PI * 2 + 0.39; s.position.set(Math.cos(a) * 0.56, 0.46, Math.sin(a) * 0.56); }
    blur([[0.62, 0.53, 0.18], [0.7, 0.66, 0.34], [0.79, 0.62, 0.26], [0.82, 0.54, 0.4]], blurMat(skin.accent, 1, 0.3));
    blur([[0.5, 0.455, 0.05], [0.56, 0.5, 0.34], [0.62, 0.465, 0.05]], blurMat(skin.accent, 1, 0.3));
  } else if (id === 'lotus') {
    const jade = std({ color: skin.main, metalness: 0.05, roughness: 0.16, emissive: skin.main, emissiveIntensity: 0.1 });
    body(lathe([[0, 0], [0.018, 0.02], [0.04, 0.16], [0.06, 0.24]]), steel);
    body(lathe([[0.06, 0.22], [0.15, 0.27], [0.1, 0.34], [0.09, 0.42], [0.2, 0.5], [0.3, 0.54]]), accent);
    body(lathe([[0.3, 0.52], [0.36, 0.56], [0.34, 0.62], [0.2, 0.68], [0, 0.7]]), jade);
    body(lathe([[0.14, 0.68], [0.15, 0.78], [0.12, 0.83], [0, 0.85]]), accent);
    const m = fade({ color: skin.main, metalness: 0.05, roughness: 0.18, emissive: skin.main, emissiveIntensity: 0.16, side: THREE.DoubleSide });
    const petal = new THREE.SphereGeometry(0.25, 14, 8).scale(1.05, 0.16, 0.58).rotateZ(0.28).translate(0.5, 0.6, 0);
    const inner = new THREE.SphereGeometry(0.2, 12, 8).scale(1, 0.18, 0.62).rotateZ(0.75).translate(0.3, 0.72, 0);
    for (let i = 0; i < 8; i++) part(petal, m).rotation.y = (i / 8) * Math.PI * 2;
    for (let i = 0; i < 6; i++) part(inner, m).rotation.y = (i / 6) * Math.PI * 2 + 0.2;
    const glass = blurMat(skin.metal, 0.1, 0.12, { emissive: skin.main, emissiveIntensity: 0.22 });
    glass.color.lerp(new THREE.Color(skin.main), 0.55);
    blur([[0.26, 0.53, 0.8], [0.5, 0.57, 0.68], [0.66, 0.63, 0.42], [0.76, 0.68, 0.12], [0.6, 0.66, 0.5], [0.3, 0.6, 0.7]], glass);
    blur([[0.18, 0.62, 0.55], [0.32, 0.74, 0.4], [0.45, 0.87, 0.1]], glass);
  } else {
    const wood = std({ color: skin.main, map: shared.wood, metalness: 0, roughness: 0.42 });
    const paint = std({ color: skin.accent, metalness: 0.05, roughness: 0.35 });
    body(lathe([[0, 0], [0.04, 0.01], [0.055, 0.1], [0.085, 0.12]]), steel);
    body(lathe([[0.085, 0.11], [0.2, 0.17], [0.42, 0.28], [0.58, 0.38], [0.66, 0.46]]), wood);
    body(lathe([[0.63, 0.43], [0.72, 0.46], [0.74, 0.51], [0.72, 0.57], [0.62, 0.59]]), accent.clone());
    body(lathe([[0.66, 0.565], [0.58, 0.61], [0.48, 0.635]]), wood);
    body(lathe([[0.49, 0.63], [0.4, 0.655], [0.33, 0.665]]), paint);
    body(lathe([[0.34, 0.66], [0.22, 0.69], [0.12, 0.73], [0.085, 0.82], [0.095, 0.92], [0.07, 0.96], [0, 0.97]]), wood);
    const hoop = root.children[root.children.length - 4] as THREE.Mesh;
    (hoop.material as THREE.Material).dispose();
    hoop.material = std({ color: skin.metal, metalness: 1, roughness: 0.22 });
    const m = fade({ color: skin.accent, metalness: 0.4, roughness: 0.3 });
    const stud = new THREE.SphereGeometry(0.06, 10, 8).scale(0.5, 1, 1.6);
    for (let i = 0; i < 6; i++) { const s = part(stud, m); const a = (i / 6) * Math.PI * 2; s.position.set(Math.cos(a) * 0.725, 0.515, Math.sin(a) * 0.725); s.rotation.y = -a; }
    blur([[0.735, 0.46, 0.02], [0.765, 0.51, 0.42], [0.735, 0.57, 0.02]], blurMat(skin.accent, 0.4, 0.3));
  }

  const glowMats = mats.filter((m) => !m.vertexColors);
  const base = glowMats.map((m) => ({ c: m.emissive.clone(), i: m.emissiveIntensity }));
  const tmp = new THREE.Color();
  let lastGlow = 0;
  return {
    root,
    setSpin(spin, angle) {
      spinner.rotation.y = -angle;
      const k = THREE.MathUtils.smoothstep(spin, 0.2, 0.52);
      for (const m of fading) { m.opacity = 1 - k * 0.88; m.depthWrite = k < 0.5; }
      for (const m of blurs) m.opacity = k;
      blurGroup.visible = k > 0.02;
      // The shell itself must turn slowly enough to be seen; above that the eye strobes.
      streak.offset.x = (angle * 0.17) / (Math.PI * 2);
    },
    setGlow(color, amount) {
      if (amount === 0 && lastGlow === 0) return;
      lastGlow = amount;
      glowMats.forEach((m, i) => {
        m.emissive.copy(base[i].c).multiplyScalar(base[i].i).add(tmp.copy(color).multiplyScalar(amount));
        m.emissiveIntensity = 1;
      });
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      streak.dispose();
    },
  };
}
