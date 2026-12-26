import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 長期目標：累積星星解鎖桿頂獎座。純收藏，不影響勝負。 */
export interface Trophy {
  id: string;
  name: string;
  icon: string;
  stars: number;
  color: number;
  metal: number;
  build: () => THREE.BufferGeometry;
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z = 0, rz = 0): THREE.BufferGeometry => {
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g.index ? g.toNonIndexed() : g;
};

function star(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.27 : 0.125;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 3 });
  g.translate(0, 0.1, -0.04);
  return g;
}

function crown(): THREE.BufferGeometry {
  const parts = [at(new THREE.CylinderGeometry(0.23, 0.2, 0.13, 28), 0, 0)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const [x, z] = [Math.cos(a) * 0.19, Math.sin(a) * 0.19];
    parts.push(at(new THREE.ConeGeometry(0.11, 0.22, 12), x, 0.15, z), at(new THREE.SphereGeometry(0.04, 12, 8), x, 0.26, z));
  }
  return mergeGeometries(parts)!;
}

function cat(): THREE.BufferGeometry {
  const head = new THREE.SphereGeometry(0.23, 28, 20);
  head.scale(1.1, 0.92, 1);
  return mergeGeometries([
    at(head, 0, 0.05),
    at(new THREE.ConeGeometry(0.095, 0.2, 14), -0.145, 0.25, 0, 0.32),
    at(new THREE.ConeGeometry(0.095, 0.2, 14), 0.145, 0.25, 0, -0.32),
    at(new THREE.SphereGeometry(0.028, 10, 8), 0, 0.04, 0.235),
  ])!;
}

export const TROPHIES: readonly Trophy[] = [
  { id: 'ball', name: '金球', icon: '●', stars: 0, color: 0xffc64a, metal: 1, build: () => new THREE.SphereGeometry(0.2, 28, 20) },
  { id: 'star', name: '星星', icon: '★', stars: 12, color: 0xffd23a, metal: 1, build: star },
  {
    id: 'gem', name: '水晶', icon: '◆', stars: 36, color: 0x35d6ff, metal: 0.25,
    build: () => {
      const g = new THREE.OctahedronGeometry(0.25);
      g.scale(0.82, 1.15, 0.82);
      g.translate(0, 0.1, 0);
      return g;
    },
  },
  { id: 'crown', name: '皇冠', icon: '♛', stars: 75, color: 0xffb830, metal: 1, build: crown },
  { id: 'cat', name: '橘貓', icon: '🐱', stars: 150, color: 0xf08a2c, metal: 0, build: cat },
];

export const nextTrophy = (stars: number): Trophy | null => TROPHIES.find((t) => t.stars > stars) ?? null;
