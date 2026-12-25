import * as THREE from 'three';
import { EngineSnapshot } from '../../engine';
import { GameSceneAdapter, SkinItemVisual } from '../types';
import { createCatItemMesh } from './itemModels';
import { CAT_ITEM_MAP } from './tuning';

interface FallingItem {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  shattered: boolean;
  spec: SkinItemVisual;
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const TABLE_Y = 0;
const ITEM_START_X = -0.15;
const ITEM_EDGE_X = 1.62;
const ITEM_Z = 0.2;

export class CatGameScene implements GameSceneAdapter {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private baseCameraPos = new THREE.Vector3(0.22, 2.35, 5.25);
  private baseCameraTarget = new THREE.Vector3(0.22, 0.85, -0.35);

  // Cat actor
  private catGroup = new THREE.Group();
  private catHead = new THREE.Group();
  private catPaw = new THREE.Group();
  private catArmMesh!: THREE.Mesh;
  private catPawMitt!: THREE.Group;
  private catTail = new THREE.Group();
  private catEyesInnocent = new THREE.Group();
  private catEyesMischief = new THREE.Group();
  private catEyesShocked = new THREE.Group();
  private innocentHalo!: THREE.Mesh;

  // Owner actor
  private ownerGroup = new THREE.Group();
  private ownerHead = new THREE.Group();
  private ownerRightArm = new THREE.Group();
  private ownerLeftArm = new THREE.Group();
  private ownerPhone!: THREE.Mesh;
  private ownerVisionCone!: THREE.Mesh;
  private ownerCurrentYaw = Math.PI;
  private ownerAlertRing!: THREE.Mesh;

  // Dynamic lights
  private sunLight!: THREE.DirectionalLight;
  private dangerLight!: THREE.PointLight;

  // Items & Next-Item preview & FX
  private currentItemId = '';
  private currentItemMesh: THREE.Group | null = null;
  private currentItemScaleAnim = 1;
  private nextItemId = '';
  private nextItemMesh: THREE.Group | null = null;
  private rareAuraRing!: THREE.Mesh;
  private fallingItems: FallingItem[] = [];
  private shards: ShardParticle[] = [];
  private shardGeom = new THREE.OctahedronGeometry(0.08, 0);

