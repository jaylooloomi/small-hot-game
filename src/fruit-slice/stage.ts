import * as THREE from 'three';
import { LEVELS } from './quality';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SeededRng } from '../engine/prng';

export const BOARD = { width: 7.4, depth: 5.4, z: 0.1, thickness: 0.2 };
export const GROUND_Y = -BOARD.thickness;

/** 攝影棚柔光箱環境：給果皮與濕潤切面漂亮的反光 */
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'varying vec3 v; void main(){ float h = normalize(v).y; vec3 c = mix(vec3(.44,.45,.36), vec3(.62,.68,.72), smoothstep(-.15,.25,h)); gl_FragColor = vec4(mix(c, vec3(.85,.93,1.05), smoothstep(.2,1.,h)), 1.); }',
    }),
  );
  env.add(sky);
  const panel = (x: number, y: number, z: number, w: number, h: number, power: number, tint: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(-7, 9, -3, 6, 5, 9, 0xfff4e2);
  panel(8, 7, -5, 3, 6, 6, 0xe8f2ff);
  panel(0, 8, 9, 9, 2.5, 3, 0xffffff);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(env, 0.02).texture;
  pmrem.dispose();
  env.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return texture;
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}

function addBoard(scene: THREE.Scene, rng: SeededRng): void {
  // 白色 PE 砧板：細格防滑壓紋與淡淡刀痕
  const bump = canvasTexture(1024, (g) => {
    g.fillStyle = '#999';
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = '#7c7c7c';
    for (let y = 0; y < 1024; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < 1024; x += 12) g.fillRect(x, y, 4, 4);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(40,40,40,${rng.range(0.15, 0.55)})`;
      g.lineWidth = rng.range(0.6, 1.8);
      const x = rng.range(180, 840);
      const y = rng.range(150, 700);
      const l = rng.range(60, 260);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng.range(-24, 24), y + l);
      g.stroke();
    }
  });
  const board = new THREE.Mesh(
    new RoundedBoxGeometry(BOARD.width, BOARD.thickness, BOARD.depth, 5, 0.09),
    new THREE.MeshPhysicalMaterial({ color: 0xd9dbd8, roughness: 0.42, bumpMap: bump, bumpScale: 0.9, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
  );
  board.position.set(0, -BOARD.thickness / 2, BOARD.z);
  board.receiveShadow = board.castShadow = true;
  scene.add(board);
  const slot = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.4, 6, 24).rotateX(Math.PI / 2).scale(1, 0.01, 1), new THREE.MeshStandardMaterial({ color: 0x2c4c1a, roughness: 1 }));
  slot.position.set(-BOARD.width / 2 + 0.4, 0.001, BOARD.z);
  scene.add(slot);
}

function addGrass(scene: THREE.Scene, rng: SeededRng, count: number): THREE.InstancedMesh {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0x2a5210, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y - 0.1;
  ground.receiveShadow = true;
  scene.add(ground);

  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.022, 0, 0, 0.022, 0, 0, -0.016, 0.17, 0.03, 0.016, 0.17, 0.03, 0, 0.32, 0.12], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([-0.3, 0.8, 0.3, 0.3, 0.8, 0.3, -0.3, 0.9, 0.2, 0.3, 0.9, 0.2, 0, 1, 0], 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute([0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 1.25, 1.25, 1.1], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, vertexColors: true }), count);
  const m = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < count; ) {
    const x = rng.range(-10, 10);
    const z = rng.range(-12.5, 10);
    if (Math.abs(x) < BOARD.width / 2 - 0.03 && Math.abs(z - BOARD.z) < BOARD.depth / 2 - 0.03) continue;
    m.position.set(x, GROUND_Y - 0.1, z);
    m.rotation.set(rng.range(-0.3, 0.3), rng.range(0, 6.28), rng.range(-0.3, 0.3));
    m.scale.set(rng.range(0.8, 1.5), rng.range(0.6, 1.15), 1);
    m.updateMatrix();
    grass.setMatrixAt(i, m.matrix);
    grass.setColorAt(i, c.setHSL(rng.range(0.25, 0.31), rng.range(0.6, 0.8), rng.range(0.2, 0.36)));
    i++;
  }
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  scene.add(grass);

  // 點綴小花
  const petal = new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.25, 0.7).translate(0.085, 0, 0);
  const petals = new THREE.InstancedMesh(petal, new THREE.MeshStandardMaterial({ roughness: 0.6 }), 5 * 34);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.6 }), 34);
  for (let f = 0; f < 34; f++) {
    const side = f % 3;
    const x = side === 0 ? rng.range(-8, 8) : (side === 1 ? -1 : 1) * rng.range(4, 7.5);
    const z = side === 0 ? rng.range(-8.6, -3) : rng.range(-3, 3.4);
    const y = GROUND_Y + rng.range(0.16, 0.24);
    const s = rng.range(0.8, 1.35);
    const spin = rng.range(0, 6);
    c.set([0xff8fc4, 0xffffff, 0xf26fb4][rng.int(0, 2)]);
    for (let p = 0; p < 5; p++) {
      m.position.set(x, y, z);
      m.rotation.set(0, spin + (p * Math.PI * 2) / 5, 0.22);
      m.scale.setScalar(s);
      m.updateMatrix();
      petals.setMatrixAt(f * 5 + p, m.matrix);
      petals.setColorAt(f * 5 + p, c);
    }
    m.position.y = y + 0.02;
    m.updateMatrix();
    hearts.setMatrixAt(f, m.matrix);
  }
  petals.frustumCulled = hearts.frustumCulled = false;
  scene.add(petals, hearts);
  return grass;
}

/** 刀刃沿 -z、刀鋒在 y=0；原點位於刀身中央。 */
export function makeKnife(): THREE.Group {
  const knife = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-2, 0.02);
  shape.lineTo(0.7, 0);
  shape.quadraticCurveTo(1.7, 0.04, 2.25, 0.46);
  shape.quadraticCurveTo(1.4, 0.8, 0, 0.86);
  shape.lineTo(-2, 0.86);
  shape.closePath();
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 });
  blade.translate(0, 0.012, -0.006);
  blade.rotateY(Math.PI / 2);
  const brushed = canvasTexture(256, (g) => {
    g.fillStyle = '#888';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.09)`;
      g.fillRect(Math.random() * 256, 0, 1, 256);
    }
  });
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xdfe5ea, metalness: 1, roughness: 0.26, bumpMap: brushed, bumpScale: 0.12 });
  const bladeMesh = new THREE.Mesh(blade, steel);
  knife.add(bladeMesh);
  const bolster = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.5, 0.2, 3, 0.05), steel);
  bolster.position.set(0, 0.6, 2.06);
  const wood = new THREE.MeshPhysicalMaterial({ color: 0x4a2413, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.36, 1.7, 5, 0.09), wood);
  handle.position.set(0, 0.62, 2.98);
  handle.rotation.x = -0.05;
  knife.add(bolster, handle);
  for (let i = 0; i < 3; i++) {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.215, 16), steel);
    rivet.rotation.z = Math.PI / 2;
    rivet.position.set(0, 0.6 + i * 0.024, 2.5 + i * 0.48);
    knife.add(rivet);
  }
  knife.traverse((o) => {
    o.castShadow = true;
  });
  return knife;
}

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  resize(): void;
  setQuality(level: number): void;
  /** 落刀震動，power 約 0–1 */
  shake(power: number): void;
  /** push：0 為全景、1 為特寫；特寫距離依 focus.width（散落寬度）計算 */
  moveCamera(time: number, push: number, focus: { x: number; z: number; width: number }): void;
}

