import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { EngineSnapshot } from '../engine';
import { CAT_ITEM_MAP } from '../skins/cat/tuning';
import { SkinItemVisual } from '../skins/types';
import { RealisticAssetLoader, normalizeModelToHeight } from './assetLoader';
import { RealisticCatController } from './catController';
import { RealisticOwnerController } from './ownerController';
import { RapierDropPhysics } from './physicsDrop';
import { createMonitorScreenTexture, createTaipeiSkylineTexture } from './proceduralMaps';
import { createRealisticItemMesh } from './realisticItems';

export type QualityTier = 'high' | 'medium' | 'low';

export interface SceneMetrics {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pixelRatio: number;
  qualityTier: QualityTier;
  jsHeapMB: number | null;
  ready: boolean;
}

const TABLE_Y = 0.74;
const TABLE_RIGHT_EDGE_X = 0.195;
const ITEM_START_X = 0.095;
const ITEM_EDGE_X = 0.21;
const ITEM_Z = 0.18;

/**
 * Complete photorealistic real-time 3D studio for Paw-ty Crasher (Scenes 01-05):
 * - Unified Taipei golden-hour apartment studio, walnut PBR desk, InstancedMesh Venetian blinds,
 *   Taipei 101 skyline, dual-pane monitor, deep-teal bookshelf with trailing pothos & Maneki-neko
 * - 55-bone CC0 Orange Tabby Cat & 24-bone CC0 Owner sharing identical models across all 5 scenes
 * - Real Rapier 3D rigid-body desk-edge drop physics + coffee splash droplets & floor shatter shards
 * - Scene 03 glowing amber dual-chevron warning arc (`<<`) next to owner's turning ear
 * - Scene 05 cinematic camera zoom & live WebGL screenshot capture for result & 9:16 share cards!
 */
export class RealisticCatStudio {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private loader = new RealisticAssetLoader();
  private physics: RapierDropPhysics;

  private cat: RealisticCatController | null = null;
  private owner: RealisticOwnerController | null = null;
  private chairObj: THREE.Object3D | null = null;
  private eraserTemplate: THREE.Object3D | null = null;

  private currentItemId = '';
  private currentItemMesh: THREE.Group | null = null;
  private currentItemSpawnAnim = 1;
  private nextItemId = '';
  private nextItemMesh: THREE.Group | null = null;
  private rareAuraRing!: THREE.Mesh;

  // Scene 03 iconic amber ear-chevron warning arc (`<<` from 03-turn-warning.png!)
  private warnChevronGroup = new THREE.Group();
  private warnChevronMat!: THREE.MeshBasicMaterial;
  private dangerLight!: THREE.PointLight;

  // Camera & FX state
  private baseCamPos = new THREE.Vector3(0.04, 0.96, 0.79);
  private baseCamTarget = new THREE.Vector3(0.01, 1.01, -1.35);
  private currentCamPos = new THREE.Vector3(0.04, 0.96, 0.79);
  private currentCamTarget = new THREE.Vector3(0.01, 1.01, -1.35);
  private shakeIntensity = 0;
  private caughtElapsedSec = 0;
  private caughtPropDropped = false;
  private time = 0;

  private qualityTier: QualityTier;
  private ready = false;
  private disposed = false;

