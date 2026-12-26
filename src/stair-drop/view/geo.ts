import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

const tmpColor = new THREE.Color();
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

/** 把許多上色零件合併成單一幾何，一個物件只花一次 draw call。 */
export class GeoBuilder {
  private parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], shade = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    M.compose(new THREE.Vector3(...pos), Q.setFromEuler(E.set(...rot)), new THREE.Vector3(...scale));
    // 底部稍暗的假環境遮蔽，免費的立體感
    g.computeBoundingBox();
    const bb = g.boundingBox as THREE.Box3;
    const h = Math.max(1e-4, bb.max.y - bb.min.y);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    tmpColor.set(color);
    for (let i = 0; i < p.count; i++) {
      const k = 1 - shade * (1 - (p.getY(i) - bb.min.y) / h);
      col[i * 3] = tmpColor.r * k;
      col[i * 3 + 1] = tmpColor.g * k;
      col[i * 3 + 2] = tmpColor.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(M);
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: number, pos: V3, rot: V3 = [0, 0, 0], shade = 0.25): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot, [1, 1, 1], shade);
  }

  rbox(w: number, h: number, d: number, r: number, color: number, pos: V3, rot: V3 = [0, 0, 0], shade = 0.25): this {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), color, pos, rot, [1, 1, 1], shade);
  }

  cyl(rt: number, rb: number, h: number, color: number, pos: V3, rot: V3 = [0, 0, 0], seg = 12, shade = 0.2): this {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, pos, rot, [1, 1, 1], shade);
  }

  cone(r: number, h: number, color: number, pos: V3, rot: V3 = [0, 0, 0], seg = 10): this {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, pos, rot, [1, 1, 1], 0.45);
  }

  ball(r: number, color: number, pos: V3, scale: V3 = [1, 1, 1], shade = 0.2, seg = 14): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), color, pos, [0, 0, 0], scale, shade);
  }

  torus(r: number, t: number, color: number, pos: V3, rot: V3 = [0, 0, 0], arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(r, t, 6, 16, arc), color, pos, rot);
  }

  get empty(): boolean {
    return this.parts.length === 0;
  }

  build(): THREE.BufferGeometry {
    const out = mergeGeometries(this.parts, false) as THREE.BufferGeometry;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    out.computeBoundingSphere();
    return out;
  }
}

/** 沿法線外擴的描邊材質（背面剔除反轉），讓主角在任何背景前都清楚 */
export function outlineMaterial(color: number, thickness: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uT: { value: thickness } },
    vertexShader: `uniform float uT; void main(){ vec3 p = position + normalize(normal) * uT; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uColor;
void main(){
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}`,
  });
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d') as CanvasRenderingContext2D);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