  // Camera shake, caught pickup timer & clock
  private shakeIntensity = 0;
  private caughtElapsed = 0;
  private time = 0;
  private onCrashImpact?: (spec: SkinItemVisual) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onCrashImpact?: (spec: SkinItemVisual) => void
  ) {
    this.container = container;
    this.onCrashImpact = onCrashImpact;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf6ead7);
    this.scene.fog = new THREE.Fog(0xf6ead7, 9, 20);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    this.updateResponsiveCamera(width, height);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.setupLighting();
    this.buildRoomAndDesk();
    this.buildCat();
    this.buildOwner();
    this.buildRareAura();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff8ee, 0xc7a786, 0.95);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    this.sunLight.position.set(-4.5, 7.2, 4.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 18;
    const d = 5.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0xdceeff, 0.45);
    rim.position.set(4, 3.5, -4);
    this.scene.add(rim);

    this.dangerLight = new THREE.PointLight(0xff4d4d, 0, 8);
    this.dangerLight.position.set(0.3, 2.2, -1.5);
    this.scene.add(this.dangerLight);
  }

  private buildRoomAndDesk(): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0xdfb98e, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.1;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 12),
      new THREE.MeshStandardMaterial({ color: 0xf7eee0, roughness: 0.92 })
    );
    wall.position.set(0, 3.2, -5.2);
    wall.receiveShadow = true;
    this.scene.add(wall);

    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(22, 2.4, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xeadac3, roughness: 0.88 })
    );
    wainscot.position.set(0, -0.9, -5.15);
    this.scene.add(wainscot);

    // Sunny window
    const windowGroup = new THREE.Group();
    windowGroup.position.set(-2.7, 2.55, -5.08);
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.2),
      new THREE.MeshBasicMaterial({ color: 0xcbeeff })
    );
    windowGroup.add(sky);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xfffaf3, roughness: 0.5 });
    windowGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.12, 0.1), frameMat));
    windowGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.1), frameMat));
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.16, 0.14), frameMat);
    topBar.position.y = 1.14;
    windowGroup.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.18, 0.18), frameMat);
    botBar.position.y = -1.14;
    windowGroup.add(botBar);
    this.scene.add(windowGroup);

    // Framed poster
    const posterFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 1.65, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x8f623c, roughness: 0.65 })
    );
    posterFrame.position.set(2.9, 2.55, -5.1);
    this.scene.add(posterFrame);
    const posterCanvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xfef3d8, roughness: 0.8 })
    );
    posterCanvas.position.set(2.9, 2.55, -5.05);
    this.scene.add(posterCanvas);
    const posterSun = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 20),
      new THREE.MeshBasicMaterial({ color: 0xf4a261 })
    );
    posterSun.position.set(2.9, 2.75, -5.04);
    this.scene.add(posterSun);

    // Sofa behind owner
    const sofaBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.9, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x739072, roughness: 0.85 })
    );
    sofaBase.position.set(0.3, -1.35, -3.5);
    sofaBase.receiveShadow = true;
    this.scene.add(sofaBase);

    // Honey-Oak Desk with crisp right drop-off edge
    const deskGroup = new THREE.Group();
    const deskWidth = 5.4;
    const deskRightEdge = 1.72;
    const deskCenterX = deskRightEdge - deskWidth / 2;

    const topMat = new THREE.MeshStandardMaterial({ color: 0xd9a166, roughness: 0.52 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xb97c44, roughness: 0.6 });

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskWidth, 0.22, 2.45), topMat);
    deskTop.position.set(deskCenterX, TABLE_Y - 0.11, 0.25);
    deskTop.receiveShadow = true;
    deskTop.castShadow = true;
    deskGroup.add(deskTop);

    const edgeLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.23, 2.47),
      new THREE.MeshStandardMaterial({ color: 0xc5864c, roughness: 0.45 })
    );
    edgeLip.position.set(deskRightEdge - 0.05, TABLE_Y - 0.11, 0.25);
    deskGroup.add(edgeLip);

    const edgeStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(0.06, 1.9),
      new THREE.MeshBasicMaterial({ color: 0xffe4b5, transparent: true, opacity: 0.55 })
    );
    edgeStripe.rotation.x = -Math.PI / 2;
    edgeStripe.position.set(deskRightEdge - 0.14, TABLE_Y + 0.004, 0.25);
    deskGroup.add(edgeStripe);

    for (const lx of [deskRightEdge - 0.26, deskCenterX - deskWidth / 2 + 0.4]) {
      for (const lz of [-0.75, 1.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 2.0, 10), trimMat);
        leg.position.set(lx, -1.15, lz);
        deskGroup.add(leg);
      }
    }

    const matDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0xf4e3c9, roughness: 0.9 })
    );
    matDisk.position.set(-0.2, TABLE_Y + 0.008, 0.2);
    matDisk.receiveShadow = true;
    deskGroup.add(matDisk);

    this.scene.add(deskGroup);
  }

  private buildCat(): void {
    const orange = new THREE.MeshStandardMaterial({ color: 0xf2994a, roughness: 0.65 });
    const stripe = new THREE.MeshStandardMaterial({ color: 0xc96b27, roughness: 0.7 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xfff3de, roughness: 0.7 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xffa6b8, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.2 });

    this.catGroup.position.set(-1.35, TABLE_Y, 0.25);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 18), orange);
    body.scale.set(1.05, 1.12, 0.95);
    body.position.set(0, 0.48, 0);
    body.castShadow = true;
    this.catGroup.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), cream);
    belly.position.set(0.18, 0.42, 0.24);
    this.catGroup.add(belly);

    const leftPaw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), cream);
    leftPaw.scale.set(1.2, 0.7, 1.1);
    leftPaw.position.set(0.28, 0.11, 0.34);
    this.catGroup.add(leftPaw);

    // Shoulder-anchored stretching pushing paw with pink toe beans
    this.catPaw.position.set(0.24, 0.4, 0.08);
    this.catArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 1.0, 12), orange);
    this.catArmMesh.rotation.z = -Math.PI / 2;
    this.catArmMesh.position.set(0.25, 0, 0);
    this.catArmMesh.scale.set(1, 0.5, 1);
    this.catArmMesh.castShadow = true;
    this.catPaw.add(this.catArmMesh);

    this.catPawMitt = new THREE.Group();
    this.catPawMitt.position.set(0.5, 0, 0);
    const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), cream);
    mitt.scale.set(1.15, 0.85, 1.0);
    mitt.castShadow = true;
    this.catPawMitt.add(mitt);

    const beanMain = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pink);
    beanMain.position.set(0.09, -0.02, 0.08);
    this.catPawMitt.add(beanMain);
    this.catPaw.add(this.catPawMitt);
    this.catGroup.add(this.catPaw);

    // Head
    this.catHead.position.set(0.08, 1.08, 0.06);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.41, 20, 18), orange);
    skull.scale.set(1.08, 0.96, 1.0);
    skull.castShadow = true;
    this.catHead.add(skull);

    for (const sz of [-0.09, 0, 0.09]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.045), stripe);
      st.position.set(0.14, 0.33, sz);
      st.rotation.z = -0.35;
      this.catHead.add(st);
    }

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), cream);
    muzzle.scale.set(0.85, 0.72, 1.25);
    muzzle.position.set(0.31, -0.08, 0.14);
    this.catHead.add(muzzle);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.06, 3), pink);
    nose.rotation.x = Math.PI;
    nose.rotation.y = Math.PI / 2;
    nose.position.set(0.41, -0.02, 0.18);
    this.catHead.add(nose);

    for (const ez of [-0.22, 0.22]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4), orange);
      ear.position.set(-0.02, 0.4, ez);
      ear.rotation.x = ez > 0 ? 0.28 : -0.28;
      ear.rotation.y = 0.2;
      ear.castShadow = true;
      this.catHead.add(ear);

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), pink);
      inner.position.set(0.04, 0.38, ez);
      inner.rotation.x = ez > 0 ? 0.28 : -0.28;
      this.catHead.add(inner);
    }

    for (const [ex, ez] of [
      [0.36, 0.22],
      [0.24, 0.34],
    ]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), dark);
      eye.position.set(ex, 0.08, ez);
      this.catEyesInnocent.add(eye);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(ex + 0.05, 0.11, ez + 0.045);
      this.catEyesInnocent.add(glint);
    }
    this.catHead.add(this.catEyesInnocent);

    for (const [ex, ez] of [
      [0.36, 0.22],
      [0.24, 0.34],
    ]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.11), dark);
      slit.position.set(ex + 0.02, 0.08, ez);
      slit.rotation.z = -0.25;
      this.catEyesMischief.add(slit);
    }
    this.catEyesMischief.visible = false;
    this.catHead.add(this.catEyesMischief);

    // Wide innocent-shocked eyes when scooped up by owner!
    for (const [ex, ez] of [
      [0.36, 0.22],
      [0.24, 0.34],
    ]) {
      const white = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      white.position.set(ex, 0.09, ez);
      this.catEyesShocked.add(white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), dark);
      pupil.position.set(ex + 0.072, 0.095, ez + 0.055);
      this.catEyesShocked.add(pupil);
      const tearSparkle = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      tearSparkle.position.set(ex + 0.088, 0.125, ez + 0.068);
      this.catEyesShocked.add(tearSparkle);
    }
    this.catEyesShocked.visible = false;
    this.catHead.add(this.catEyesShocked);

    this.innocentHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0 })
    );
    this.innocentHalo.rotation.x = Math.PI / 2;
    this.innocentHalo.position.set(0.02, 0.72, 0);
    this.catHead.add(this.innocentHalo);

    this.catGroup.add(this.catHead);

    this.catTail.position.set(-0.46, 0.32, -0.05);
    const tailSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 6, 10), orange);
    tailSeg1.rotation.z = 0.8;
    tailSeg1.position.set(-0.18, 0.22, 0);
    this.catTail.add(tailSeg1);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), cream);
    tailTip.position.set(-0.36, 0.44, 0);
    this.catTail.add(tailTip);
    this.catGroup.add(this.catTail);

    this.scene.add(this.catGroup);
  }

  private buildOwner(): void {
    const skin = new THREE.MeshStandardMaterial({ color: 0xfad2b4, roughness: 0.65 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.7 });
    const sweater = new THREE.MeshStandardMaterial({ color: 0x457b9d, roughness: 0.78 });
    const collar = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d1f26, roughness: 0.3 });

    this.ownerGroup.position.set(0.45, -0.35, -2.55);
    this.ownerGroup.rotation.y = Math.PI;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.35, 18), sweater);
    torso.position.y = 0.7;
    torso.castShadow = true;
    this.ownerGroup.add(torso);

    const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), collar);
    neckCollar.rotation.x = Math.PI / 2;
    neckCollar.position.y = 1.38;
    this.ownerGroup.add(neckCollar);

    this.ownerRightArm.position.set(0.52, 1.18, 0.05);
    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 8, 10), sweater);
    rArm.rotation.x = -0.95;
    rArm.position.set(0, -0.18, 0.25);
    this.ownerRightArm.add(rArm);

    this.ownerPhone = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.4, 0.035),
      new THREE.MeshStandardMaterial({
        color: 0x222630,
        emissive: 0x62d4ff,
        emissiveIntensity: 0.55,
      })
    );
    this.ownerPhone.position.set(-0.22, -0.25, 0.56);
    this.ownerPhone.rotation.x = -0.5;
    this.ownerRightArm.add(this.ownerPhone);
    this.ownerGroup.add(this.ownerRightArm);

    this.ownerLeftArm.position.set(-0.52, 1.18, 0.05);
    const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 8, 10), sweater);
    lArm.rotation.x = -0.9;
    lArm.position.set(0, -0.18, 0.24);
    this.ownerLeftArm.add(lArm);
    this.ownerGroup.add(this.ownerLeftArm);

    this.ownerHead.position.set(0, 1.78, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 18), skin);
    skull.castShadow = true;
    this.ownerHead.add(skull);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.425, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hair
    );
    hairCap.position.set(0, 0.04, -0.02);
    this.ownerHead.add(hairCap);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), hair);
    hairBack.position.set(0, -0.02, -0.14);
    this.ownerHead.add(hairBack);

    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), hair);
    hairBun.position.set(0, 0.22, -0.42);
    this.ownerHead.add(hairBun);

    for (const ex of [-0.39, 0.39]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skin);
      ear.position.set(ex, 0, 0);
      this.ownerHead.add(ear);
    }

    for (const ex of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), dark);
      eye.position.set(ex, 0.04, 0.365);
      this.ownerHead.add(eye);

      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 18), dark);
      frame.position.set(ex, 0.04, 0.38);
      this.ownerHead.add(frame);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.03), hair);
      brow.position.set(ex, 0.17, 0.37);
      brow.rotation.z = ex < 0 ? -0.22 : 0.22;
      this.ownerHead.add(brow);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.02), dark);
    bridge.position.set(0, 0.05, 0.385);
    this.ownerHead.add(bridge);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.026, 0.02), dark);
    mouth.position.set(0, -0.13, 0.37);
    this.ownerHead.add(mouth);

    const coneGeom = new THREE.ConeGeometry(1.75, 4.2, 24, 1, true);
    coneGeom.translate(0, -2.1, 0);
    coneGeom.rotateX(-Math.PI / 2);
    this.ownerVisionCone = new THREE.Mesh(
      coneGeom,
      new THREE.MeshBasicMaterial({
        color: 0xff4d4d,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ownerVisionCone.position.set(0, 0.02, 0.35);
    this.ownerHead.add(this.ownerVisionCone);

    this.ownerGroup.add(this.ownerHead);

    this.ownerAlertRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.05, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0 })
    );
    this.ownerAlertRing.position.set(0, 2.55, 0);
    this.ownerGroup.add(this.ownerAlertRing);

    this.scene.add(this.ownerGroup);
  }

  private buildRareAura(): void {
    this.rareAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.rareAuraRing.rotation.x = -Math.PI / 2;
    this.rareAuraRing.position.set(ITEM_START_X, TABLE_Y + 0.015, ITEM_Z);
    this.scene.add(this.rareAuraRing);
  }

  private syncItems(currentId: string, nextId: string): void {
    if (this.currentItemId !== currentId || !this.currentItemMesh) {
      if (this.currentItemMesh) this.scene.remove(this.currentItemMesh);
      this.currentItemId = currentId;
      this.currentItemMesh = createCatItemMesh(currentId);
      this.currentItemMesh.position.set(ITEM_START_X, TABLE_Y + 0.5, ITEM_Z);
      this.currentItemScaleAnim = 0.01;
      this.scene.add(this.currentItemMesh);
    }

    if (this.nextItemId !== nextId || !this.nextItemMesh) {
      if (this.nextItemMesh) this.scene.remove(this.nextItemMesh);
      this.nextItemId = nextId;
      this.nextItemMesh = createCatItemMesh(nextId);
      this.nextItemMesh.scale.setScalar(0.56);
      this.nextItemMesh.position.set(-0.55, TABLE_Y, -0.58);
      this.scene.add(this.nextItemMesh);
    }
  }

  launchCompletedItem(itemId: string): void {
    const spec = CAT_ITEM_MAP.get(itemId);
    if (!spec) return;

    let meshToFall: THREE.Group;
    if (this.currentItemMesh && this.currentItemId === itemId) {
      meshToFall = this.currentItemMesh;
      this.currentItemMesh = null;
      this.currentItemId = '';
    } else {
      meshToFall = createCatItemMesh(itemId);
      meshToFall.position.set(ITEM_EDGE_X, TABLE_Y, ITEM_Z);
      this.scene.add(meshToFall);
    }

    meshToFall.scale.setScalar(1);
    this.fallingItems.push({
      mesh: meshToFall,
      vel: new THREE.Vector3(2.25, 0.85, 0.2),
      rotVel: new THREE.Vector3(1.8, 1.5, -6.4),
      age: 0,
      shattered: false,
      spec,
    });
  }

  private spawnShatterBurst(origin: THREE.Vector3, spec: SkinItemVisual): void {
    const count = spec.tier === 'jackpot' ? 28 : spec.tier === 'rare' ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const color = spec.shardColors[i % spec.shardColors.length];
      const shard = new THREE.Mesh(
        this.shardGeom,
        new THREE.MeshStandardMaterial({
          color,
          roughness: spec.soundKind === 'gold' ? 0.15 : 0.35,
          metalness: spec.soundKind === 'gold' ? 0.85 : 0.1,
        })
      );
      shard.position.copy(origin);
      shard.scale.set(
        0.5 + Math.random() * 1.1,
        0.35 + Math.random() * 0.9,
        0.5 + Math.random() * 1.1
      );
      this.scene.add(shard);

      this.shards.push({
        mesh: shard,
        vel: new THREE.Vector3(
          (Math.random() - 0.35) * 4.2,
          2.6 + Math.random() * 3.8,
          (Math.random() - 0.5) * 2.8
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
      });
    }

    this.shakeIntensity = Math.min(
      0.24,
      spec.tier === 'jackpot' ? 0.22 : spec.tier === 'rare' ? 0.14 : 0.08
    );
  }

  triggerCaughtShake(): void {
    this.shakeIntensity = 0.26;
    this.caughtElapsed = 0;
  }

  clearFallingFX(): void {
    this.caughtElapsed = 0;
    for (const item of this.fallingItems) this.scene.remove(item.mesh);
    this.fallingItems = [];
    for (const s of this.shards) this.scene.remove(s.mesh);
    this.shards = [];
  }

  render(dtSec: number, snapshot: EngineSnapshot): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;
    if (snapshot.status === 'ended' && snapshot.endReason === 'caught') {
      this.caughtElapsed += dt;
    } else {
      this.caughtElapsed = 0;
    }

    this.syncItems(snapshot.currentItem.id, snapshot.nextItem.id);
    this.animateCat(dt, snapshot);
    this.animateCurrentItem(dt, snapshot);
    this.animateOwner(dt, snapshot);
    this.animateFallingAndShards(dt);
    this.animateCameraAndLighting(dt, snapshot);

    this.renderer.render(this.scene, this.camera);
  }

  private animateCat(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isPushing = snap.status === 'playing' && snap.acting;
    const isInnocentDuringStare =
      snap.status === 'playing' && !snap.acting && snap.watcherState === 'look';

    this.catEyesInnocent.visible = !isPushing && !isCaught;
    this.catEyesMischief.visible = isPushing && !isCaught;
    this.catEyesShocked.visible = isCaught;

    const lerpRate = Math.min(1, dt * 18);

    // Caught comedy beat: after 0.35s eye-contact freeze, owner scoops the cat up midair!
    const liftProgress = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.35) / 0.45)) : 0;
    const targetCatX = isCaught
      ? THREE.MathUtils.lerp(-1.1, 0.25, liftProgress)
      : isPushing
        ? -1.32 + snap.itemProgress * 0.62
        : -1.35;
    const targetCatY = isCaught ? TABLE_Y + liftProgress * 0.92 : TABLE_Y;
    const targetCatZ = isCaught ? THREE.MathUtils.lerp(0.25, -0.55, liftProgress) : 0.25;

    this.catGroup.position.x += (targetCatX - this.catGroup.position.x) * Math.min(1, dt * 12);
    this.catGroup.position.y += (targetCatY - this.catGroup.position.y) * Math.min(1, dt * 12);
    this.catGroup.position.z += (targetCatZ - this.catGroup.position.z) * Math.min(1, dt * 12);
    this.catGroup.rotation.z = isCaught ? Math.sin(this.time * 7) * 0.08 * liftProgress : 0;

    // Connected shoulder-to-item paw reach
    const itemWorldX = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * snap.itemProgress;
    const shoulderWorldX = this.catGroup.position.x + this.catPaw.position.x;
    const desiredReach = isCaught
      ? 0.48
      : isPushing
        ? Math.max(0.52, itemWorldX - 0.24 - shoulderWorldX + Math.sin(this.time * 24) * 0.06)
        : 0.32;

    const currentReach = Math.max(0.25, this.catArmMesh.scale.y);
    const nextReach = currentReach + (desiredReach - currentReach) * lerpRate;
    this.catArmMesh.scale.set(1, nextReach, 1);
    this.catArmMesh.position.x = nextReach * 0.5;
    this.catPawMitt.position.x = nextReach;

    const targetPawY = isCaught
      ? 0.32 - liftProgress * 0.12
      : isPushing
        ? 0.36 + Math.abs(Math.sin(this.time * 24)) * 0.035
        : 0.26;
    const targetPawRotZ = isCaught
      ? THREE.MathUtils.lerp(0.7, -0.85, liftProgress)
      : isPushing
        ? -0.02
        : -0.62;

    this.catPaw.position.y += (targetPawY - this.catPaw.position.y) * lerpRate;
    this.catPaw.rotation.z += (targetPawRotZ - this.catPaw.rotation.z) * lerpRate;

    const targetHeadX = isPushing ? 0.22 + snap.itemProgress * 0.1 : 0.06;
    const targetHeadRotY = isCaught ? 0.52 : isPushing ? -0.18 : 0.32;
    const targetHeadRotZ = isInnocentDuringStare
      ? Math.sin(this.time * 6) * 0.12
      : isPushing
        ? -0.1
        : 0;

    this.catHead.position.x += (targetHeadX - this.catHead.position.x) * lerpRate;
    this.catHead.rotation.y += (targetHeadRotY - this.catHead.rotation.y) * lerpRate;
    this.catHead.rotation.z += (targetHeadRotZ - this.catHead.rotation.z) * lerpRate;

    const tailSpeed = isCaught ? 14 : isPushing ? 11 : 3.2;
    this.catTail.rotation.z = Math.sin(this.time * tailSpeed) * (isPushing ? 0.38 : 0.18);

    const haloMat = this.innocentHalo.material as THREE.MeshBasicMaterial;
    const targetHaloOpacity = isInnocentDuringStare || (isCaught && liftProgress > 0.5) ? 0.85 : 0;
    haloMat.opacity += (targetHaloOpacity - haloMat.opacity) * Math.min(1, dt * 10);
    this.innocentHalo.position.y = 0.72 + Math.sin(this.time * 5) * 0.04;
  }

  private animateCurrentItem(dt: number, snap: EngineSnapshot): void {
    if (!this.currentItemMesh) return;

    this.currentItemScaleAnim = Math.min(1, this.currentItemScaleAnim + dt * 5.8);
    const easeOutBack =
      this.currentItemScaleAnim < 1
        ? 1 +
          1.7 * Math.pow(this.currentItemScaleAnim - 1, 3) +
          0.7 * Math.pow(this.currentItemScaleAnim - 1, 2)
        : 1;
    this.currentItemMesh.scale.setScalar(Math.max(0.01, easeOutBack));

    const p = snap.itemProgress;
    const x = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * p;
    const dropInY = (1 - this.currentItemScaleAnim) * 0.45;
    this.currentItemMesh.position.set(x, TABLE_Y + dropInY, ITEM_Z);

    const teeterStart = 0.58;
    if (p > teeterStart) {
      const t = (p - teeterStart) / (1 - teeterStart);
      const wobble = Math.sin(this.time * (18 + t * 24)) * (0.06 + t * 0.12);
      this.currentItemMesh.rotation.z = -t * 0.36 + (snap.acting ? wobble : wobble * 0.35);
      this.currentItemMesh.position.y += Math.abs(wobble) * 0.14;
    } else if (snap.acting && snap.status === 'playing') {
      this.currentItemMesh.rotation.z = Math.sin(this.time * 26) * 0.045;
    } else {
      this.currentItemMesh.rotation.z *= Math.max(0, 1 - dt * 12);
    }

    // Gentle hover on next-item preview
    if (this.nextItemMesh) {
      this.nextItemMesh.rotation.y = this.time * 0.6;
    }

    const isValuable = snap.currentItem.tier === 'rare' || snap.currentItem.tier === 'jackpot';
    const auraMat = this.rareAuraRing.material as THREE.MeshBasicMaterial;
    if (isValuable) {
      this.rareAuraRing.position.x = x;
      this.rareAuraRing.rotation.z = this.time * 1.6;
      const pulse = 0.92 + Math.sin(this.time * 6) * 0.12;
      this.rareAuraRing.scale.setScalar(
        (snap.currentItem.tier === 'jackpot' ? 1.35 : 1.0) * pulse
      );
      auraMat.color.setHex(snap.currentItem.tier === 'jackpot' ? 0xffc300 : 0x5cc8ff);
      auraMat.opacity = 0.65;
    } else {
      auraMat.opacity = 0;
    }
  }

  private animateOwner(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const liftProgress = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.35) / 0.45)) : 0;

    let targetYaw = Math.PI;
    let armTargetX = 0;
    let coneOpacity = 0;
    let alertOpacity = 0;
    let alertColor = 0xffb703;

    if (isCaught) {
      targetYaw = 0;
      armTargetX = THREE.MathUtils.lerp(-0.9, -0.55, liftProgress); // Arms reach out to hold cat!
      coneOpacity = 0.22;
      alertOpacity = 0.95;
      alertColor = 0xff3b30;
    } else if (snap.watcherState === 'work') {
      targetYaw = Math.PI + Math.sin(this.time * 1.4) * 0.07;
      armTargetX = 0;
    } else if (snap.watcherState === 'tell') {
      const twist = 0.45 + snap.watcherStateProgress * 0.45;
      targetYaw = Math.PI - twist;
      // Distinct gesture per tell variant!
      if (snap.tellVariant === 'stretch') {
        armTargetX = -2.3;
      } else if (snap.tellVariant === 'phone_down') {
        armTargetX = 0.55;
      } else if (snap.tellVariant === 'sneeze') {
        armTargetX = -0.3 + Math.sin(this.time * 28) * 0.25;
      } else {
        armTargetX = -0.25;
      }
      alertOpacity = 0.65 + Math.sin(this.time * 24) * 0.3;
      alertColor = 0xff9f1c;
    } else if (snap.watcherState === 'turning') {
      const halfTurn = snap.turnOutcome === 'fake_turn';
      const maxTurn = halfTurn ? Math.PI * 0.52 : Math.PI;
      targetYaw = Math.PI - maxTurn * snap.watcherStateProgress;
      armTargetX = -0.35;
      alertOpacity = 0.85;
      alertColor = 0xff6b35;
    } else if (snap.watcherState === 'look') {
      targetYaw = Math.sin(this.time * 2.5) * 0.08;
      armTargetX = -0.45;
      coneOpacity = 0.2;
      alertOpacity = 0.9;
      alertColor = 0xff3b30;
    } else if (snap.watcherState === 'return') {
      targetYaw = Math.PI * snap.watcherStateProgress;
      armTargetX = 0;
    }

    const turnSpeed = snap.watcherState === 'turning' || snap.watcherState === 'look' ? 22 : 12;
    this.ownerCurrentYaw += (targetYaw - this.ownerCurrentYaw) * Math.min(1, dt * turnSpeed);
    this.ownerGroup.rotation.y = this.ownerCurrentYaw;

    // Owner steps forward to scoop up cat when caught!
    const targetOwnerZ = isCaught ? THREE.MathUtils.lerp(-2.55, -1.55, liftProgress) : -2.55;
    const targetOwnerX = isCaught ? THREE.MathUtils.lerp(0.45, 0.25, liftProgress) : 0.45;
    this.ownerGroup.position.z += (targetOwnerZ - this.ownerGroup.position.z) * Math.min(1, dt * 10);
    this.ownerGroup.position.x += (targetOwnerX - this.ownerGroup.position.x) * Math.min(1, dt * 10);
    this.ownerGroup.position.y = -0.35 + Math.sin(this.time * 2.6) * 0.03;

    this.ownerRightArm.rotation.x += (armTargetX - this.ownerRightArm.rotation.x) * Math.min(1, dt * 12);
    this.ownerLeftArm.rotation.x += (armTargetX - this.ownerLeftArm.rotation.x) * Math.min(1, dt * 12);
    this.ownerPhone.visible = !isCaught && snap.tellVariant !== 'stretch';

    // Head twitch on tell (especially ear_twitch & sneeze!)
    if (snap.watcherState === 'tell') {
      this.ownerHead.rotation.z =
        Math.sin(this.time * (snap.tellVariant === 'sneeze' ? 38 : 28)) * 0.09;
    } else {
      this.ownerHead.rotation.z *= Math.max(0, 1 - dt * 12);
    }

    const coneMat = this.ownerVisionCone.material as THREE.MeshBasicMaterial;
    coneMat.opacity += (coneOpacity - coneMat.opacity) * Math.min(1, dt * 14);

    const ringMat = this.ownerAlertRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(alertColor);
    ringMat.opacity += (alertOpacity - ringMat.opacity) * Math.min(1, dt * 16);
    this.ownerAlertRing.scale.setScalar(0.9 + Math.sin(this.time * 16) * 0.12);
  }

  private animateFallingAndShards(dt: number): void {
    for (let i = this.fallingItems.length - 1; i >= 0; i--) {
      const item = this.fallingItems[i];
      item.age += dt;
      item.vel.y -= 16.5 * dt;
      item.mesh.position.addScaledVector(item.vel, dt);
      item.mesh.rotation.x += item.rotVel.x * dt;
      item.mesh.rotation.y += item.rotVel.y * dt;
      item.mesh.rotation.z += item.rotVel.z * dt;

      if (!item.shattered && item.mesh.position.y <= -1.9) {
        item.shattered = true;
        this.spawnShatterBurst(
          new THREE.Vector3(ITEM_EDGE_X + 0.55, -1.65, ITEM_Z),
          item.spec
        );
        this.onCrashImpact?.(item.spec);
        this.scene.remove(item.mesh);
        this.fallingItems.splice(i, 1);
      } else if (item.age > 1.5) {
        this.scene.remove(item.mesh);
        this.fallingItems.splice(i, 1);
      }
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life += dt;
      s.vel.y -= 12.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.rotVel.x * dt;
      s.mesh.rotation.y += s.rotVel.y * dt;
      s.mesh.rotation.z += s.rotVel.z * dt;
      const remain = Math.max(0, 1 - s.life / s.maxLife);
      s.mesh.scale.multiplyScalar(0.97 + remain * 0.03);

      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shards.splice(i, 1);
      }
    }
  }

  private animateCameraAndLighting(dt: number, snap: EngineSnapshot): void {
    const targetDanger =
      snap.status === 'ended' && snap.endReason === 'caught'
        ? 3.2
        : snap.watcherState === 'look'
          ? 2.1
          : snap.watcherState === 'tell' || snap.watcherState === 'turning'
            ? 0.9
            : 0;
    this.dangerLight.intensity += (targetDanger - this.dangerLight.intensity) * Math.min(1, dt * 10);
    this.dangerLight.color.setHex(
      snap.watcherState === 'tell' || snap.watcherState === 'turning' ? 0xff9f1c : 0xff3b30
    );

    const zoomOffset =
      snap.status === 'ended' && snap.endReason === 'caught'
        ? -0.65
        : snap.acting && snap.currentItem.tier === 'jackpot'
          ? -0.22
          : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.baseCameraPos.x + shakeX,
      this.baseCameraPos.y + shakeY,
      this.baseCameraPos.z + zoomOffset
    );
    this.camera.lookAt(this.baseCameraTarget);
  }

  private updateResponsiveCamera(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;
    if (aspect < 0.72) {
      const fov = 50;
      this.camera.fov = fov;
      const vFovRad = THREE.MathUtils.degToRad(fov);
      const hTan = Math.tan(vFovRad / 2) * Math.max(aspect, 0.38);
      const dist = Math.min(10.5, Math.max(7.2, 2.28 / hTan + 0.45));
      this.baseCameraPos.set(0.02, 2.75, dist);
      this.baseCameraTarget.set(0.02, 0.65, -0.35);
    } else if (aspect < 1.05) {
      this.camera.fov = 48;
      this.baseCameraPos.set(0.1, 2.55, 6.7);
      this.baseCameraTarget.set(0.1, 0.72, -0.4);
    } else if (aspect < 1.3) {
      this.camera.fov = 44;
      this.baseCameraPos.set(0.18, 2.45, 5.85);
      this.baseCameraTarget.set(0.18, 0.82, -0.4);
    } else {
      this.camera.fov = 40;
      this.baseCameraPos.set(0.22, 2.35, 5.25);
      this.baseCameraTarget.set(0.22, 0.85, -0.35);
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.updateResponsiveCamera(width, height);
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.clearFallingFX();
    this.renderer.dispose();
  }
}
