import * as THREE from 'three';
import type { Pose } from './choreography';
import { DECK_Y, DOOR_X } from './layout';

/** 從大網格挑出需要的三角形，並重新打包頂點（只留用得到的）。 */
function subsetGeometry(
  src: THREE.BufferGeometry,
  keepVertex: (i: number) => boolean
): THREE.BufferGeometry {
  const index = src.index!;
  const remap = new Map<number, number>();
  const order: number[] = [];
  const out: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!tri.every(keepVertex)) continue;
    for (const v of tri) {
      let n = remap.get(v);
      if (n === undefined) {
        n = order.length;
        remap.set(v, n);
        order.push(v);
      }
      out.push(n);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const size = attr.itemSize;
    const isJoint = name === 'skinIndex';
    const arr = isJoint ? new Uint16Array(order.length * size) : new Float32Array(order.length * size);
    order.forEach((v, n) => {
      for (let c = 0; c < size; c++) arr[n * size + c] = attr.getComponent(v, c);
    });
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  geo.setIndex(out);
  return geo;
}

const X = new THREE.Vector3(1, 0, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/* ───────────────────────────── 貓 ───────────────────────────── */

const HEAD_SCALE = 7.6;
const LEG_SCALE = 8.4;
/** 原模型的頭本來就撇向一邊，轉回正面 */
const HEAD_REST_YAW = -0.62;
const smooth = THREE.MathUtils.smoothstep;
/** 模型裡前腳中軸（貓身座標：x 左右、y 高度、z 前後） */
const SHOULDER_Y = 0.205;
const ELBOW_Y = 0.125;
const WRIST_Y = 0.04;

interface Leg {
  root: THREE.Group;
  upper: THREE.Bone;
  fore: THREE.Bone;
  paw: THREE.Bone;
}

/**
 * 把站立的真貓網格拆成「頭胸」與「左右前掌」兩種綁骨零件：
 * 頭胸在門口探頭歪頭，前掌用二骨 IK 伸出去壓硬幣。
 */
export class CatActor {
  readonly root = new THREE.Group();
  private bust = new THREE.Group();
  private head!: THREE.Bone;
  private ears: THREE.Bone[] = [];
  private legs: Record<'-1' | '1', Leg>;

  constructor(gltfScene: THREE.Object3D) {
    gltfScene.updateMatrixWorld(true);
    let mesh: THREE.Mesh | null = null;
    gltfScene.traverse((o) => {
      if (!mesh && o instanceof THREE.Mesh) mesh = o;
    });
    const source = mesh as THREE.Mesh | null;
    if (!source) throw new Error('cat mesh missing');
    const geo = source.geometry.clone().applyMatrix4(source.matrixWorld);
    // 原模型斜站；轉正成臉朝 +z
    geo.rotateY(Math.atan2(0.586, 0.81));
    const material = (source.material as THREE.MeshStandardMaterial).clone();
    material.roughness = 0.82;
    material.metalness = 0;
    material.side = THREE.DoubleSide;

    this.buildBust(geo, material);
    this.legs = { '-1': this.buildLeg(geo, material, -1), '1': this.buildLeg(geo, material, 1) };
    geo.dispose();
    this.root.add(this.bust);
  }

  private buildBust(geo: THREE.BufferGeometry, material: THREE.Material): void {
    const p = geo.attributes.position;
    const part = subsetGeometry(geo, (i) => p.getZ(i) > -0.02 && p.getY(i) > 0.17);
    const pos = part.attributes.position as THREE.BufferAttribute;
    const n = pos.count;
    const idx = new Uint16Array(n * 4);
    const wgt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const head = smooth(y, 0.245, 0.315) * smooth(z, 0.03, 0.11);
      const ear = smooth(y, 0.4, 0.44) * smooth(Math.abs(x), 0.013, 0.028);
      idx.set([0, 1, x > 0 ? 2 : 3, 0], i * 4);
      wgt.set([1 - head, head * (1 - ear), head * ear, 0], i * 4);
      // 肩膀往內收，才擠得進玩具屋的門
      const squeeze = 1 - 0.3 * smooth(-y, -0.32, -0.25);
      pos.setX(i, x * squeeze);
      // 胸口往前送，像蹲在門口探頭，而不是遠遠站在屋裡
      pos.setZ(i, z + 0.075 * (1 - smooth(y, 0.24, 0.33)));
    }
    part.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    part.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));

    const body = new THREE.Bone();
    this.head = new THREE.Bone();
    this.head.position.set(0, 0.3, 0.135);
    body.add(this.head);
    for (const side of [1, -1]) {
      const ear = new THREE.Bone();
      ear.position.set(side * 0.03, 0.408 - 0.3, 0.14 - 0.135);
      this.head.add(ear);
      this.ears.push(ear);
    }
    this.bust.add(this.skin(part, material, body, [body, this.head, ...this.ears]));
    this.bust.scale.setScalar(HEAD_SCALE);
  }

  private buildLeg(geo: THREE.BufferGeometry, material: THREE.Material, side: -1 | 1): Leg {
    const p = geo.attributes.position;
    // 原模型是跨步站姿，只有 -x 那隻前腳完整可切；另一隻一律用鏡射的
    const inLeg = (i: number): boolean => p.getX(i) < -0.026 && p.getY(i) < 0.225 && p.getZ(i) > 0.02;
    const c = new THREE.Vector2();
    let k = 0;
    for (let i = 0; i < p.count; i++) {
      if (inLeg(i) && p.getY(i) < 0.09 && p.getY(i) > 0.045) {
        c.x += p.getX(i);
        c.y += p.getZ(i);
        k++;
      }
    }
    c.divideScalar(Math.max(1, k));
    // 腳掌高度只留軸線附近，剔除混進來的另一隻腳碎片
    const part = subsetGeometry(geo, (i) => inLeg(i) && (p.getY(i) > 0.1 || Math.abs(p.getX(i) - c.x) < 0.034));
    part.translate(-c.x, 0, -c.y);
    const pos = part.attributes.position as THREE.BufferAttribute;
    if (side === 1) {
      for (let i = 0; i < pos.count; i++) pos.setX(i, -pos.getX(i));
      const ix = part.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const b = ix.getX(i + 1);
        ix.setX(i + 1, ix.getX(i + 2));
        ix.setX(i + 2, b);
      }
    }
    const n = pos.count;
    const idx = new Uint16Array(n * 4);
    const wgt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = pos.getY(i);
      const fore = 1 - smooth(y, ELBOW_Y - 0.03, ELBOW_Y + 0.03);
      const paw = 1 - smooth(y, WRIST_Y - 0.018, WRIST_Y + 0.02);
      idx.set([0, 1, 2, 0], i * 4);
      wgt.set([1 - fore, fore * (1 - paw), fore * paw, 0], i * 4);
      // 上臂帶到一大片肩膀皮肉，壓回細長的圓柱才不會蓋住臉
      if (y > 0.05) {
        const rMax = THREE.MathUtils.lerp(0.03, 0.021, smooth(y, 0.07, 0.15));
        const r = Math.hypot(pos.getX(i), pos.getZ(i));
        if (r > rMax) {
          pos.setX(i, (pos.getX(i) * rMax) / r);
          pos.setZ(i, (pos.getZ(i) * rMax) / r);
        }
      }
    }
    part.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    part.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
    part.computeVertexNormals();

    const upper = new THREE.Bone();
    const fore = new THREE.Bone();
    const paw = new THREE.Bone();
    upper.position.y = SHOULDER_Y;
    fore.position.y = ELBOW_Y - SHOULDER_Y;
    paw.position.y = WRIST_Y - ELBOW_Y;
    upper.add(fore);
    fore.add(paw);
    const root = new THREE.Group();
    root.scale.setScalar(LEG_SCALE);
    root.add(this.skin(part, material, upper, [upper, fore, paw]));
    this.root.add(root);
    return { root, upper, fore, paw };
  }

  private skin(
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    rootBone: THREE.Bone,
    bones: THREE.Bone[]
  ): THREE.SkinnedMesh {
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.add(rootBone);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  update(p: Pose, side: -1 | 1, time: number): void {
    const breath = Math.sin(time * 2.6) * 0.012;
    const out = THREE.MathUtils.lerp(-1.5, 0.5, p.cat);
    // 鼻尖在模型 z ≈ 0.235；以鼻尖定位
    this.bust.position.set(DOOR_X, DECK_Y - 0.272 * HEAD_SCALE + breath, out - 0.235 * HEAD_SCALE);
    this.bust.visible = p.cat > 0.01 || p.door > 0.02;
    this.head.rotation.set(p.headPitch, p.headYaw + HEAD_REST_YAW, p.headRoll, 'YXZ');
    // 平常偶爾抖耳朵；困惑時壓成飛機耳
    const twitch = Math.max(0, Math.sin(time * 1.7) - 0.93) * 6 * Math.sin(time * 46);
    this.ears[0].rotation.z = -p.ears * 0.55 + twitch * 0.35;
    this.ears[1].rotation.z = p.ears * 0.55;

    for (const key of ['-1', '1'] as const) {
      const leg = this.legs[key];
      leg.root.visible = Number(key) === side && p.pz > -0.72;
    }
    this.solveLeg(this.legs[side === 1 ? '1' : '-1'], p, side);
  }

  private solveLeg(leg: Leg, p: Pose, side: number): void {
    const l1 = (SHOULDER_Y - ELBOW_Y) * LEG_SCALE;
    const l2 = (ELBOW_Y - WRIST_Y) * LEG_SCALE;
    // 伸得越遠腳掌越往前壓平；pawPitch 讓肉球朝前翹
    const pawQ = new THREE.Quaternion().setFromAxisAngle(X, -p.pawPitch - 0.12);
    const pad = new THREE.Vector3(0, -WRIST_Y * LEG_SCALE, 0.012 * LEG_SCALE).applyQuaternion(pawQ);
    const wrist = new THREE.Vector3(p.px, p.py, p.pz).sub(pad);
    const shoulder = new THREE.Vector3(DOOR_X + side * 0.36, DECK_Y + 0.4, -0.8);
    const reach = (l1 + l2) * 0.985;
    // 肩膀跟著往前送，手臂才不會被拉長
    const dy = wrist.y - shoulder.y;
    const dx = wrist.x - shoulder.x;
    const maxDz = Math.sqrt(Math.max(0.01, reach * reach - dy * dy - dx * dx));
    shoulder.z = Math.max(shoulder.z, wrist.z - maxDz);

    const dir = wrist.clone().sub(shoulder);
    const dist = Math.min(dir.length(), reach);
    dir.normalize();
    const cosA = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const pole = new THREE.Vector3(side, 0.2, 0);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = shoulder
      .clone()
      .addScaledVector(dir, l1 * cosA)
      .addScaledVector(pole, l1 * Math.sqrt(1 - cosA * cosA));

    leg.root.position.copy(shoulder).setY(shoulder.y - SHOULDER_Y * LEG_SCALE);
    const q1 = new THREE.Quaternion().setFromUnitVectors(DOWN, elbow.clone().sub(shoulder).normalize());
    const q2 = new THREE.Quaternion().setFromUnitVectors(DOWN, wrist.clone().sub(elbow).normalize());
    leg.upper.quaternion.copy(q1);
    leg.fore.quaternion.copy(q1).invert().multiply(q2);
    leg.paw.quaternion.copy(q2).invert().multiply(pawQ);
  }
}

