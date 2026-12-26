import * as THREE from 'three';
import { SHAPES, ShapeId } from './themes';

export const RING_RADIUS = 0.5;
export const RING_HEIGHT = 0.34;
export const HOLE_RADIUS = 0.15;

/** 場上每一顆環（桿上、飛行中、桌面環堆）都是一個 Ring，統一由 RingRenderer 批次繪製。 */
export interface Ring {
  shape: number;
  color: THREE.Color;
  metal: number;
  /** 每顆微小差異：木紋、刷痕 */
  seed: number;
  scale: number;
  glow: number;
  /** 1 = 蓋住顏色的神秘環 */
  veil: number;
  /** 色盲輔助符號編號（等於顏色編號） */
  mark: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  squash: number;
}

type ProfilePoint = [r: number, y: number, paint: number];

interface ShapeDef {
  segments: number;
  /** 外側輪廓，由下緣到上緣；r 為相對半徑 0..1，y 為 -1..1 */
  outer: Array<[number, number]>;
  /** 傳回 [半徑倍率, 陰影 0..1] */
  modulate: (theta: number, y: number) => [number, number];
}

const plain = (): [number, number] => [1, 1];

function roundedSide(bulge: number, corner: number, steps = 5): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    pts.push([1 - corner - bulge + Math.cos(a) * corner, -1 + corner * 2.4 + Math.sin(a) * corner * 2.4]);
  }
  pts.push([1, 0]);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push([1 - corner - bulge + Math.cos(a) * corner, 1 - corner * 2.4 + Math.sin(a) * corner * 2.4]);
  }
  return pts;
}

const groove = (theta: number, count: number, width: number): number => {
  const step = (Math.PI * 2) / count;
  const d = Math.abs(((theta + step / 2) % step) - step / 2);
  return Math.exp(-((d / width) ** 2));
};

const SHAPE_DEFS: Record<ShapeId, ShapeDef> = {
  smooth: { segments: 48, outer: roundedSide(0.02, 0.13), modulate: plain },
  flower: {
    segments: 96,
    outer: roundedSide(0.01, 0.1),
    modulate: (t) => {
      const k = Math.abs(Math.sin(t * 6));
      return [0.9 + 0.1 * Math.sqrt(k), 0.55 + 0.45 * Math.min(1, k * 2)];
    },
  },
  grid: {
    segments: 120,
    outer: [
      ...roundedSide(0, 0.1).slice(0, 6),
      [1, -0.16], [0.985, -0.1], [0.93, -0.04], [0.93, 0.04], [0.985, 0.1], [1, 0.16],
      ...roundedSide(0, 0.1).slice(7),
    ],
    modulate: (t, y) => {
      const g = groove(t, 12, 0.05);
      const mid = Math.exp(-((y / 0.09) ** 2));
      return [1 - 0.075 * g, 1 - 0.62 * Math.max(g, mid)];
    },
  },
  rim: {
    segments: 48,
    outer: [
      [0.78, -1], [0.86, -0.97], [0.9, -0.86], [0.9, -0.6], [0.88, -0.48],
      [0.93, -0.42], [0.985, -0.3], [1, -0.1], [1, 0.1], [0.985, 0.3], [0.93, 0.42],
      [0.88, 0.48], [0.9, 0.6], [0.9, 0.86], [0.86, 0.97], [0.78, 1],
    ],
    modulate: (_t, y) => [1, 1 - 0.55 * Math.exp(-(((Math.abs(y) - 0.48) / 0.08) ** 2))],
  },
  octagon: {
    segments: 96,
    outer: roundedSide(0, 0.08),
    modulate: (t) => {
      const s = Math.PI / 4;
      const a = (t % s) - s / 2;
      // 圓角八角形：多邊形與圓形混合
      return [Math.min(1, (Math.cos(s / 2) / Math.cos(a)) * 1.035), 1];
    },
  },
  bead: {
    segments: 48,
    outer: Array.from({ length: 15 }, (_, i): [number, number] => {
      const a = -Math.PI / 2 + (i / 14) * Math.PI;
      return [0.64 + 0.36 * Math.cos(a), Math.sin(a)];
    }),
    modulate: plain,
  },
};

