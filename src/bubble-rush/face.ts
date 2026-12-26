import * as THREE from 'three';

export type Mood = 'normal' | 'angry' | 'happy' | 'worried' | 'shocked' | 'dizzy';

/** 機台的眼睛：會跟著燈看、眨眼、開心瞇眼、快沒時間時發抖、踩雷時嚇到。 */
export class Face {
  readonly group = new THREE.Group();
  private eyes: { root: THREE.Group; ball: THREE.Mesh; pupil: THREE.Group; arc: THREE.Mesh; lid: THREE.Mesh; side: number }[] = [];
  private owned: { dispose(): void }[] = [];
  private mood: Mood = 'normal';
  private hold = 0;
  private blink = 2;
  private t = 0;
  private look = new THREE.Vector2();
  private target = new THREE.Vector2();
  private open = 1;
  private size = 1;

  constructor(x: number, y: number, z: number, r: number, lidColor: number) {
    const own = <T extends { dispose(): void }>(o: T): T => {
      this.owned.push(o);
      return o;
    };
    const white = own(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
    const black = own(new THREE.MeshPhysicalMaterial({ color: 0x14151a, roughness: 0.15, clearcoat: 1 }));
    const glint = own(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const lidMat = own(new THREE.MeshPhysicalMaterial({ color: lidColor, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
    const sphere = own(new THREE.SphereGeometry(1, 32, 24));
    const arcGeo = own(new THREE.TorusGeometry(0.5, 0.15, 10, 28, Math.PI));
    for (const side of [-1, 1]) {
      const root = new THREE.Group();
      root.position.set(side * x, y, z);
      root.scale.setScalar(r);
      const ball = new THREE.Mesh(sphere, white);
      ball.scale.set(1, 1, 0.55);
      ball.castShadow = true;
      const pupil = new THREE.Group();
      const p = new THREE.Mesh(sphere, black);
      p.scale.set(0.56, 0.6, 0.22);
      const g = new THREE.Mesh(sphere, glint);
      g.scale.setScalar(0.16);
      g.position.set(0.2, 0.24, 0.2);
      pupil.add(p, g);
      const arc = new THREE.Mesh(arcGeo, black);
      arc.position.set(0, -0.2, 0.56);
      arc.visible = false;
      const lid = new THREE.Mesh(sphere, lidMat);
      lid.scale.set(1.08, 0.5, 0.62);
      root.add(ball, pupil, arc, lid);
      this.group.add(root);
      this.eyes.push({ root, ball, pupil, arc, lid, side });
    }
  }

  react(mood: Mood, seconds: number): void {
    this.mood = mood;
    this.hold = seconds;
  }

  lookAt(x: number, y: number): void {
    this.target.set(x / 2.4, (y - 2.6) / 4);
  }

  update(dt: number, base: Mood): void {
    this.t += dt;
    this.hold -= dt;
    const mood = this.hold > 0 ? this.mood : base;
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.4 + Math.random() * 3;
    const blinking = this.blink < 0 && mood === 'normal';
    const k = 1 - Math.exp(-dt * 20);
    this.look.lerp(this.target, k);
    this.open += ((blinking ? 0.08 : 1) - this.open) * (1 - Math.exp(-dt * 45));
    this.size += (({ normal: 1, angry: 1.12, happy: 1.05, worried: 1.1, shocked: 1.35, dizzy: 1.15 })[mood] - this.size) * k;
    for (const e of this.eyes) {
      const happy = mood === 'happy';
      const shake = mood === 'worried' ? Math.sin(this.t * 48) * 0.05 : 0;
      e.arc.visible = happy;
      e.pupil.visible = !happy;
      e.ball.scale.set(this.size, this.size * this.open, 0.55);
      const spin = this.t * 14 * e.side;
      const lx = mood === 'dizzy' ? Math.cos(spin) * 0.42 : this.look.x * 0.4 + shake;
      const ly = mood === 'dizzy' ? Math.sin(spin) * 0.42 : this.look.y * 0.4;
      e.pupil.position.set(lx, ly * this.open, 0.5);
      const small = mood === 'shocked' ? 0.5 : mood === 'worried' ? 0.8 : mood === 'angry' ? 0.72 : 1;
      e.pupil.scale.set(small, small * Math.max(0.1, this.open), 1);
      // 眼皮：平常微微蓋住上緣，緊張時變成八字眉
      e.lid.visible = mood !== 'happy' && mood !== 'shocked' && mood !== 'dizzy';
      e.lid.position.set(0, (mood === 'angry' ? 0.66 : 0.82) - (1 - this.open) * 0.75, mood === 'angry' ? 0.2 : 0.05);
      e.lid.rotation.z = mood === 'worried' ? -e.side * 0.5 : mood === 'angry' ? e.side * 0.55 : e.side * 0.1;
      e.arc.position.y = -0.2 + Math.abs(Math.sin(this.t * 11)) * 0.14;
    }
  }

  dispose(): void {
    this.owned.forEach((o) => o.dispose());
  }
}