/* ───────────────────────────── 人手 ───────────────────────────── */

const HAND_SCALE = 13;
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'] as const;
type Curl = readonly [number, number, number];
/** 每根手指三節的彎曲角：張開 / 捏住 / 戳 */
const CURLS: Record<(typeof FINGERS)[number], { open: Curl; pinch: Curl; poke: Curl }> = {
  Index: { open: [0.25, 0.3, 0.15], pinch: [0.55, 0.5, 0.3], poke: [-0.02, 0.04, 0.02] },
  Middle: { open: [0.3, 0.35, 0.2], pinch: [0.62, 0.6, 0.35], poke: [1.25, 1.35, 0.8] },
  Ring: { open: [0.36, 0.42, 0.25], pinch: [0.85, 0.8, 0.45], poke: [1.35, 1.4, 0.85] },
  Pinky: { open: [0.4, 0.45, 0.3], pinch: [0.95, 0.9, 0.5], poke: [1.4, 1.4, 0.85] },
};
/** 拇指根部：[繞指向軸內收, 朝掌心彎] */
const THUMB = {
  open: [0.1, 0.05] as const,
  pinch: [0.62, 0.2] as const,
  poke: [-0.1, -0.35] as const,
};

interface RestBone {
  bone: THREE.Bone;
  rest: THREE.Quaternion;
  worldInv: THREE.Quaternion;
}