export function createStage(host: HTMLElement, rng: SeededRng): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2c5514);
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.45;

  const key = new THREE.DirectionalLight(0xfff0da, 2.25);
  key.position.set(-5, 10, 3.2);
  key.castShadow = true;
  const mobile = matchMedia('(pointer: coarse)').matches;
  key.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7.5, bottom: -6, near: 1, far: 26 });
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0xdfeeff, 0.5);
  rim.position.set(5, 5, -7);
  scene.add(key, rim);

  const grassTotal = mobile ? 20000 : 38000;
  const grass = addGrass(scene, rng, grassTotal);
  addBoard(scene, rng);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const target = new THREE.Vector3();
  const dir = new THREE.Vector3(0, 0.79, 0.61).normalize();
  let distance = 11;
  let shift = 0;
  let trauma = 0;
  let quality: (typeof LEVELS)[number] = LEVELS[0];
  let lastTime = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    renderer,
    scene,
    camera,
    setQuality(level) {
      quality = LEVELS[level];
      grass.count = Math.round(grassTotal * quality.grass);
      key.shadow.mapSize.setScalar((mobile ? 1024 : 2048) * quality.shadow);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      this.resize();
    },
    resize() {
      const w = host.clientWidth || innerWidth;
      const h = host.clientHeight || innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2) * quality.scale);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // 直式畫面依寬度拉遠，確保整塊砧板的切割區都看得到
      distance = Math.max(11.4, 2.6 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
      shift = camera.aspect < 1 ? -0.7 : -1.35;
    },
    shake(power) {
      if (!calm) trauma = Math.min(1, trauma + power);
    },
    moveCamera(time, push, focus) {
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const close = Math.max((focus.width / 2 + 0.95) / (half * camera.aspect), 2.1 / half);
      const d = THREE.MathUtils.lerp(distance, Math.min(distance * 1.4, close), push);
      target.set(focus.x * push + Math.sin(time * 0.17) * 0.1, 0.1, THREE.MathUtils.lerp(shift, focus.z - 0.12, push));
      camera.position.copy(target).addScaledVector(dir, d);
      camera.position.x += Math.sin(time * 0.23 + 1) * 0.28;
      camera.lookAt(target);
      trauma *= Math.exp(-Math.max(0, time - lastTime) * 13);
      lastTime = time;
      camera.position.y += Math.sin(time * 95) * trauma * 0.05;
      camera.rotation.z += Math.sin(time * 71 + 1) * trauma * 0.0035;
    },
  };
}