  // Performance telemetry
  private frameCount = 0;
  private fpsSampleStart = performance.now();
  private currentFps = 0;
  private currentFrameMs = 0;
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private metricsCallback?: (m: SceneMetrics) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    opts?: {
      quality?: QualityTier;
      onCrashImpact?: (spec: SkinItemVisual) => void;
      onMetrics?: (m: SceneMetrics) => void;
    }
  ) {
    this.container = container;
    this.metricsCallback = opts?.onMetrics;
    this.qualityTier = opts?.quality ?? this.detectDefaultQuality();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.applyPixelRatio();
    this.renderer.setSize(width, height);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#192425');
    this.scene.fog = new THREE.FogExp2('#24201c', 0.04);

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.04, 30);
    this.updateCameraTargetsForViewport(width, height);
    this.currentCamPos.copy(this.baseCamPos);
    this.currentCamTarget.copy(this.baseCamTarget);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentCamTarget);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.qualityTier === 'high' ? 0.22 : 0.14,
      0.55,
      0.86
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.physics = new RapierDropPhysics(this.scene, (spec) => {
      this.shakeIntensity = Math.max(
        this.shakeIntensity,
        spec.tier === 'jackpot' ? 0.022 : spec.tier === 'rare' ? 0.014 : 0.008
      );
      opts?.onCrashImpact?.(spec);
    });

    this.setupLights();
    this.buildStudioArchitecture();
    this.buildVisualCues();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private detectDefaultQuality(): QualityTier {
    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const dpr = window.devicePixelRatio || 1;
    if (isMobile && dpr <= 2) return 'medium';
    return 'high';
  }

  private applyPixelRatio(): void {
    const cap = this.qualityTier === 'high' ? 2 : this.qualityTier === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  setQualityTier(tier: QualityTier): void {
    this.qualityTier = tier;
    this.applyPixelRatio();
    this.bloomPass.enabled = tier !== 'low';
    this.bloomPass.strength = tier === 'high' ? 0.22 : 0.14;
    this.handleResize();
  }

  getQualityTier(): QualityTier {
    return this.qualityTier;
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight('#ffd2a2', '#223436', 0.62);
    this.scene.add(hemi);

    const shadowSize = this.qualityTier === 'high' ? 2048 : 1024;
    const sun = new THREE.DirectionalLight('#ff9d47', 3.5);
    sun.position.set(-4.0, 2.15, 0.35);
    sun.target.position.set(0.12, 0.78, -1.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 9.5;
    sun.shadow.camera.left = -2.2;
    sun.shadow.camera.right = 2.2;
    sun.shadow.camera.top = 2.2;
    sun.shadow.camera.bottom = -1.6;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    this.scene.add(sun);
    this.scene.add(sun.target);

    const catRim = new THREE.SpotLight('#ff9f4a', 1.15, 2.8, Math.PI / 5, 0.72, 1.6);
    catRim.position.set(-0.78, 1.16, -0.05);
    catRim.target.position.set(-0.12, 0.84, 0.14);
    this.scene.add(catRim);
    this.scene.add(catRim.target);

    const faceFill = new THREE.PointLight('#ffe0be', 0.24, 1.2, 2.0);
    faceFill.position.set(0.08, 0.96, 0.48);
    this.scene.add(faceFill);

    const lampLight = new THREE.PointLight('#ffbb5c', 1.55, 2.6, 1.8);
    lampLight.position.set(-0.32, 1.18, -1.45);
    this.scene.add(lampLight);

    const monitorGlow = new THREE.PointLight('#7bb5e8', 0.65, 1.8, 2.0);
    monitorGlow.position.set(0.08, 1.12, -1.65);
    this.scene.add(monitorGlow);

    const moonLight = new THREE.PointLight('#ffbf69', 0.85, 1.4, 2.0);
    moonLight.position.set(0.68, 1.46, -1.85);
    this.scene.add(moonLight);

    // Dynamic amber/crimson danger accent light during Scene 03/04/05
    this.dangerLight = new THREE.PointLight('#ff9f1c', 0, 3.2, 1.8);
    this.dangerLight.position.set(0.0, 1.45, -1.05);
    this.scene.add(this.dangerLight);
  }

  private buildStudioArchitecture(): void {
    const base = import.meta.env.BASE_URL;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const walnutDiff = this.loader.loadTexture(`${base}assets/textures/walnut/diff.jpg`, {
      srgb: true,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutNor = this.loader.loadTexture(`${base}assets/textures/walnut/nor_gl.jpg`, {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutRough = this.loader.loadTexture(`${base}assets/textures/walnut/rough.jpg`, {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });

    const walnutMat = new THREE.MeshPhysicalMaterial({
      map: walnutDiff,
      normalMap: walnutNor,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: walnutRough,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.36,
      clearcoatRoughness: 0.3,
      color: new THREE.Color('#8a5834'),
    });

    // 1. Foreground Walnut Desk ending clearly at x = TABLE_RIGHT_EDGE_X (+0.195) for visible edge drop-off!
    const fgDeskGroup = new THREE.Group();
    const deskWidth = 1.08;
    const fgTop = new THREE.Mesh(new THREE.BoxGeometry(deskWidth, 0.048, 0.88), walnutMat);
    fgTop.position.set(TABLE_RIGHT_EDGE_X - deskWidth / 2, TABLE_Y - 0.024, 0.16);
    fgTop.castShadow = true;
    fgTop.receiveShadow = true;
    fgDeskGroup.add(fgTop);

    const legMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.65 });
    const fgLeg = new THREE.Mesh(new THREE.BoxGeometry(0.052, TABLE_Y - 0.04, 0.052), legMat);
    fgLeg.position.set(TABLE_RIGHT_EDGE_X - 0.04, (TABLE_Y - 0.04) / 2, 0.46);
    fgDeskGroup.add(fgLeg);
    this.scene.add(fgDeskGroup);

    // 2. Background Computer Desk
    const bgDesk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.045, 0.72), walnutMat);
    bgDesk.position.set(0.08, TABLE_Y - 0.02, -1.78);
    bgDesk.receiveShadow = true;
    this.scene.add(bgDesk);

    // 3. Studio Room Walls & Wood Floor
    const wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#273a3b'),
      roughness: 0.88,
      metalness: 0.02,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), wallMat);
    backWall.position.set(0.2, 1.55, -2.22);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 6.0),
      new THREE.MeshStandardMaterial({ color: '#3b2b20', roughness: 0.78 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 6.0),
      new THREE.MeshStandardMaterial({ color: '#2b3230', roughness: 0.92 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 2.95;
    this.scene.add(ceiling);

    // 4. Left Window Wall with InstancedMesh 3D Wooden Venetian Blinds & Taipei 101 Sunset!
    const winGroup = new THREE.Group();
    winGroup.position.set(-0.66, 0, -1.18);
    winGroup.rotation.y = Math.PI * 0.46;

    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.14), wallMat);
    sillWall.position.set(0, 0.475, 0);
    sillWall.receiveShadow = true;
    winGroup.add(sillWall);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#3f2818', roughness: 0.58 });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.22), frameMat);
    sill.position.set(0, 0.96, 0.03);
    winGroup.add(sill);

    for (const sx of [-1.08, -0.05, 1.05]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.95, 0.12), frameMat);
      mullion.position.set(sx, 1.92, 0.01);
      mullion.castShadow = true;
      winGroup.add(mullion);
    }

    const slatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8e5c34'),
      roughness: 0.52,
      metalness: 0.04,
    });
    const slatCount = 28;
    const slatGeom = new THREE.BoxGeometry(2.14, 0.011, 0.034);
    const blindInstances = new THREE.InstancedMesh(slatGeom, slatMat, slatCount);
    blindInstances.castShadow = true;
    blindInstances.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      dummy.position.set(0, 1.02 + i * 0.066, 0.042);
      dummy.rotation.set(0.12, 0, 0);
      dummy.updateMatrix();
      blindInstances.setMatrixAt(i, dummy.matrix);
    }
    blindInstances.instanceMatrix.needsUpdate = true;
    winGroup.add(blindInstances);

    const skylineTex = createTaipeiSkylineTexture();
    const skyline = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 2.5),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    skyline.position.set(-0.22, 1.85, -0.35);
    winGroup.add(skyline);
    this.scene.add(winGroup);

    // 5. Framed Taipei 101 Sunset Print on Back Wall
    const photoGroup = new THREE.Group();
    photoGroup.position.set(-0.02, 1.76, -2.18);
    const pFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.48, 0.025),
      new THREE.MeshStandardMaterial({ color: '#422c1d', roughness: 0.55 })
    );
    pFrame.castShadow = true;
    photoGroup.add(pFrame);
    const pMatte = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: '#ede7dc', roughness: 0.9 })
    );
    pMatte.position.z = 0.014;
    photoGroup.add(pMatte);
    const pArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.34),
      new THREE.MeshStandardMaterial({ map: skylineTex, roughness: 0.45 })
    );
    pArt.position.z = 0.016;
    photoGroup.add(pArt);
    this.scene.add(photoGroup);

    // 6. Ultrawide Dual-Pane Computer Monitor
    const monGroup = new THREE.Group();
    monGroup.position.set(0.08, TABLE_Y, -1.84);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#17191d',
      roughness: 0.35,
      metalness: 0.4,
    });
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.016, 0.16), bezelMat);
    standBase.position.y = 0.008;
    monGroup.add(standBase);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.03), bezelMat);
    standNeck.position.set(0, 0.13, -0.04);
    monGroup.add(standNeck);
    const monitorBody = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.028), bezelMat);
    monitorBody.position.set(0, 0.36, 0);
    monGroup.add(monitorBody);

    const screenTex = createMonitorScreenTexture();
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.38),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.72,
        roughness: 0.15,
      })
    );
    screen.position.set(0, 0.36, 0.016);
    monGroup.add(screen);
    this.scene.add(monGroup);

    // 7. Shelf Props from 01-opening.png: Moon Lamp + Miniature Taipei 101 + White Maneki-Neko + Trailing Pothos Vine
    const moonLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 18, 14),
      new THREE.MeshStandardMaterial({
        color: '#ffe4ad',
        emissive: new THREE.Color('#ffaa42'),
        emissiveIntensity: 2.2,
        roughness: 0.65,
      })
    );
    moonLamp.position.set(0.7, 1.46, -1.86);
    this.scene.add(moonLamp);

    // Trailing green pothos vine cascading down top-left of teal bookshelf (stems + InstancedMesh leaves)
    const stemMat = new THREE.MeshStandardMaterial({ color: '#2b5028', roughness: 0.72 });
    const stemCurveA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 2.31, -1.86),
      new THREE.Vector3(0.38, 2.06, -1.83),
      new THREE.Vector3(0.35, 1.78, -1.85),
      new THREE.Vector3(0.41, 1.50, -1.83),
    ]);
    const stemCurveB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.40, 2.31, -1.86),
      new THREE.Vector3(0.46, 2.08, -1.82),
      new THREE.Vector3(0.42, 1.84, -1.84),
    ]);
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurveA, 18, 0.004, 6, false), stemMat));
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurveB, 14, 0.0035, 6, false), stemMat));

    const leafGeom = new THREE.SphereGeometry(0.032, 8, 6);
    leafGeom.scale(1.3, 0.22, 0.85);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#3b6b38', roughness: 0.55 });
    const leafCount = 26;
    const pothosInst = new THREE.InstancedMesh(leafGeom, leafMat, leafCount);
    const ld = new THREE.Object3D();
    for (let i = 0; i < leafCount; i++) {
      const useB = i % 3 === 0;
      const t = (i / leafCount) * (useB ? 0.95 : 0.98);
      const pt = (useB ? stemCurveB : stemCurveA).getPoint(Math.min(1, t));
      ld.position.set(
        pt.x + Math.sin(i * 2.1) * 0.028,
        pt.y,
        pt.z + 0.014 + Math.cos(i * 1.7) * 0.012
      );
      ld.rotation.set(0.45 + (i % 3) * 0.2, i * 0.9, Math.sin(i) * 0.35);
      ld.updateMatrix();
      pothosInst.setMatrixAt(i, ld.matrix);
    }
    pothosInst.instanceMatrix.needsUpdate = true;
    this.scene.add(pothosInst);

    // Small glazed white Maneki-neko figurine on upper shelf
    const nekoMat = new THREE.MeshPhysicalMaterial({
      color: '#f8f5ef',
      roughness: 0.2,
      clearcoat: 0.9,
    });
    const nekoGroup = new THREE.Group();
    nekoGroup.position.set(0.66, 1.82, -1.87);
    const nBody = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), nekoMat);
    nBody.scale.set(1, 1.15, 0.9);
    nBody.position.y = 0.045;
    nekoGroup.add(nBody);
    const nHead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), nekoMat);
    nHead.position.y = 0.098;
    nekoGroup.add(nHead);
    const nCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.005, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#c82333', roughness: 0.4 })
    );
    nCollar.rotation.x = Math.PI / 2;
    nCollar.position.y = 0.072;
    nekoGroup.add(nCollar);
    this.scene.add(nekoGroup);
  }

  private buildVisualCues(): void {
    // Rare/Jackpot golden floor glow ring under valuable objects (laptop / figure / phone)
    this.rareAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.065, 0.09, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffc83d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.rareAuraRing.rotation.x = -Math.PI / 2;
    this.rareAuraRing.position.set(ITEM_START_X, TABLE_Y + 0.004, ITEM_Z);
    this.scene.add(this.rareAuraRing);

    // Scene 03 iconic glowing amber dual-chevron warning arc (`<<` beside owner's turning ear!)
    this.warnChevronMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffba38'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    for (const dx of [0, -0.055]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx + 0.035, 0.052, 0),
        new THREE.Vector3(dx, 0, 0),
        new THREE.Vector3(dx + 0.035, -0.052, 0),
      ]);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, 0.0085, 8, false),
        this.warnChevronMat
      );
      mesh.renderOrder = 20;
      this.warnChevronGroup.add(mesh);
    }
    this.warnChevronGroup.visible = false;
    this.scene.add(this.warnChevronGroup);
  }

  async loadAssets(): Promise<void> {
    await Promise.all([
      this.loader.init(),
      this.physics.init(TABLE_Y, TABLE_RIGHT_EDGE_X),
    ]);

    const base = import.meta.env.BASE_URL;
    const [
      envMap,
      catGltf,
      ownerGltf,
      chairGltf,
      shelfGltf,
      plantGltf,
      eraserGltf,
      lampGltf,
      cameraGltf,
      booksGltf,
    ] = await Promise.all([
      this.loader.loadHDRI(`${base}assets/hdri/pine_attic_1k.hdr`, this.renderer),
      this.loader.loadGLB(`${base}assets/models/cat_orange.glb`),
      this.loader.loadGLB(`${base}assets/models/owner_olive.glb`),
      this.loader.loadGLB(`${base}assets/models/office_chair_dark.glb`),
      this.loader.loadGLB(`${base}assets/models/bookshelf_teal.glb`),
      this.loader.loadGLB(`${base}assets/models/houseplant_opt.glb`),
      this.loader.loadGLB(`${base}assets/models/eraser_pink.glb`),
      this.loader.loadGLB(`${base}assets/models/desk_lamp.glb`),
      this.loader.loadGLB(`${base}assets/models/vintage_camera.glb`),
      this.loader.loadGLB(`${base}assets/models/books_set.glb`),
    ]);

    if (this.disposed) return;

    this.scene.environment = envMap;
    this.scene.environmentIntensity = 0.72;

    this.cat = new RealisticCatController(catGltf);
    this.scene.add(this.cat.root);

    this.owner = new RealisticOwnerController(ownerGltf);
    this.scene.add(this.owner.root);

    this.chairObj = normalizeModelToHeight(chairGltf.scene, 1.08);
    this.chairObj.position.set(0.08, 0.0, -1.24);
    this.chairObj.rotation.y = Math.PI;
    this.scene.add(this.chairObj);

    const disableShadowCast = (obj: THREE.Object3D) => {
      obj.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
    };

    const shelf = normalizeModelToHeight(shelfGltf.scene, 2.3);
    shelf.position.set(0.72, 0.0, -2.0);
    disableShadowCast(shelf);
    this.scene.add(shelf);

    const cameraProp = normalizeModelToHeight(cameraGltf.scene, 0.11);
    cameraProp.position.set(0.62, 1.06, -1.9);
    cameraProp.rotation.y = -0.22;
    disableShadowCast(cameraProp);
    this.scene.add(cameraProp);

    const booksProp = normalizeModelToHeight(booksGltf.scene, 0.24);
    booksProp.position.set(0.56, 1.38, -1.95);
    disableShadowCast(booksProp);
    this.scene.add(booksProp);

    const lamp = normalizeModelToHeight(lampGltf.scene, 0.56);
    lamp.position.set(-0.42, TABLE_Y, -1.55);
    lamp.rotation.y = 0.78;
    disableShadowCast(lamp);
    this.scene.add(lamp);

    const plant = normalizeModelToHeight(plantGltf.scene, 0.62);
    plant.position.set(-0.5, TABLE_Y - 0.04, -1.32);
    disableShadowCast(plant);
    this.scene.add(plant);

    // Save normalized pink eraser template for both decorative desk prop & drop item!
    this.eraserTemplate = normalizeModelToHeight(eraserGltf.scene, 0.018);
    const deskEraser = this.eraserTemplate.clone(true);
    deskEraser.position.set(0.075, TABLE_Y, -0.14);
    deskEraser.rotation.y = 0.28;
    this.scene.add(deskEraser);

    this.ready = true;
  }

  private syncItems(currentId: string, nextId: string): void {
    if (this.currentItemId !== currentId || !this.currentItemMesh) {
      if (this.currentItemMesh) this.scene.remove(this.currentItemMesh);
      this.currentItemId = currentId;
      this.currentItemMesh = createRealisticItemMesh(currentId, this.eraserTemplate);
      this.currentItemMesh.position.set(ITEM_START_X, TABLE_Y + 0.06, ITEM_Z);
      this.currentItemSpawnAnim = 0.01;
      this.scene.add(this.currentItemMesh);
    }

    if (this.nextItemId !== nextId || !this.nextItemMesh) {
      if (this.nextItemMesh) this.scene.remove(this.nextItemMesh);
      this.nextItemId = nextId;
      this.nextItemMesh = createRealisticItemMesh(nextId, this.eraserTemplate);
      this.nextItemMesh.scale.setScalar(0.55);
      this.nextItemMesh.position.set(-0.04, TABLE_Y, -0.14);
      this.scene.add(this.nextItemMesh);
    }
  }

  launchCompletedItem(itemId: string): void {
    const spec = CAT_ITEM_MAP.get(itemId);
    if (!spec) return;

    let meshToDrop: THREE.Group;
    if (this.currentItemMesh && this.currentItemId === itemId) {
      meshToDrop = this.currentItemMesh;
      this.currentItemMesh = null;
      this.currentItemId = '';
    } else {
      meshToDrop = createRealisticItemMesh(itemId, this.eraserTemplate);
      meshToDrop.position.set(ITEM_EDGE_X, TABLE_Y, ITEM_Z);
      this.scene.add(meshToDrop);
    }

    meshToDrop.scale.setScalar(1);
    this.physics.launchItem(meshToDrop, spec);
  }

  triggerCaughtFX(): void {
    this.shakeIntensity = 0.024;
    this.caughtElapsedSec = 0;
    this.caughtPropDropped = false;
  }

  getCaughtElapsedSec(): number {
    return this.caughtElapsedSec;
  }

  resetRoundFX(): void {
    this.caughtElapsedSec = 0;
    this.caughtPropDropped = false;
    this.physics.clear();
  }

  /** Renders one frame directly to the canvas and captures a crisp JPEG screenshot for the Result/Share Card! */
  captureEndingSnapshot(): string | null {
    try {
      this.renderer.info.reset();
      if (this.qualityTier === 'low') {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
      return this.renderer.domElement.toDataURL('image/jpeg', 0.84);
    } catch {
      return null;
    }
  }

  render(dtSec: number, snap: EngineSnapshot): void {
    if (!this.ready || this.disposed) return;

    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    if (isCaught) {
      this.caughtElapsedSec += dt;
      // Scene 05 comedic detail: drop a stray pink eraser off the edge in the background as cat is held!
      if (!this.caughtPropDropped && this.caughtElapsedSec >= 0.55) {
        this.caughtPropDropped = true;
        const eraserSpec = CAT_ITEM_MAP.get('eraser');
        if (eraserSpec) {
          const stray = createRealisticItemMesh('eraser', this.eraserTemplate);
          stray.position.set(TABLE_RIGHT_EDGE_X + 0.005, TABLE_Y, 0.24);
          this.scene.add(stray);
          this.physics.launchItem(stray, eraserSpec);
        }
      }
    } else {
      this.caughtElapsedSec = 0;
    }

    this.syncItems(snap.currentItem.id, snap.nextItem.id);
    this.cat?.update(dt, snap, this.caughtElapsedSec);
    this.owner?.update(dt, snap, this.caughtElapsedSec);
    this.physics.step(dt);

    // Subtle swivel of the office chair following owner in Scene 04!
    if (this.chairObj) {
      const chairTargetYaw =
        snap.watcherState === 'look' && !isCaught ? Math.PI * 0.45 : Math.PI;
      this.chairObj.rotation.y +=
        (chairTargetYaw - this.chairObj.rotation.y) * Math.min(1, dt * 8);
    }

    this.animateCurrentTableItem(dt, snap);
    this.animateWarningChevronsAndCamera(dt, snap, isCaught);

    this.renderer.info.reset();
    if (this.qualityTier === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;

    this.updateMetrics(dt * 1000);
  }

  private animateCurrentTableItem(dt: number, snap: EngineSnapshot): void {
    if (!this.currentItemMesh) return;

    this.currentItemSpawnAnim = Math.min(1, this.currentItemSpawnAnim + dt * 5.2);
    const s =
      this.currentItemSpawnAnim < 1
        ? 1 +
          1.4 * Math.pow(this.currentItemSpawnAnim - 1, 3) +
          0.4 * Math.pow(this.currentItemSpawnAnim - 1, 2)
        : 1;
    this.currentItemMesh.scale.setScalar(Math.max(0.01, s));

    const p = snap.itemProgress;
    const x = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * p;
    const dropY = (1 - this.currentItemSpawnAnim) * 0.05;
    this.currentItemMesh.position.set(x, TABLE_Y + dropY, ITEM_Z);

    // Realistic edge teetering wobble above 58% push progress (even while cat licks paw in Scene 04!)
    const teeterStart = 0.56;
    if (p > teeterStart) {
      const t = (p - teeterStart) / (1 - teeterStart);
      const wobble = Math.sin(this.time * (14 + t * 18)) * (0.04 + t * 0.1);
      this.currentItemMesh.rotation.z = -t * 0.28 + (snap.acting ? wobble : wobble * 0.45);
      this.currentItemMesh.position.y += Math.abs(wobble) * 0.015;
    } else if (snap.acting && snap.status === 'playing') {
      this.currentItemMesh.rotation.z = Math.sin(this.time * 22) * 0.025;
    } else {
      this.currentItemMesh.rotation.z *= Math.max(0, 1 - dt * 10);
    }

    if (this.nextItemMesh) {
      this.nextItemMesh.rotation.y = this.time * 0.5;
    }

    const isValuable = snap.currentItem.tier === 'jackpot' || snap.currentItem.tier === 'rare';
    const auraMat = this.rareAuraRing.material as THREE.MeshBasicMaterial;
    if (isValuable) {
      this.rareAuraRing.position.x = x;
      this.rareAuraRing.rotation.z = this.time * 1.4;
      const pulse = 0.92 + Math.sin(this.time * 6) * 0.12;
      this.rareAuraRing.scale.setScalar((snap.currentItem.tier === 'jackpot' ? 1.35 : 1.0) * pulse);
      auraMat.color.setHex(snap.currentItem.tier === 'jackpot' ? 0xffc83d : 0x60a5fa);
      auraMat.opacity = 0.65;
    } else {
      auraMat.opacity = 0;
    }
  }

  private animateWarningChevronsAndCamera(
    dt: number,
    snap: EngineSnapshot,
    isCaught: boolean
  ): void {
    // Scene 03 amber dual-chevron warning arc (`<<`) next to owner's turning ear!
    const showWarn =
      snap.status === 'playing' &&
      (snap.watcherState === 'tell' || snap.watcherState === 'turning');
    this.warnChevronGroup.visible = showWarn;
    if (showWarn && this.owner) {
      const earPos = this.owner.getWarningEarWorldPos(new THREE.Vector3());
      this.warnChevronGroup.position.copy(earPos);
      this.warnChevronGroup.lookAt(this.camera.position);
      const pulse = 0.65 + Math.sin(this.time * 22) * 0.35;
      this.warnChevronMat.opacity = pulse;
      this.warnChevronGroup.scale.setScalar(0.95 + pulse * 0.14);
    } else {
      this.warnChevronMat.opacity = 0;
    }

    // Dynamic danger rim lighting
    const targetDanger = isCaught
      ? 2.2
      : snap.watcherState === 'look'
        ? 1.25
        : showWarn
          ? 0.95
          : 0;
    this.dangerLight.intensity += (targetDanger - this.dangerLight.intensity) * Math.min(1, dt * 10);
    this.dangerLight.color.setHex(showWarn ? 0xffa62b : 0xff453a);

    // Keep camera rock-steady during gameplay; use dramatic framing ONLY on Scene 05 ending!
    const liftT = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsedSec - 0.38) / 0.55)) : 0;
    const desiredPos = this.baseCamPos.clone();
    const desiredTarget = this.baseCamTarget.clone();

    if (liftT > 0) {
      desiredPos.lerp(new THREE.Vector3(0.02, 1.11, 0.62), liftT);
      desiredTarget.lerp(new THREE.Vector3(0.02, 1.07, -0.45), liftT);
    }

    this.currentCamPos.lerp(desiredPos, Math.min(1, dt * 8));
    this.currentCamTarget.lerp(desiredTarget, Math.min(1, dt * 8));

    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.0005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(
      this.currentCamPos.x + sx,
      this.currentCamPos.y + sy,
      this.currentCamPos.z
    );
    this.camera.lookAt(this.currentCamTarget);
  }

  private updateMetrics(dtMs: number): void {
    const now = performance.now();
    this.frameCount += 1;
    this.currentFrameMs = this.currentFrameMs * 0.85 + dtMs * 0.15;

    const elapsed = now - this.fpsSampleStart;
    if (elapsed >= 500) {
      this.currentFps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameCount = 0;
      this.fpsSampleStart = now;

      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const metrics: SceneMetrics = {
        fps: this.currentFps,
        frameTimeMs: Number(this.currentFrameMs.toFixed(1)),
        drawCalls: this.lastDrawCalls,
        triangles: this.lastTriangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
        qualityTier: this.qualityTier,
        jsHeapMB: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
        ready: this.ready,
      };
      (window as unknown as { __SCENE_METRICS__?: SceneMetrics }).__SCENE_METRICS__ = metrics;
      this.metricsCallback?.(metrics);
    }
  }

  private updateCameraTargetsForViewport(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;
    if (aspect < 0.78) {
      this.camera.fov = 54;
      this.baseCamPos.set(0.04, 0.96, 0.79);
      this.baseCamTarget.set(0.01, 1.01, -1.35);
    } else {
      this.camera.fov = 42;
      this.baseCamPos.set(0.04, 0.98, 0.88);
      this.baseCamTarget.set(0.01, 1.0, -1.35);
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.updateCameraTargetsForViewport(width, height);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.physics.dispose();
    this.loader.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