/** 從 CC0 女主人模型切出右前臂，五指骨架保留；以「指尖」定位。 */
export class HandActor {
  readonly root = new THREE.Group();
  private bones = new Map<string, RestBone>();
  private restBasisInv = new THREE.Matrix4();
  private curlAxis = new THREE.Vector3();
  private forward = new THREE.Vector3();
  private tipExt = { index: new THREE.Vector3(), thumb: new THREE.Vector3() };

  constructor(gltfScene: THREE.Object3D) {
    gltfScene.updateMatrixWorld(true);
    let found: THREE.SkinnedMesh | null = null;
    gltfScene.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) found = o;
      if (o instanceof THREE.Bone) {
        this.bones.set(o.name, {
          bone: o,
          rest: o.quaternion.clone(),
          worldInv: o.getWorldQuaternion(new THREE.Quaternion()).invert(),
        });
      }
    });
    const mesh = found as THREE.SkinnedMesh | null;
    if (!mesh) throw new Error('hand mesh missing');

    const keep = new Set<number>();
    mesh.skeleton.bones.forEach((b, i) => {
      if (/^Right(Hand|ForeArm|Arm)/.test(b.name)) keep.add(i);
    });
    const si = mesh.geometry.attributes.skinIndex;
    const sw = mesh.geometry.attributes.skinWeight;
    const geo = subsetGeometry(mesh.geometry, (v) => {
      let w = 0;
      for (let c = 0; c < 4; c++) if (keep.has(si.getComponent(v, c))) w += sw.getComponent(v, c);
      return w > 0.6;
    });
    mesh.geometry.dispose();
    mesh.geometry = geo;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mat.roughness = 0.62;
    mat.metalness = 0;
    mesh.material = mat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const w = (name: string): THREE.Vector3 =>
      this.bones.get(name)!.bone.getWorldPosition(new THREE.Vector3());
    this.forward = w('RightHandMiddle1').sub(w('RightHand')).normalize();
    // 靜止姿勢掌心朝 +z
    const palm = new THREE.Vector3(0, 0, 1);
    palm.addScaledVector(this.forward, -palm.dot(this.forward)).normalize();
    this.curlAxis.crossVectors(this.forward, palm);
    this.restBasisInv.makeBasis(this.curlAxis, this.forward, palm).invert();
    for (const [key, f] of [['index', 'Index'], ['thumb', 'Thumb']] as const) {
      const tip = w(`RightHand${f}3`);
      const ext = tip.clone().sub(w(`RightHand${f}2`)).multiplyScalar(1.25).add(tip);
      this.tipExt[key].copy(this.bones.get(`RightHand${f}3`)!.bone.worldToLocal(ext));
    }
    this.addSleeve();
    this.root.add(gltfScene);
    this.root.scale.setScalar(HAND_SCALE);
  }

  /** 模型只切到上臂；接一截同色袖子延伸到鏡頭外，斷口才不會入鏡 */
  private addSleeve(): void {
    const arm = this.bones.get('RightArm')!.bone;
    const from = arm.getWorldPosition(new THREE.Vector3());
    const elbow = this.bones.get('RightForeArm')!.bone.getWorldPosition(new THREE.Vector3());
    const dir = from.clone().sub(elbow).normalize();
    const len = 0.9;
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.056, len, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xb04420, roughness: 0.85, side: THREE.DoubleSide })
    );
    tube.castShadow = true;
    tube.position.copy(elbow).addScaledVector(dir, len / 2 + 0.07);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    arm.attach(tube);
  }

  private rotate(name: string, turns: [THREE.Vector3, number][]): void {
    const b = this.bones.get(name)!;
    b.bone.quaternion.copy(b.rest);
    for (const [axis, angle] of turns) {
      const local = axis.clone().applyQuaternion(b.worldInv).normalize();
      b.bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(local, angle));
    }
  }

  update(p: Pose, time: number): void {
    this.root.visible = p.hx < 7.35;
    if (!this.root.visible) return;
    const mix = (o: number, g: number, k: number): number =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(o, g, p.grip), k, p.poke);
    for (const f of FINGERS) {
      const c = CURLS[f];
      for (let i = 0; i < 3; i++) {
        this.rotate(`RightHand${f}${i + 1}`, [[this.curlAxis, mix(c.open[i], c.pinch[i], c.poke[i])]]);
      }
    }
    const tw = mix(THUMB.open[0], THUMB.pinch[0], THUMB.poke[0]);
    const tc = mix(THUMB.open[1], THUMB.pinch[1], THUMB.poke[1]);
    this.rotate('RightHandThumb1', [[this.forward, -tw], [this.curlAxis, tc * 0.4]]);
    this.rotate('RightHandThumb2', [[this.curlAxis, tc]]);
    this.rotate('RightHandThumb3', [[this.curlAxis, tc]]);

    // 掌面朝下略偏左，指向畫面左後方的投幣台
    const cp = Math.cos(p.hPitch);
    const f = new THREE.Vector3(-Math.sin(p.hYaw) * cp, -Math.sin(p.hPitch), -Math.cos(p.hYaw) * cp);
    const palm = new THREE.Vector3(-0.45 * (1 - p.poke * 0.6), -1, 0);
    palm.addScaledVector(f, -palm.dot(f)).normalize();
    const side = new THREE.Vector3().crossVectors(f, palm);
    const basis = new THREE.Matrix4().makeBasis(side, f, palm).multiply(this.restBasisInv);
    this.root.quaternion.setFromRotationMatrix(basis);
    this.root.position.set(0, 0, 0);
    this.root.updateMatrixWorld(true);

    const tip = this.bones.get('RightHandIndex3')!.bone.localToWorld(this.tipExt.index.clone());
    const thumb = this.bones.get('RightHandThumb3')!.bone.localToWorld(this.tipExt.thumb.clone());
    const anchor = tip.clone().lerp(thumb, 0.5 * (1 - p.poke));
    // 真人的手不會完全靜止
    const tremor = 0.008;
    this.root.position
      .set(p.hx + Math.sin(time * 9.1) * tremor, p.hy + Math.sin(time * 7.3) * tremor, p.hz)
      .sub(anchor);
  }
}