function buildRingGeometry(id: ShapeId): THREE.BufferGeometry {
  const def = SHAPE_DEFS[id];
  const hole = HOLE_RADIUS / RING_RADIUS;
  const first = def.outer[0];
  const last = def.outer[def.outer.length - 1];
  // 側面上漆、上下面露出原木（影片桌上那堆木環的樣子）
  const profile: ProfilePoint[] = [
    [hole, 0, 0],
    [hole, -0.86, 0],
    [hole + 0.05, -1, 0],
    [first[0] - 0.09, -1, 0],
    [first[0] - 0.05, -1, 1],
    ...def.outer.map(([r, y]): ProfilePoint => [r, y, 1]),
    [last[0] - 0.05, 1, 1],
    [last[0] - 0.09, 1, 0],
    [hole + 0.05, 1, 0],
    [hole, 0.86, 0],
    [hole, 0, 0],
  ];
  const rows = profile.length;
  const seg = def.segments;
  const position: number[] = [];
  const paint: number[] = [];
  const shade: number[] = [];
  const index: number[] = [];
  for (let s = 0; s < seg; s++) {
    const t = (s / seg) * Math.PI * 2;
    for (const [r, y, pt] of profile) {
      const [m, ao] = def.modulate(t, y);
      // 越靠近中心的孔，外形調變越小
      const w = THREE.MathUtils.smoothstep(r, hole + 0.1, 0.85);
      const radius = r * (1 + (m - 1) * w) * RING_RADIUS;
      position.push(Math.cos(t) * radius, (y * RING_HEIGHT) / 2, Math.sin(t) * radius);
      paint.push(pt);
      const seam = r > 0.7 ? 1 - 0.45 * THREE.MathUtils.smoothstep(Math.abs(y), 0.8, 1) : 1;
      shade.push((r <= hole + 0.001 ? 0.45 : 1) * (1 + (ao - 1) * w) * seam);
    }
  }
  for (let s = 0; s < seg; s++) {
    const a = s * rows;
    const b = ((s + 1) % seg) * rows;
    for (let i = 0; i < rows - 1; i++) {
      index.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 1));
  geo.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** 亮漆＋裸木的混合材質：側面有透明漆反光與細微刷痕，上下面是帶年輪的原木。 */
function createLacquerMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aPaint;
        attribute float aShade;
        attribute vec4 aFx;
        varying float vPaint;
        varying float vShade;
        varying vec4 vFx;
        varying vec3 vLocal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPaint = aPaint;
        vShade = aShade;
        vFx = aFx;
        vLocal = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vPaint;
        varying float vShade;
        varying vec4 vFx;
        varying vec3 vLocal;
        float rsHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float rsNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rsHash(i), rsHash(i + vec2(1, 0)), f.x),
                     mix(rsHash(i + vec2(0, 1)), rsHash(i + vec2(1, 1)), f.x), f.y);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `float rsPaint = smoothstep(0.35, 0.65, vPaint + (rsNoise(vLocal.xz * 26.0 + vFx.z * 40.0) - 0.5) * 0.35);
        vec2 rsGrainP = vLocal.xz + vec2(vFx.z * 3.0 - 1.5, 0.6 + vFx.z);
        float rsRings = length(rsGrainP) * 34.0 + rsNoise(rsGrainP * 7.0) * 3.0;
        float rsGrain = 0.5 + 0.5 * sin(rsRings);
        vec3 rsWood = mix(vec3(0.68, 0.44, 0.23), vec3(0.42, 0.22, 0.095), rsGrain * 0.55 + rsNoise(vLocal.xz * 60.0) * 0.25);
        float rsAngle = atan(vLocal.z, vLocal.x);
        float rsBrush = rsNoise(vec2(rsAngle * 5.0 + vFx.z * 50.0, vLocal.y * 90.0));
        vec3 rsLacquer = vColor * (0.9 + 0.16 * rsBrush);
        rsLacquer = mix(rsLacquer, vec3(0.035, 0.037, 0.05), vFx.w);
        diffuseColor.rgb = mix(rsWood, rsLacquer, rsPaint) * vShade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.78, mix(roughness, 0.3, vFx.x) + (rsBrush - 0.5) * 0.12, rsPaint);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = vFx.x * rsPaint * (1.0 - vFx.w);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += (rsLacquer * 0.9 + 0.06) * vFx.y * rsPaint;`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat *= rsPaint * mix(1.0, 0.5, vShade < 0.7 ? 1.0 : 0.0);`
      );
  };
  return mat;
}

function createVeilTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.font = '900 74px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffe9b0';
  for (let i = 0; i < 8; i++) g.fillText('?', 64 + i * 128, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const MARKS = ['●', '▲', '■', '★', '✚', '◆', '▬', '♥'];

function createMarkTexture(mark: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.font = '900 72px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 14;
  g.strokeStyle = '#10121a';
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) * (1024 / 7);
    g.strokeText(mark, x, 50);
    g.fillText(mark, x, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const CAPACITY = 260;

/** 同形狀共用一個 InstancedMesh：數百顆環也只要幾個 draw call。 */
export class RingRenderer {
  private meshes: Array<THREE.InstancedMesh | null> = SHAPES.map(() => null);
  private fx: Array<THREE.InstancedBufferAttribute | null> = SHAPES.map(() => null);
  private material = createLacquerMaterial();
  private veil: THREE.InstancedMesh;
  private marks: Array<THREE.InstancedMesh | null> = MARKS.map(() => null);
  /** 開啟後，桿上的環會印出每色專屬符號 */
  showMarks = false;
  private band: THREE.BufferGeometry;
  private m = new THREE.Matrix4();
  private s = new THREE.Vector3();

  constructor(private parent: THREE.Object3D) {
    const band = new THREE.CylinderGeometry(RING_RADIUS * 1.012, RING_RADIUS * 1.012, RING_HEIGHT * 0.8, 40, 1, true);
    this.band = band;
    this.veil = new THREE.InstancedMesh(
      band,
      new THREE.MeshBasicMaterial({ map: createVeilTexture(), transparent: true, depthWrite: false }),
      90
    );
    this.veil.frustumCulled = false;
    this.veil.count = 0;
    parent.add(this.veil);
  }

  private ensure(shape: number): THREE.InstancedMesh {
    const existing = this.meshes[shape];
    if (existing) return existing;
    const mesh = new THREE.InstancedMesh(buildRingGeometry(SHAPES[shape].id), this.material, CAPACITY);
    const fx = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
    fx.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('aFx', fx);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.meshes[shape] = mesh;
    this.fx[shape] = fx;
    this.parent.add(mesh);
    return mesh;
  }

  private ensureMark(i: number): THREE.InstancedMesh {
    const existing = this.marks[i];
    if (existing) return existing;
    const mesh = new THREE.InstancedMesh(
      this.band,
      new THREE.MeshBasicMaterial({ map: createMarkTexture(MARKS[i]), transparent: true, depthWrite: false }),
      16
    );
    mesh.frustumCulled = false;
    this.marks[i] = mesh;
    this.parent.add(mesh);
    return mesh;
  }

  sync(groups: ReadonlyArray<Iterable<Ring>>): void {
    const counts = SHAPES.map(() => 0);
    let veils = 0;
    const markCounts = MARKS.map(() => 0);
    for (const group of groups) {
      for (const ring of group) {
        const i = counts[ring.shape];
        if (i >= CAPACITY || ring.scale <= 0.001) continue;
        counts[ring.shape]++;
        const mesh = this.ensure(ring.shape);
        const wide = ring.scale * (1 + ring.squash * 0.35);
        this.s.set(wide, ring.scale * (1 - ring.squash), wide);
        this.m.compose(ring.pos, ring.quat, this.s);
        mesh.setMatrixAt(i, this.m);
        mesh.setColorAt(i, ring.color);
        this.fx[ring.shape]!.setXYZW(i, ring.metal, ring.glow, ring.seed, ring.veil);
        if (this.showMarks && ring.mark >= 0 && ring.veil < 0.5 && markCounts[ring.mark] < 16) {
          this.ensureMark(ring.mark).setMatrixAt(markCounts[ring.mark]++, this.m);
        }
        if (ring.veil > 0.5 && veils < 90) this.veil.setMatrixAt(veils++, this.m);
      }
    }
    this.meshes.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.count = counts[i];
      mesh.visible = counts[i] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      this.fx[i]!.needsUpdate = true;
    });
    this.marks.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.count = markCounts[i];
      mesh.visible = markCounts[i] > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.veil.count = veils;
    this.veil.visible = veils > 0;
    this.veil.instanceMatrix.needsUpdate = true;
  }
}
