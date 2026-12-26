import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EngineSnapshot } from '../../engine';
import {
  GameSceneAdapter,
  PettingStyle,
  QualityTier,
  SceneMetrics,
  SkinItemVisual,
} from '../types';
import { RealisticAssetLoader, normalizeModelToHeight } from './assetLoader';
import { CatAnimMode, RealisticCatController } from './catController';
import { FloorShatterSystem } from './floorShatterSystem';
import {
  QUALITY_PROFILES,
  detectRecommendedQualityTier,
  stepDownQualityTier,
} from './gpuProfile';
import { PreloadedItemModels, createCatItemMesh } from './itemModels';
import { RealisticOwnerController } from './ownerController';
import {
  createDeskMatTexture,
  createGirlsWallArtTexture,
  createMonitorScreenTexture,
  createMoonLampTexture,
  createPlasterWallBumpTexture,
  createPolaroidTexture,
  createSoftBokehTexture,
  createTaipeiSkylineTexture,
  createWispyFurTuftTexture,
  createWoodFloorTexture,
  recolorTextureForGirls,
} from './proceduralMaps';
import {
  RoomStyle,
  TimeOfDay,
  getLightingPreset,
  getRoomPalette,
  loadSavedRoomTheme,
} from './roomThemes';
import { CAT_ITEM_MAP } from './tuning';
import { UE5PostPipeline, createUE5PostPipeline } from './ue5PostProcess';

interface Particle3D {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  sharedMaterial?: boolean;
}

const PETTING_STYLES: readonly PettingStyle[] = ['mochi_cheeks', 'back_ruffle', 'belly_huff'];

/** Approximate left-side half-width (meters) & heaviness (0..1) of each desktop item for exact paw contact & push physics */
const ITEM_CONTACT_META: Record<string, { halfW: number; heaviness: number }> = {
  eraser: { halfW: 0.024, heaviness: 0.1 },
  pen: { halfW: 0.024, heaviness: 0.12 },
  mug: { halfW: 0.048, heaviness: 0.35 },
  succulent: { halfW: 0.055, heaviness: 0.45 },
  remote: { halfW: 0.036, heaviness: 0.25 },
  gamepad: { halfW: 0.064, heaviness: 0.42 },
  vase: { halfW: 0.056, heaviness: 0.65 },
  glasses: { halfW: 0.046, heaviness: 0.22 },
  phone: { halfW: 0.042, heaviness: 0.55 },
  laptop: { halfW: 0.082, heaviness: 0.95 },
  figure: { halfW: 0.054, heaviness: 0.72 },
};

const TABLE_Y = 0.74;
const DESK_RIGHT_EDGE = 0.215;
const ITEM_START_X = 0.088;
const ITEM_EDGE_X = 0.206;
const ITEM_Z = 0.195;

export class CatGameScene implements GameSceneAdapter {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private post: UE5PostPipeline | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private loader = new RealisticAssetLoader();

  private baseCameraPos = new THREE.Vector3(0.035, 0.965, 0.82);
  private baseCameraTarget = new THREE.Vector3(0.015, 0.985, -1.35);

  // Loaded 3D actors & preloaded photogrammetry item templates
  private cat: RealisticCatController | null = null;
  private maleOwner: RealisticOwnerController | null = null;
  private femaleOwner: RealisticOwnerController | null = null;
  private femaleOwnerLoading = false;
  private preloadedItems: PreloadedItemModels = {};
  private catBasePos = new THREE.Vector3(-0.12, TABLE_Y + 0.002, 0.195);
  private ownerBasePos = new THREE.Vector3(0.08, -0.2, -1.34);

  private get activeOwner(): RealisticOwnerController | null {
    return this.currentRoom === 'girls' && this.femaleOwner ? this.femaleOwner : this.maleOwner;
  }

  // Dynamic lights & volumetric atmosphere
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private catRimLight!: THREE.SpotLight;
  private faceFillLight!: THREE.PointLight;
  private lampLight!: THREE.PointLight;
  private monitorGlowLight!: THREE.PointLight;
  private moonLight!: THREE.PointLight;
  private fairyLight!: THREE.PointLight;
  private floorCrashLight!: THREE.PointLight;
  private dangerLight!: THREE.PointLight;
  private dustMotes!: THREE.Points;
  private dustMat!: THREE.PointsMaterial;
  private godRayMeshes: THREE.Mesh[] = [];
  private godRayUniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
  }[] = [];
  private pipCullStaticGroups: THREE.Object3D[] = [];
  private blindInstances: THREE.InstancedMesh | null = null;
  private fgDeskTopMesh: THREE.Mesh | null = null;
  private mullionsMesh: THREE.Mesh | null = null;
  private walnutTextures: THREE.Texture[] = [];
  private woodFloorTex: THREE.CanvasTexture | null = null;
  private itemContactShadow!: THREE.Mesh;

  // Room theme state, cached textures, and themeable materials/props
  private currentRoom: RoomStyle = 'studio';
  private currentTime: TimeOfDay = 'sunset';
  private baseFairyLightIntensity = 0;
  private baseFairyEmissive = 0;
  private skylineTextures: Partial<Record<TimeOfDay, THREE.CanvasTexture>> = {};
  private monitorTextures: Partial<Record<RoomStyle, THREE.CanvasTexture>> = {};
  private girlsArtTexture: THREE.CanvasTexture | null = null;
  private walnutMat!: THREE.MeshPhysicalMaterial;
  private deskLegMat!: THREE.MeshStandardMaterial;
  private wallMat!: THREE.MeshStandardMaterial;
  private floorMat!: THREE.MeshStandardMaterial;
  private ceilingMat!: THREE.MeshStandardMaterial;
  private winFrameMat!: THREE.MeshStandardMaterial;
  private slatMat!: THREE.MeshStandardMaterial;
  private photoFrameMat!: THREE.MeshStandardMaterial;
  private photoArtMat!: THREE.MeshPhysicalMaterial;
  private screenMat!: THREE.MeshStandardMaterial;
  private moonLampMat!: THREE.MeshStandardMaterial;
  private skylineMat!: THREE.MeshBasicMaterial;
  private fairyBulbMat!: THREE.MeshStandardMaterial;
  private girlsRoomProps = new THREE.Group();
  private girlsWindowCurtains = new THREE.Group();
  private studioShelfProps = new THREE.Group();
  private chairGroup: THREE.Group | null = null;
  private shelfGroup: THREE.Group | null = null;
  private lampGroup: THREE.Group | null = null;
  private optionalDecorProps: THREE.Object3D[] = [];
  private glbOriginalMats = new Map<
    THREE.MeshStandardMaterial,
    {
      color: THREE.Color;
      map: THREE.Texture | null;
      girlsMap: THREE.Texture | null;
      roughness: number;
      metalness: number;
    }
  >();

  // Items & FX
  private currentItemId = '';
  private currentItemMesh: THREE.Group | null = null;
  private currentItemDropAnim = 1;
  private nextItemId = '';
  private nextItemMesh: THREE.Group | null = null;
  private rareAuraRing!: THREE.Mesh;
  // Scene 03 iconic glowing amber dual-chevron warning arc (`<<` beside owner's turning ear!)
  private warnChevronGroup = new THREE.Group();
  private warnChevronMat!: THREE.MeshBasicMaterial;
  private warnEarTmp = new THREE.Vector3();
  // CP2: Lazy-loaded Rapier 3D floor shattering + live bottom-right Floor Crash-Cam PiP!
  private shatterSystem!: FloorShatterSystem;
  private pipCamera = new THREE.PerspectiveCamera(44, 4 / 3, 0.03, 12);
  private pipFocusCurrent = new THREE.Vector3(0.46, 0.08, 0.22);
  private pipFocusTmp = new THREE.Vector3();
  private pipActiveUntil = -1;
  private pipShake = 0;
  private pipImpactFlashUntil = -1;
  private pipLastImpactTier: 'normal' | 'electric' | 'gold' = 'normal';
  private particles: Particle3D[] = [];
  private dropletGeom = new THREE.SphereGeometry(0.0058, 8, 6);
  private espressoMat = new THREE.MeshStandardMaterial({
    color: 0x3b1a07,
    roughness: 0.12,
    metalness: 0.04,
  });
  private amberBacklitMat = new THREE.MeshStandardMaterial({
    color: 0xb85d19,
    emissive: 0x5c2604,
    emissiveIntensity: 0.35,
    roughness: 0.14,
  });
  private furTuftGeom = new THREE.PlaneGeometry(0.028, 0.014);
  private furTuftMats: THREE.MeshBasicMaterial[] = [
    new THREE.MeshBasicMaterial({
      map: createWispyFurTuftTexture('#f6ad62'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshBasicMaterial({
      map: createWispyFurTuftTexture('#fff1dc'),
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshBasicMaterial({
      map: createWispyFurTuftTexture('#e68438'),
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  ];
  private heart3DGeom: THREE.ExtrudeGeometry;
  private heart3DMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5292,
    emissive: 0xff2674,
    emissiveIntensity: 0.38,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  private angerArcGeom = new THREE.TorusGeometry(0.011, 0.0032, 8, 12, Math.PI * 0.55);
  private anger3DMat = new THREE.MeshPhysicalMaterial({
    color: 0xff2e44,
    emissive: 0xd90429,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    clearcoat: 0.8,
  });
  private reaction3DTimer = 0;

  // State & timers
  private time = 0;
  private qualityTier: QualityTier = 'medium';
  private qualityLocked = false;
  private dynamicResScale = 1.0;
  private usePostComposer = false;
  private shadowFrameCounter = 0;
  private fpsFrames = 0;
  private fpsLastTs = performance.now();
  private bootTs = performance.now();
  private currentFrameMs = 16.6;
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private lowFpsStrikes = 0;
  private onQualityChangeCb?: (tier: QualityTier, auto: boolean) => void;
  private heavyItemsLoaded = false;
  private heavyItemsLoading = false;
  private camDesiredPosTmp = new THREE.Vector3();
  private camDesiredTgtTmp = new THREE.Vector3();
  private catOriginTmp = new THREE.Vector3();
  private shakeIntensity = 0;
  private caughtElapsed = 0;
  private caughtEraserDropped = false;
  private pettingStyle: PettingStyle = 'mochi_cheeks';
  private lastPettingStyleIndex = -1;
  private petPhase = 0;
  private petIntensity = 1.0;
  private struggleCount = 0;
  private struggleBoost = 0;
  private furSpawnTimer = 0;
  private pushStrokePhase = 0;
  private currentStrokeContact = 0;
  private peekOverEdgeTimer = 0;
  private itemRockImpulse = 0;
  private camPosCurrent = new THREE.Vector3(0.035, 0.965, 0.82);
  private camTargetCurrent = new THREE.Vector3(0.015, 0.985, -1.35);
  private camInitialized = false;
  private warnBlend = 0;
  private dangerBlend = 0;
  private disposed = false;
  private assetsReady = false;
  private onCrashImpact?: (spec: SkinItemVisual) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onCrashImpact?: (spec: SkinItemVisual) => void
  ) {
    this.container = container;
    this.onCrashImpact = onCrashImpact;

    // Build genuine 3D extruded heart geometry for Three.js petting VFX (zero 2D stickers!)
    const hShape = new THREE.Shape();
    hShape.moveTo(0, -0.014);
    hShape.bezierCurveTo(0.018, -0.002, 0.022, 0.016, 0.01, 0.02);
    hShape.bezierCurveTo(0.004, 0.022, 0, 0.016, 0, 0.012);
    hShape.bezierCurveTo(0, 0.016, -0.004, 0.022, -0.01, 0.02);
    hShape.bezierCurveTo(-0.022, 0.016, -0.018, -0.002, 0, -0.014);
    this.heart3DGeom = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.0025,
      bevelThickness: 0.0025,
    });
    this.heart3DGeom.center();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const explicitQuality = this.readExplicitQualityPreference();
    const isMobileUa =
      typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const preferAntialias = explicitQuality !== 'low' && !isMobileUa;

    this.renderer = new THREE.WebGLRenderer({
      antialias: preferAntialias,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    if (explicitQuality) {
      this.qualityTier = explicitQuality;
      this.qualityLocked = true;
    } else {
      this.qualityTier = this.detectInitialQualityTier(isMobileUa);
      this.qualityLocked = false;
    }
    this.applyQualityPixelRatio();
    this.renderer.setSize(width, height);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#131e20');
    this.scene.fog = new THREE.FogExp2('#1c1a18', 0.048);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.04, 28);
    this.updateCameraForViewport(width, height);

    this.setupLights();
    this.buildStudioArchitecture();
    this.buildVolumetricAtmosphere();
    this.buildRareAura();
    this.buildItemContactShadow();
    this.buildWarningChevrons();

    this.shatterSystem = new FloorShatterSystem(this.scene, ({ spec }) => {
      this.shakeIntensity = Math.max(
        this.shakeIntensity,
        spec.tier === 'jackpot' ? 0.028 : spec.tier === 'rare' ? 0.018 : 0.011
      );
      this.pipShake = spec.tier === 'jackpot' ? 0.028 : spec.tier === 'rare' ? 0.022 : 0.016;
      this.pipImpactFlashUntil = this.time + 0.42;
      this.pipLastImpactTier =
        spec.soundKind === 'gold'
          ? 'gold'
          : spec.soundKind === 'electronics' || spec.soundKind === 'glass'
            ? 'electric'
            : 'normal';
      this.pipActiveUntil = Math.max(this.pipActiveUntil, this.time + 1.05);
      this.onCrashImpact?.(spec);
    });
    if (QUALITY_PROFILES[this.qualityTier].enableRapier) {
      this.shatterSystem.initLazy(TABLE_Y, DESK_RIGHT_EDGE);
    }
    (window as unknown as { __TEST_DROP__?: (id: string) => void }).__TEST_DROP__ = (id: string) => {
      this.launchCompletedItem(id);
    };

    const savedTheme = loadSavedRoomTheme();
    this.setRoomTheme(savedTheme.room, savedTheme.time);
    this.applyQualitySettings(false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Async load all Meshopt GLB / HDRI assets in priority stages without blocking UI boot
    void this.loadRealisticAssets();
  }

  private setupLights(): void {
    // Moody studio ambient bounce: warm amber sky vs deep dark teal floor bounce
    this.hemiLight = new THREE.HemisphereLight('#ffc68a', '#162426', 0.42);
    this.scene.add(this.hemiLight);

    // Primary Taipei golden-hour sunset streaming diagonally through left wooden Venetian blinds!
    this.sunLight = new THREE.DirectionalLight('#ff9538', 3.4);
    this.sunLight.position.set(-4.1, 2.2, 0.45);
    this.sunLight.target.position.set(0.12, 0.78, -1.15);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.radius = 2.0;
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 9.0;
    this.sunLight.shadow.camera.left = -1.9;
    this.sunLight.shadow.camera.right = 1.9;
    this.sunLight.shadow.camera.top = 2.0;
    this.sunLight.shadow.camera.bottom = -1.2;
    this.sunLight.shadow.bias = -0.00025;
    this.sunLight.shadow.normalBias = 0.01;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle warm sunset rim light kissing the cat's ears & fur silhouette
    this.catRimLight = new THREE.SpotLight('#ff9f4a', 0.42, 2.4, Math.PI / 5, 0.85, 1.8);
    this.catRimLight.position.set(-0.72, 1.12, -0.02);
    this.catRimLight.target.position.set(-0.14, 0.84, 0.14);
    this.scene.add(this.catRimLight);
    this.scene.add(this.catRimLight.target);

    // Soft warm bounce from desktop so cat's amber eyes & pink nose stay vivid (positioned high so no white dot reflects on desk)
    this.faceFillLight = new THREE.PointLight('#ffd8ad', 0.2, 1.0, 2.0);
    this.faceFillLight.position.set(-0.08, 1.18, 0.58);
    this.scene.add(this.faceFillLight);

    // Warm architect desk lamp pool near the left window desk (angled away from monitor glare)
    this.lampLight = new THREE.PointLight('#ffb654', 1.45, 2.2, 1.9);
    this.lampLight.position.set(-0.46, 1.06, -1.52);
    this.scene.add(this.lampLight);

    // Subtle cool cyan monitor bounce on the owner's face & shoulders
    this.monitorGlowLight = new THREE.PointLight('#6eb0e8', 0.75, 1.8, 2.0);
    this.monitorGlowLight.position.set(0.08, 1.12, -1.65);
    this.scene.add(this.monitorGlowLight);

    // Warm moon-lamp glow inside the right deep-teal bookshelf
    this.moonLight = new THREE.PointLight('#ffb85c', 1.15, 1.5, 2.0);
    this.moonLight.position.set(0.84, 1.5, -1.84);
    this.scene.add(this.moonLight);

    // Warm fairy string-light ambient wash for Girls' Room (0 in Studio Room)
    this.fairyLight = new THREE.PointLight('#ffca88', 0, 2.8, 1.8);
    this.fairyLight.position.set(0.32, 1.72, -1.88);
    this.scene.add(this.fairyLight);

    // Warm fill illuminating the hardwood floor crash zone right beside the desk for crisp Crash-Cam PiP!
    this.floorCrashLight = new THREE.PointLight('#ffd6a6', 1.35, 2.4, 1.8);
    this.floorCrashLight.position.set(0.56, 0.62, 0.52);
    this.scene.add(this.floorCrashLight);

    // Dynamic thriller tension rim light when owner turns/glare/caught
    this.dangerLight = new THREE.PointLight('#ff3b30', 0, 3.2, 1.8);
    this.dangerLight.position.set(0.08, 1.45, -1.05);
    this.scene.add(this.dangerLight);
  }

  private buildStudioArchitecture(): void {
    const aniso = Math.min(
      QUALITY_PROFILES[this.qualityTier].maxAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    const walnutDiff = this.loader.loadTexture('/assets/textures/walnut/diff.jpg', {
      srgb: true,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: aniso,
    });
    const walnutNor = this.loader.loadTexture('/assets/textures/walnut/nor_gl.jpg', {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: aniso,
    });
    const walnutRough = this.loader.loadTexture('/assets/textures/walnut/rough.jpg', {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: aniso,
    });
    this.walnutTextures = [walnutDiff, walnutNor, walnutRough];

    // Rich dark roasted oiled walnut wood (matches docs/concept/01-opening.png!)
    this.walnutMat = new THREE.MeshPhysicalMaterial({
      map: walnutDiff,
      normalMap: walnutNor,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: walnutRough,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.44,
      clearcoatRoughness: 0.26,
      color: new THREE.Color('#6c4223'),
      envMapIntensity: 0.9,
    });

    // 1. Foreground Walnut Desk with crisp beveled right drop-off edge clearly visible!
    const fgDeskGroup = new THREE.Group();
    const deskW = 1.12;
    const fgTop = new THREE.Mesh(
      new RoundedBoxGeometry(deskW, 0.048, 0.9, 4, 0.006),
      this.walnutMat
    );
    fgTop.position.set(DESK_RIGHT_EDGE - deskW / 2, TABLE_Y - 0.024, 0.16);
    fgTop.castShadow = true;
    fgTop.receiveShadow = true;
    this.fgDeskTopMesh = fgTop;
    fgDeskGroup.add(fgTop);

    this.deskLegMat = new THREE.MeshStandardMaterial({ color: '#2b190f', roughness: 0.65 });
    const fgLeg = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, TABLE_Y - 0.04, 0.052),
      this.deskLegMat
    );
    fgLeg.position.set(DESK_RIGHT_EDGE - 0.04, (TABLE_Y - 0.04) / 2, 0.46);
    fgDeskGroup.add(fgLeg);
    this.scene.add(fgDeskGroup);

    // 2. Background Computer Desk for Owner
    const bgDesk = new THREE.Mesh(
      new RoundedBoxGeometry(2.05, 0.044, 0.72, 3, 0.005),
      this.walnutMat
    );
    bgDesk.position.set(0.08, TABLE_Y - 0.02, -1.78);
    bgDesk.receiveShadow = true;
    this.scene.add(bgDesk);

    // 3. Moody Deep-Teal Plaster Walls & Dark Hardwood Floor
    const plasterBump = createPlasterWallBumpTexture();
    this.wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1d3032'),
      bumpMap: plasterBump,
      bumpScale: 0.004,
      roughness: 0.92,
      metalness: 0.02,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), this.wallMat);
    backWall.position.set(0.2, 1.55, -2.22);
    backWall.receiveShadow = true;
    this.scene.add(backWall);
    this.pipCullStaticGroups.push(backWall);

    const woodFloorTex = createWoodFloorTexture();
    woodFloorTex.anisotropy = aniso;
    this.woodFloorTex = woodFloorTex;
    this.floorMat = new THREE.MeshStandardMaterial({
      map: woodFloorTex,
      color: '#a88468',
      roughness: 0.56,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.0), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.ceilingMat = new THREE.MeshStandardMaterial({ color: '#1b2323', roughness: 0.94 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 6.0), this.ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 2.95;
    this.scene.add(ceiling);
    this.pipCullStaticGroups.push(ceiling);

    // 4. Left Window Wall with 30-Slat InstancedMesh Wooden Venetian Blinds & Taipei 101 Skyline!
    const winGroup = new THREE.Group();
    winGroup.position.set(-0.66, 0, -1.18);
    winGroup.rotation.y = Math.PI * 0.46;

    const sillWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.14), this.wallMat);
    sillWall.position.set(0, 0.475, 0);
    sillWall.receiveShadow = true;
    winGroup.add(sillWall);

    this.winFrameMat = new THREE.MeshStandardMaterial({ color: '#332013', roughness: 0.56 });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.22), this.winFrameMat);
    sill.position.set(0, 0.96, 0.03);
    winGroup.add(sill);

    const mullionGeoms: THREE.BufferGeometry[] = [];
    for (const sx of [-1.08, -0.05, 1.05]) {
      const mg = new THREE.BoxGeometry(0.055, 1.95, 0.12);
      mg.translate(sx, 1.92, 0.01);
      mullionGeoms.push(mg);
    }
    const mergedMullions = mergeGeometries(mullionGeoms, false);
    if (mergedMullions) {
      const mullionsMesh = new THREE.Mesh(mergedMullions, this.winFrameMat);
      mullionsMesh.castShadow = true;
      this.mullionsMesh = mullionsMesh;
      winGroup.add(mullionsMesh);
    }
    for (const mg of mullionGeoms) mg.dispose();

    this.slatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7a4d2a'),
      roughness: 0.52,
      metalness: 0.04,
    });
    const slatCount = 30;
    const slatGeom = new THREE.BoxGeometry(2.14, 0.011, 0.036);
    const blindInstances = new THREE.InstancedMesh(slatGeom, this.slatMat, slatCount);
    blindInstances.castShadow = true;
    blindInstances.receiveShadow = true;
    this.blindInstances = blindInstances;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      dummy.position.set(0, 1.02 + i * 0.062, 0.042);
      dummy.rotation.set(0.16, 0, 0);
      dummy.updateMatrix();
      blindInstances.setMatrixAt(i, dummy.matrix);
    }
    blindInstances.instanceMatrix.needsUpdate = true;
    winGroup.add(blindInstances);

    // Photorealistic Taipei 101 Skyline visible right through the blinds (switches Day/Sunset/Night!)
    const skylineTex = this.getSkylineTexture('sunset');
    this.skylineMat = new THREE.MeshBasicMaterial({ map: skylineTex });
    const skyline = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.5), this.skylineMat);
    skyline.position.set(-0.22, 1.85, -0.35);
    winGroup.add(skyline);

    // Sheer Draped Linen Curtains + Brushed Gold Rod (visible only in Girls' Room)
    this.buildGirlsWindowCurtains();
    winGroup.add(this.girlsWindowCurtains);
    this.scene.add(winGroup);
    this.pipCullStaticGroups.push(winGroup);

    // 5. Framed Wall Print on Back Wall above Owner
    const photoGroup = new THREE.Group();
    photoGroup.position.set(-0.02, 1.76, -2.18);
    this.photoFrameMat = new THREE.MeshStandardMaterial({ color: '#382417', roughness: 0.44, metalness: 0.12 });
    const pFrame = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.48, 0.026, 2, 0.003),
      this.photoFrameMat
    );
    photoGroup.add(pFrame);
    const pMatte = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: '#ebe4d6', roughness: 0.9 })
    );
    pMatte.position.z = 0.014;
    photoGroup.add(pMatte);
    this.photoArtMat = new THREE.MeshPhysicalMaterial({
      map: skylineTex,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    });
    const pArt = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), this.photoArtMat);
    pArt.position.z = 0.016;
    photoGroup.add(pArt);
    this.scene.add(photoGroup);
    this.pipCullStaticGroups.push(photoGroup);

    // 6. Ultrawide Dual-Pane Monitor on Back Desk (cleanly clear of right bookshelf!)
    const monGroup = new THREE.Group();
    monGroup.position.set(0.01, TABLE_Y, -1.84);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#14171c',
      roughness: 0.34,
      metalness: 0.45,
    });
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.16), bezelMat);
    standBase.position.y = 0.007;
    monGroup.add(standBase);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.24, 0.028), bezelMat);
    standNeck.position.set(0, 0.13, -0.04);
    monGroup.add(standNeck);

    const monitorBody = new THREE.Mesh(
      new RoundedBoxGeometry(0.84, 0.4, 0.026, 2, 0.004),
      bezelMat
    );
    monitorBody.position.set(0, 0.36, 0);
    monGroup.add(monitorBody);

    const screenTex = this.getMonitorTexture('studio');
    this.screenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.72,
      roughness: 0.48,
      metalness: 0.02,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.36), this.screenMat);
    screen.position.set(0, 0.36, 0.015);
    monGroup.add(screen);
    this.scene.add(monGroup);
    this.pipCullStaticGroups.push(monGroup);

    // 7. Signature Bookshelf Props matching docs/concept/01-opening.png! (aligned cleanly to shifted shelf x=0.88)
    // 7a. Glowing cratered Moon Lamp
    const moonTex = createMoonLampTexture();
    this.moonLampMat = new THREE.MeshStandardMaterial({
      map: moonTex,
      emissiveMap: moonTex,
      emissive: new THREE.Color('#ffaa3b'),
      emissiveIntensity: 2.5,
      roughness: 0.72,
    });
    const moonLamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 20), this.moonLampMat);
    moonLamp.position.set(0.86, 1.495, -1.88);
    this.scene.add(moonLamp);
    this.pipCullStaticGroups.push(moonLamp);

    // 7b. Ceramic White Lucky Cat (招財貓) on upper shelf
    const luckyGroup = new THREE.Group();
    luckyGroup.position.set(0.76, 1.885, -1.9);
    const whitePorcelain = new THREE.MeshPhysicalMaterial({
      color: 0xfaf7f0,
      roughness: 0.14,
      clearcoat: 0.95,
    });
    const lcBody = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), whitePorcelain);
    lcBody.scale.set(0.95, 1.15, 0.9);
    lcBody.position.y = 0.045;
    luckyGroup.add(lcBody);
    const lcHead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), whitePorcelain);
    lcHead.position.y = 0.1;
    luckyGroup.add(lcHead);
    const lcCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.005, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.4 })
    );
    lcCollar.rotation.x = Math.PI / 2;
    lcCollar.position.y = 0.078;
    luckyGroup.add(lcCollar);
    this.scene.add(luckyGroup);
    this.pipCullStaticGroups.push(luckyGroup);

    // 7c. Miniature Taipei 101 collectible on middle shelf (merged into 1 draw call!)
    const mini101Geoms: THREE.BufferGeometry[] = [];
    for (let t = 0; t < 6; t++) {
      const seg = new THREE.CylinderGeometry(0.015, 0.011, 0.022, 4);
      seg.translate(0, 0.02 + t * 0.023, 0);
      mini101Geoms.push(seg);
    }
    const spireGeom = new THREE.CylinderGeometry(0.001, 0.006, 0.055, 6);
    spireGeom.translate(0, 0.175, 0);
    mini101Geoms.push(spireGeom);
    const merged101 = mergeGeometries(mini101Geoms, false);
    if (merged101) {
      const miniMat = new THREE.MeshPhysicalMaterial({
        color: 0x7cb0c4,
        roughness: 0.25,
        metalness: 0.4,
        clearcoat: 0.6,
      });
      const mini101 = new THREE.Mesh(merged101, miniMat);
      mini101.position.set(0.76, 1.448, -1.89);
      this.studioShelfProps.add(mini101);
    }
    for (const g of mini101Geoms) g.dispose();
    this.scene.add(this.studioShelfProps);

    // 7d. Trailing Pothos Ivy Vines (batched into 1 single InstancedMesh -> saves 31 draw calls!)
    const ivyLeafMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.44,
      clearcoat: 0.26,
      side: THREE.DoubleSide,
    });
    const leafGeom = new THREE.SphereGeometry(0.028, 8, 6);
    leafGeom.scale(1.1, 0.18, 1.45);
    const totalLeaves = 11 + 9 + 7 + 5;
    const ivyInst = new THREE.InstancedMesh(leafGeom, ivyLeafMat, totalLeaves);
    ivyInst.position.set(0.49, 2.24, -1.86);
    const leafDummy = new THREE.Object3D();
    const leafCol1 = new THREE.Color(0x3f6e34);
    const leafCol2 = new THREE.Color(0x52823d);
    let leafIdx = 0;
    for (let strand = 0; strand < 4; strand++) {
      const sx = strand * 0.048 - 0.04;
      const count = 11 - strand * 2;
      for (let i = 0; i < count; i++) {
        const y = -i * 0.068;
        leafDummy.position.set(
          sx + Math.sin(i * 1.1 + strand) * 0.032,
          y,
          Math.cos(i * 0.9 + strand) * 0.025
        );
        leafDummy.rotation.set(0.45 + (i % 3) * 0.2, i * 0.9 + strand, (i % 2 ? 1 : -1) * 0.4);
        leafDummy.updateMatrix();
        ivyInst.setMatrixAt(leafIdx, leafDummy.matrix);
        ivyInst.setColorAt(leafIdx, (i + strand) % 2 ? leafCol1 : leafCol2);
        leafIdx += 1;
      }
    }
    ivyInst.instanceMatrix.needsUpdate = true;
    if (ivyInst.instanceColor) ivyInst.instanceColor.needsUpdate = true;
    this.scene.add(ivyInst);
    this.pipCullStaticGroups.push(ivyInst);

    // 8. Girls' Room Exclusive 3D Props (fairy lights, blush desk mat, wainscoting, ceramic bunny, rose vase & scented candle)
    this.buildGirlsRoomProps();
    this.scene.add(this.girlsRoomProps);
  }

  private buildGirlsWindowCurtains(): void {
    const rodMat = new THREE.MeshStandardMaterial({
      color: '#d4b37a',
      roughness: 0.28,
      metalness: 0.82,
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 2.42, 12), rodMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 2.86, 0.11);
    this.girlsWindowCurtains.add(rod);

    for (const fx of [-1.22, 1.22]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), rodMat);
      finial.position.set(fx, 2.86, 0.11);
      this.girlsWindowCurtains.add(finial);
    }

    const curtainMat = new THREE.MeshPhysicalMaterial({
      color: '#fff8f3',
      roughness: 0.88,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      sheen: 0.4,
      sheenColor: new THREE.Color('#fce5df'),
      side: THREE.DoubleSide,
    });

    const createPleatedPanel = (xPos: number, width: number) => {
      const geo = new THREE.PlaneGeometry(width, 1.94, 14, 14);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const t = (vy + 0.97) / 1.94; // 0 bottom -> 1 top
        const pleat = Math.sin(vx * 36.0) * (0.022 + (1 - t) * 0.012);
        const sway = Math.sin(t * Math.PI) * 0.015;
        pos.setZ(i, pleat + sway);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, curtainMat);
      mesh.position.set(xPos, 1.88, 0.115);
      mesh.receiveShadow = true;
      return mesh;
    };

    this.girlsWindowCurtains.add(createPleatedPanel(-0.95, 0.48));
    this.girlsWindowCurtains.add(createPleatedPanel(0.92, 0.48));
    this.girlsWindowCurtains.visible = false;
  }

  private buildGirlsRoomProps(): void {
    // 1. Cream architectural wainscoting chair-rail & upper crown trim on back wall
    const trimMat = new THREE.MeshStandardMaterial({ color: '#f3eae4', roughness: 0.65 });
    const chairRail = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.036, 0.02), trimMat);
    chairRail.position.set(0.2, 0.96, -2.208);
    chairRail.receiveShadow = true;
    this.girlsRoomProps.add(chairRail);

    const upperTrim = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.045, 0.024), trimMat);
    upperTrim.position.set(0.2, 2.48, -2.206);
    this.girlsRoomProps.add(upperTrim);

    // 2. Draped Warm Fairy String Lights (雙弧暖金串燈) clearly visible right across the upper-mid wall + right Polaroid wall!
    const fairyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, 1.92, -2.17),
      new THREE.Vector3(-0.34, 1.66, -2.15),
      new THREE.Vector3(-0.02, 1.92, -2.16),
      new THREE.Vector3(0.28, 1.7, -2.15),
      new THREE.Vector3(0.56, 1.92, -2.16),
    ]);
    const rightFairyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.12, 1.82, -2.16),
      new THREE.Vector3(1.36, 1.54, -2.15),
      new THREE.Vector3(1.64, 1.48, -2.15),
      new THREE.Vector3(1.92, 1.68, -2.16),
    ]);
    const wireMat = new THREE.MeshStandardMaterial({
      color: '#b8945e',
      roughness: 0.35,
      metalness: 0.78,
    });
    this.girlsRoomProps.add(
      new THREE.Mesh(new THREE.TubeGeometry(fairyCurve, 36, 0.0024, 6, false), wireMat),
      new THREE.Mesh(new THREE.TubeGeometry(rightFairyCurve, 28, 0.0024, 6, false), wireMat)
    );

    this.fairyBulbMat = new THREE.MeshStandardMaterial({
      color: '#fff6e0',
      emissive: new THREE.Color('#ffca7a'),
      emissiveIntensity: 2.4,
      roughness: 0.18,
    });
    const bulbGeom = new THREE.SphereGeometry(0.013, 10, 8);
    const mainBulbs = 17;
    const rightBulbs = 11;
    const bulbInstances = new THREE.InstancedMesh(
      bulbGeom,
      this.fairyBulbMat,
      mainBulbs + rightBulbs
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < mainBulbs; i++) {
      const pt = fairyCurve.getPoint(i / (mainBulbs - 1));
      dummy.position.set(pt.x, pt.y - 0.013, pt.z + 0.008);
      dummy.scale.set(0.92, 1.18, 0.92);
      dummy.updateMatrix();
      bulbInstances.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < rightBulbs; i++) {
      const pt = rightFairyCurve.getPoint(i / (rightBulbs - 1));
      dummy.position.set(pt.x, pt.y - 0.013, pt.z + 0.008);
      dummy.scale.set(0.92, 1.18, 0.92);
      dummy.updateMatrix();
      bulbInstances.setMatrixAt(mainBulbs + i, dummy.matrix);
    }
    bulbInstances.instanceMatrix.needsUpdate = true;
    this.girlsRoomProps.add(bulbInstances);

    // 2b. Three Cozy Polaroid Snapshots clipped along the right-wall fairy light strand!
    const polaroidTs = [0.22, 0.52, 0.8];
    const polaroidTilts = [-0.08, 0.06, -0.05];
    polaroidTs.forEach((t, idx) => {
      const pt = rightFairyCurve.getPoint(t);
      const tex = createPolaroidTexture(idx as 0 | 1 | 2);
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(0.145, 0.175),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.02 })
      );
      card.position.set(pt.x, pt.y - 0.115, pt.z + 0.005);
      card.rotation.z = polaroidTilts[idx];
      card.receiveShadow = true;
      this.girlsRoomProps.add(card);
    });

    // 3. Woven Dusty-Rose Linen Desk Mat with stitched border (stops cleanly left of item pushing zone!)
    const deskMatTex = createDeskMatTexture();
    const feltMat = new THREE.MeshStandardMaterial({
      map: deskMatTex,
      roughness: 0.93,
      metalness: 0.0,
    });
    const deskMat = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.004, 0.56, 2, 0.002), feltMat);
    deskMat.position.set(-0.27, TABLE_Y + 0.001, 0.17);
    deskMat.receiveShadow = true;
    this.girlsRoomProps.add(deskMat);

    // 4. Pastel Ceramic Bunny Figurine on middle bookshelf (replaces mini-101 in Girls' Room)
    const bunnyGroup = new THREE.Group();
    bunnyGroup.position.set(0.76, 1.448, -1.89);
    const ceramicCream = new THREE.MeshPhysicalMaterial({
      color: '#fff8f2',
      roughness: 0.14,
      clearcoat: 0.92,
    });
    const blushInner = new THREE.MeshStandardMaterial({ color: '#f0b6c0', roughness: 0.4 });
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), ceramicCream);
    bBody.scale.set(0.95, 1.22, 0.95);
    bBody.position.y = 0.044;
    bunnyGroup.add(bBody);
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 14), ceramicCream);
    bHead.position.y = 0.098;
    bunnyGroup.add(bHead);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.034, 6, 10), ceramicCream);
      ear.position.set(side * 0.013, 0.138, 0);
      ear.rotation.z = -side * 0.14;
      bunnyGroup.add(ear);
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.022, 4, 8), blushInner);
      inner.position.set(side * 0.013, 0.137, 0.0055);
      inner.rotation.z = -side * 0.14;
      bunnyGroup.add(inner);
    }
    this.girlsRoomProps.add(bunnyGroup);

    // 5. Frosted Glass Bud Vase with Blush Roses & Eucalyptus on back-right desk (no heavy transmission pass!)
    const vaseGroup = new THREE.Group();
    vaseGroup.position.set(0.56, TABLE_Y, -1.66);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#f9e5eb',
      roughness: 0.16,
      metalness: 0.04,
      transparent: true,
      opacity: 0.84,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const budVase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.125, 16), glassMat);
    budVase.position.y = 0.0625;
    vaseGroup.add(budVase);

    const stemMat = new THREE.MeshStandardMaterial({ color: '#587856', roughness: 0.6 });
    const roseMat1 = new THREE.MeshStandardMaterial({ color: '#e896a6', roughness: 0.65 });
    const roseMat2 = new THREE.MeshStandardMaterial({ color: '#f5ccd4', roughness: 0.65 });
    const roseSpecs = [
      { x: 0.0, y: 0.19, z: 0.0, tiltX: 0.06, tiltZ: -0.05, mat: roseMat1 },
      { x: -0.026, y: 0.172, z: 0.014, tiltX: 0.14, tiltZ: 0.22, mat: roseMat2 },
      { x: 0.024, y: 0.165, z: -0.012, tiltX: -0.1, tiltZ: -0.24, mat: roseMat1 },
    ];
    for (const r of roseSpecs) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0025, 0.11, 6), stemMat);
      stem.position.set(r.x * 0.5, 0.135, r.z * 0.5);
      stem.rotation.set(r.tiltX, 0, r.tiltZ);
      vaseGroup.add(stem);
      const bud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.019, 1), r.mat);
      bud.position.set(r.x, r.y, r.z);
      bud.scale.set(1.0, 0.85, 1.0);
      vaseGroup.add(bud);
    }
    this.girlsRoomProps.add(vaseGroup);

    // 6. Warm Rose-Glass Scented Candle on left side of back desk
    const candleGroup = new THREE.Group();
    candleGroup.position.set(-0.27, TABLE_Y, -1.56);
    const jarMat = new THREE.MeshPhysicalMaterial({
      color: '#e9c3c8',
      roughness: 0.2,
      clearcoat: 0.85,
    });
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.072, 16), jarMat);
    jar.position.y = 0.036;
    candleGroup.add(jar);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.005, 0.018, 8),
      new THREE.MeshBasicMaterial({ color: '#ffd98a' })
    );
    flame.position.y = 0.082;
    candleGroup.add(flame);
    this.girlsRoomProps.add(candleGroup);

    this.girlsRoomProps.visible = false;
  }

  private getSkylineTexture(time: TimeOfDay): THREE.CanvasTexture {
    if (!this.skylineTextures[time]) {
      this.skylineTextures[time] = createTaipeiSkylineTexture(time);
    }
    return this.skylineTextures[time]!;
  }

  private getMonitorTexture(room: RoomStyle): THREE.CanvasTexture {
    if (!this.monitorTextures[room]) {
      this.monitorTextures[room] = createMonitorScreenTexture(room);
    }
    return this.monitorTextures[room]!;
  }

  private getGirlsArtTexture(): THREE.CanvasTexture {
    if (!this.girlsArtTexture) {
      this.girlsArtTexture = createGirlsWallArtTexture();
    }
    return this.girlsArtTexture;
  }

  private cacheGlbOriginals(root: THREE.Object3D, recolorKind?: 'shelf' | 'chair'): void {
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial && !this.glbOriginalMats.has(m)) {
            const skipRecolor =
              m.name.includes('plant') || m.name.includes('light');
            const girlsMap =
              !skipRecolor && recolorKind && m.map
                ? recolorTextureForGirls(m.map, recolorKind)
                : null;
            this.glbOriginalMats.set(m, {
              color: m.color.clone(),
              map: m.map,
              girlsMap,
              roughness: m.roughness,
              metalness: m.metalness,
            });
          }
        }
      }
    });
  }

  private whiteTex: THREE.DataTexture | null = null;

  private getWhiteTexture(): THREE.DataTexture {
    if (!this.whiteTex) {
      const data = new Uint8Array([255, 255, 255, 255]);
      this.whiteTex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
      this.whiteTex.colorSpace = THREE.SRGBColorSpace;
      this.whiteTex.needsUpdate = true;
    }
    return this.whiteTex;
  }

  private styleGlbGroup(
    root: THREE.Object3D | null,
    girlsMode: boolean,
    override: { color: string; roughness: number; metalness: number; dropMap?: boolean }
  ): void {
    if (!root) return;
    const white = this.getWhiteTexture();
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            const orig = this.glbOriginalMats.get(m);
            if (!orig) continue;
            // Preserve natural lush green succulent plant & glowing lamp bulb in both rooms!
            if (m.name.includes('plant') || m.name.includes('light')) continue;
            if (girlsMode) {
              if (orig.girlsMap) {
                m.map = orig.girlsMap;
                m.color.set('#ffffff');
              } else {
                m.color.set(override.color);
                if (override.dropMap && orig.map) m.map = white;
              }
              m.roughness = override.roughness;
              m.metalness = override.metalness;
            } else {
              m.color.copy(orig.color);
              m.map = orig.map;
              m.roughness = orig.roughness;
              m.metalness = orig.metalness;
            }
          }
        }
      }
    });
  }

  setRoomTheme(room: RoomStyle, time: TimeOfDay): void {
    this.currentRoom = room;
    this.currentTime = time;

    const isGirls = room === 'girls';
    const palette = getRoomPalette(room);
    const preset = getLightingPreset(room, time);

    this.scene.background = new THREE.Color(preset.bgHex);
    this.scene.fog = new THREE.FogExp2(preset.fogHex, preset.fogDensity);
    this.renderer.toneMappingExposure = preset.exposure;
    this.scene.environmentIntensity = preset.envIntensity;

    // Lights (compensated smoothly when medium/low trims extra accent lights!)
    const qp = QUALITY_PROFILES[this.qualityTier];
    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity * qp.hemiBoost;

    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity * qp.sunBoost;
    this.sunLight.position.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);

    this.catRimLight.color.set(preset.catRimColor);
    this.catRimLight.intensity = preset.catRimIntensity;
    this.catRimLight.visible = qp.extraAccentLights;

    this.faceFillLight.color.set(preset.faceFillColor);
    this.faceFillLight.intensity = preset.faceFillIntensity;
    this.faceFillLight.visible = qp.extraAccentLights;

    this.lampLight.color.set(preset.lampColor);
    this.lampLight.intensity = preset.lampIntensity;
    this.lampLight.visible = qp.secondaryLights;

    this.monitorGlowLight.color.set(preset.monitorGlowColor);
    this.monitorGlowLight.intensity = preset.monitorGlowIntensity;
    this.monitorGlowLight.visible = qp.secondaryLights;

    this.moonLight.color.set(preset.moonColor);
    this.moonLight.intensity = preset.moonIntensity;
    this.moonLight.visible = qp.extraAccentLights;

    this.baseFairyLightIntensity = preset.fairyLightIntensity;
    this.baseFairyEmissive = preset.fairyEmissive;
    this.fairyLight.intensity = preset.fairyLightIntensity;
    this.fairyLight.visible = qp.extraAccentLights && isGirls;
    this.floorCrashLight.visible = qp.extraAccentLights;

    // Volumetric god-rays & dust motes
    this.godRayUniforms.forEach((u, idx) => {
      u.uColor.value.set(preset.godRayColor);
      u.uOpacity.value = Math.max(0.01, preset.godRayOpacity - idx * 0.008);
    });
    if (this.dustMat) {
      this.dustMat.color.set(preset.dustColor);
      this.dustMat.opacity = preset.dustOpacity;
    }

    // Room architectural materials
    this.walnutMat.color.set(palette.deskTint);
    this.deskLegMat.color.set(palette.deskLegColor);
    this.wallMat.color.set(palette.wallColor);
    this.floorMat.color.set(isGirls ? '#ccb2a0' : '#a88468');
    this.ceilingMat.color.set(palette.ceilingColor);
    this.winFrameMat.color.set(palette.windowFrameColor);
    this.slatMat.color.set(palette.blindColor);
    this.photoFrameMat.color.set(palette.frameColor);
    this.photoFrameMat.metalness = isGirls ? 0.65 : 0.08;
    this.photoFrameMat.roughness = isGirls ? 0.3 : 0.52;
    this.moonLampMat.emissiveIntensity = preset.moonEmissiveIntensity;
    this.fairyBulbMat.emissiveIntensity = preset.fairyEmissive;

    // Swap dynamic procedural textures (Skyline by TimeOfDay, Monitor & Wall Art by RoomStyle)
    this.skylineMat.map = this.getSkylineTexture(time);
    this.skylineMat.needsUpdate = true;

    const monTex = this.getMonitorTexture(room);
    this.screenMat.map = monTex;
    this.screenMat.emissiveMap = monTex;
    this.screenMat.emissiveIntensity = isGirls
      ? time === 'night'
        ? 0.62
        : time === 'day'
          ? 0.42
          : 0.5
      : time === 'night'
        ? 0.92
        : time === 'day'
          ? 0.62
          : 0.72;
    this.screenMat.needsUpdate = true;

    this.photoArtMat.map = isGirls ? this.getGirlsArtTexture() : this.getSkylineTexture('sunset');
    this.photoArtMat.needsUpdate = true;

    // Toggle room-exclusive 3D props
    this.girlsRoomProps.visible = isGirls;
    this.girlsWindowCurtains.visible = isGirls;
    this.studioShelfProps.visible = !isGirls;

    // Update loaded 3D furniture & actors
    this.styleGlbGroup(this.shelfGroup, isGirls, {
      color: palette.shelfTint,
      roughness: 0.46,
      metalness: 0.04,
      dropMap: true,
    });
    this.styleGlbGroup(this.chairGroup, isGirls, {
      color: palette.chairTint,
      roughness: 0.84,
      metalness: 0.02,
      dropMap: true,
    });
    this.styleGlbGroup(this.lampGroup, isGirls, {
      color: palette.lampTint,
      roughness: 0.3,
      metalness: 0.72,
      dropMap: true,
    });

    this.cat?.setLightingTint(preset.furSunTint, preset.furRimTint);
    this.maleOwner?.setThemeTint(palette.ownerShirtTint, isGirls ? '#f0c4cf' : '#c8d4b0');
    this.femaleOwner?.setThemeTint('#ffffff', '#ffe6dc');
    if (isGirls) {
      void this.ensureFemaleOwnerLoaded();
    }
    this.syncActiveOwnerVisibility();
  }

  private syncActiveOwnerVisibility(): void {
    const useFemale = this.currentRoom === 'girls' && Boolean(this.femaleOwner);
    if (this.maleOwner) {
      this.maleOwner.root.visible = !useFemale;
    }
    if (this.femaleOwner) {
      this.femaleOwner.root.visible = useFemale;
    }
  }

  /** Lazily loads the CC0 Casual Woman rigged GLB when entering Girls' Room (zero overhead for Studio Room!) */
  private async ensureFemaleOwnerLoaded(): Promise<void> {
    if (this.femaleOwner || this.femaleOwnerLoading || this.disposed) return;
    this.femaleOwnerLoading = true;
    try {
      await this.loader.init();
      const womanGltf = await this.loader.loadGLB('/assets/models/owner_woman.glb');
      if (this.disposed) return;
      const female = new RealisticOwnerController(womanGltf, {
        heightMeters: 1.68,
        preserveNaturalColors: true,
        palmAxisMinusZ: true,
      });
      const qp = QUALITY_PROFILES[this.qualityTier];
      female.setPerformanceMode(!qp.enableClearcoat, qp.shadowsEnabled);
      female.root.position.set(this.ownerBasePos.x, this.ownerBasePos.y - 0.045, this.ownerBasePos.z);
      female.root.rotation.y = Math.PI;
      this.femaleOwner = female;
      this.scene.add(female.root);
      this.syncActiveOwnerVisibility();
    } catch (err) {
      console.error('[CatGameScene] Failed to load female owner model:', err);
    } finally {
      this.femaleOwnerLoading = false;
    }
  }

  /**
   * Adds UE5-grade volumetric sunset god-ray shafts streaming from the Venetian blinds
   * plus drifting golden sunlit dust motes in the study air.
   */
  private buildVolumetricAtmosphere(): void {
    const rayVertex = /* glsl */ `
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        vFade = smoothstep(0.0, 0.25, uv.y) * smoothstep(1.0, 0.15, uv.y)
              * smoothstep(0.0, 0.22, uv.x) * smoothstep(1.0, 0.78, uv.x);
      }
    `;
    const rayFragment = /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float stripes = 0.65 + 0.35 * sin(vUv.x * 28.0 + uTime * 0.15);
        float alpha = vFade * stripes * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `;

    for (let i = 0; i < 3; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#ffbe73') },
        uOpacity: { value: 0.058 - i * 0.01 },
      };
      this.godRayUniforms.push(uniforms);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: rayVertex,
        fragmentShader: rayFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.2), mat);
      beam.position.set(-0.22 + i * 0.18, 1.38 - i * 0.1, -1.15 + i * 0.36);
      beam.rotation.set(0.12, 0.24, -0.58);
      this.godRayMeshes.push(beam);
      this.scene.add(beam);
    }

    // Floating sunlit dust motes with soft circular bokeh glow texture (ZERO hard white squares!)
    const count = 88;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1.85;
      pos[i * 3 + 1] = 0.78 + Math.random() * 1.48;
      pos[i * 3 + 2] = -1.7 + Math.random() * 2.1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const bokehTex = createSoftBokehTexture();
    this.dustMat = new THREE.PointsMaterial({
      color: '#ffe4b5',
      map: bokehTex,
      size: 0.025,
      transparent: true,
      opacity: 0.44,
      alphaTest: 0.01,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustMotes = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dustMotes);
  }

  private buildRareAura(): void {
    this.rareAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.055, 0.085, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffcf40,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.rareAuraRing.rotation.x = -Math.PI / 2;
    this.rareAuraRing.position.set(ITEM_START_X, TABLE_Y + 0.002, ITEM_Z);
    this.scene.add(this.rareAuraRing);
  }

  /** Ultra-cheap soft desk contact shadow shown beneath items when real-time shadow maps are off (Low tier) */
  private buildItemContactShadow(): void {
    const s = 64;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(18, 9, 3, 0.65)');
    g.addColorStop(0.55, 'rgba(20, 10, 4, 0.28)');
    g.addColorStop(1, 'rgba(20, 10, 4, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    this.itemContactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.16),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.itemContactShadow.rotation.x = -Math.PI / 2;
    this.itemContactShadow.position.set(ITEM_START_X, TABLE_Y + 0.0014, ITEM_Z);
    this.itemContactShadow.visible = false;
    this.scene.add(this.itemContactShadow);
  }

  /** Scene 03 glowing amber dual-chevron warning cue (`<<` beside owner's turning ear, facing camera!) */
  private buildWarningChevrons(): void {
    this.warnChevronMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffba38'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    for (const dx of [0, -0.058]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx + 0.036, 0.054, 0),
        new THREE.Vector3(dx, 0, 0),
        new THREE.Vector3(dx + 0.036, -0.054, 0),
      ]);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, 0.009, 8, false),
        this.warnChevronMat
      );
      mesh.renderOrder = 25;
      this.warnChevronGroup.add(mesh);
    }
    this.warnChevronGroup.visible = false;
    this.scene.add(this.warnChevronGroup);
  }

  private readExplicitQualityPreference(): QualityTier | null {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q === 'high' || q === 'medium' || q === 'low') return q;
    const saved = window.localStorage.getItem('pawty_quality');
    if (saved === 'high' || saved === 'medium' || saved === 'low') return saved;
    return null;
  }

  private detectInitialQualityTier(isMobile: boolean): QualityTier {
    let rendererName = '';
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch {
      // ignore masked renderer info
    }
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
    return detectRecommendedQualityTier({
      rendererName,
      isMobile,
      hardwareConcurrency: nav?.hardwareConcurrency,
      deviceMemory: nav?.deviceMemory,
    });
  }

  private applyQualityPixelRatio(): void {
    const cap = QUALITY_PROFILES[this.qualityTier].maxDpr;
    const baseDpr = Math.min(window.devicePixelRatio || 1, cap);
    const effective = Math.max(0.7, baseDpr * this.dynamicResScale);
    this.renderer.setPixelRatio(effective);
  }

  private ensurePostPipeline(): void {
    const profile = QUALITY_PROFILES[this.qualityTier];
    if (profile.usePostComposer) {
      if (!this.post) {
        const w = Math.max(this.container.clientWidth, 320);
        const h = Math.max(this.container.clientHeight, 320);
        this.post = createUE5PostPipeline(
          this.renderer,
          this.scene,
          this.camera,
          w,
          h,
          profile.composerSamples
        );
        this.post.resize(w, h, this.renderer.getPixelRatio());
      }
      this.post.bloomPass.enabled = profile.bloomStrength > 0;
      this.post.bloomPass.strength = profile.bloomStrength;
      this.usePostComposer = true;
    } else {
      this.usePostComposer = false;
      if (this.post) {
        this.post.dispose();
        this.post = null;
      }
    }
  }

  private applyQualitySettings(triggerResize = true): void {
    const profile = QUALITY_PROFILES[this.qualityTier];
    this.applyQualityPixelRatio();
    this.ensurePostPipeline();

    // Fur shells & low-cost PBR shading (disables sheen/clearcoat double-IBL on weak GPUs!)
    this.cat?.setFurShellCount(profile.furShells);
    this.cat?.setPerformanceMode(!profile.enableClearcoat, profile.shadowsEnabled);
    this.maleOwner?.setPerformanceMode(!profile.enableClearcoat, profile.shadowsEnabled);
    this.femaleOwner?.setPerformanceMode(!profile.enableClearcoat, profile.shadowsEnabled);

    if (this.walnutMat) {
      this.walnutMat.clearcoat = profile.enableClearcoat ? 0.44 : 0;
    }
    if (this.photoArtMat) {
      this.photoArtMat.clearcoat = profile.enableClearcoat ? 0.85 : 0;
    }

    // Texture anisotropy cap
    const maxAniso = Math.min(profile.maxAnisotropy, this.renderer.capabilities.getMaxAnisotropy());
    for (const tex of this.walnutTextures) {
      if (tex.anisotropy !== maxAniso) {
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
      }
    }
    if (this.woodFloorTex && this.woodFloorTex.anisotropy !== maxAniso) {
      this.woodFloorTex.anisotropy = maxAniso;
      this.woodFloorTex.needsUpdate = true;
    }

    // Volumetric god rays, dust motes & high-poly decorative shelf clutter (books_set = 40k tris!)
    for (const beam of this.godRayMeshes) {
      beam.visible = profile.godRaysVisible;
    }
    if (this.dustMotes) {
      this.dustMotes.visible = profile.dustMotesVisible;
    }
    for (const prop of this.optionalDecorProps) {
      prop.visible = profile.tier !== 'low';
    }

    // Real-time shadows: High = 1024 every frame, Medium = 512 every 2nd frame (no blind casters), Low = OFF + contact shadow
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.renderer.shadowMap.autoUpdate = profile.shadowsEnabled && profile.shadowUpdateInterval <= 1;
    if (this.sunLight) {
      this.sunLight.castShadow = profile.shadowsEnabled;
      if (profile.shadowsEnabled && profile.shadowMapSize > 0) {
        if (this.sunLight.shadow.mapSize.x !== profile.shadowMapSize) {
          this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
          if (this.sunLight.shadow.map) {
            this.sunLight.shadow.map.dispose();
            this.sunLight.shadow.map = null;
          }
        }
        this.renderer.shadowMap.needsUpdate = true;
      } else if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    const castEnvShadows = profile.shadowsEnabled && profile.tier === 'high';
    if (this.blindInstances) this.blindInstances.castShadow = castEnvShadows;
    if (this.mullionsMesh) this.mullionsMesh.castShadow = castEnvShadows;
    if (this.fgDeskTopMesh) this.fgDeskTopMesh.castShadow = castEnvShadows;
    if (this.currentItemMesh) {
      this.currentItemMesh.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = profile.shadowsEnabled;
      });
    }
    if (this.itemContactShadow) {
      this.itemContactShadow.visible = !profile.shadowsEnabled && Boolean(this.currentItemMesh);
    }

    // Sync lights + brightness compensation for active room/time
    if (this.hemiLight && this.sunLight) {
      const preset = getLightingPreset(this.currentRoom, this.currentTime);
      this.hemiLight.intensity = preset.hemiIntensity * profile.hemiBoost;
      this.sunLight.intensity = preset.sunIntensity * profile.sunBoost;
      this.catRimLight.visible = profile.extraAccentLights;
      this.faceFillLight.visible = profile.extraAccentLights;
      this.moonLight.visible = profile.extraAccentLights;
      this.fairyLight.visible = profile.extraAccentLights && this.currentRoom === 'girls';
      this.floorCrashLight.visible = profile.extraAccentLights;
      this.lampLight.visible = profile.secondaryLights;
      this.monitorGlowLight.visible = profile.secondaryLights;
    }

    // Floor shatter & Rapier physics budget
    if (this.shatterSystem) {
      this.shatterSystem.setPerformanceProfile({
        maxPersistentPieces: profile.maxPersistentShards,
        shardScale: profile.shardScale,
        allowImpactLight: profile.extraAccentLights,
      });
      if (profile.enableRapier) {
        this.shatterSystem.initLazy(TABLE_Y, DESK_RIGHT_EDGE);
      }
    }

    // If user upgrades from Low -> Medium/High, lazily fetch heavy photogrammetry items
    if (profile.loadHeavyItemGltfs && this.assetsReady && !this.heavyItemsLoaded && !this.heavyItemsLoading) {
      void this.loadHeavyItemModels();
    }

    if (!profile.enableFloorPip) {
      const frameEl = document.getElementById('crash-pip-frame');
      if (frameEl) frameEl.classList.remove('visible', 'is-impact', 'tier-gold', 'tier-electric');
    }

    if (triggerResize) this.handleResize();
  }

  setQualityTier(tier: QualityTier, userInitiated = true): void {
    this.qualityTier = tier;
    this.dynamicResScale = 1.0;
    this.lowFpsStrikes = 0;
    if (userInitiated) {
      this.qualityLocked = true;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('pawty_quality', tier);
      }
    }
    this.applyQualitySettings(true);
    this.onQualityChangeCb?.(tier, !userInitiated);
  }

  getQualityTier(): QualityTier {
    return this.qualityTier;
  }

  onQualityChange(cb: (tier: QualityTier, auto: boolean) => void): void {
    this.onQualityChangeCb = cb;
  }

  /**
   * Batches static non-skinned meshes sharing the exact same Material inside a loaded GLB into
   * one merged BufferGeometry per material — cuts draw calls dramatically with zero visual loss!
   */
  private optimizeStaticGlbByMaterial(root: THREE.Group): void {
    root.updateMatrixWorld(true);
    const invRoot = root.matrixWorld.clone().invert();
    const buckets = new Map<THREE.Material, { geoms: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();

    root.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        !(obj instanceof THREE.SkinnedMesh) &&
        !Array.isArray(obj.material) &&
        obj.geometry
      ) {
        const mat = obj.material;
        let bucket = buckets.get(mat);
        if (!bucket) {
          bucket = { geoms: [], meshes: [] };
          buckets.set(mat, bucket);
        }
        const raw = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
        const relMat = invRoot.clone().multiply(obj.matrixWorld);
        raw.applyMatrix4(relMat);
        bucket.geoms.push(raw);
        bucket.meshes.push(obj);
      }
    });

    for (const [mat, { geoms, meshes }] of buckets.entries()) {
      if (meshes.length <= 1) {
        for (const g of geoms) g.dispose();
        continue;
      }
      // Harmonize attribute keys so mergeGeometries never fails on optional tangent/color attributes
      const commonKeys = Object.keys(geoms[0].attributes).filter((k) =>
        geoms.every((g) => Boolean(g.attributes[k]))
      );
      for (const g of geoms) {
        for (const k of Object.keys(g.attributes)) {
          if (!commonKeys.includes(k)) g.deleteAttribute(k);
        }
      }
      const merged = mergeGeometries(geoms, false);
      for (const g of geoms) g.dispose();
      if (!merged) continue;

      const mergedMesh = new THREE.Mesh(merged, mat);
      mergedMesh.castShadow = false;
      mergedMesh.receiveShadow = meshes.some((m) => m.receiveShadow);
      root.add(mergedMesh);
      for (const m of meshes) {
        m.parent?.remove(m);
        m.geometry.dispose();
      }
    }
  }

  private async loadRealisticAssets(): Promise<void> {
    try {
      await this.loader.init();

      // Stage 1 (Core): HDRI + Cat + Owner + Chair + Bookshelf + Eraser so the scene renders fast!
      const [envMap, catGltf, ownerGltf, chairGltf, shelfGltf, eraserGltf] = await Promise.all([
        this.loader.loadHDRI('/assets/hdri/pine_attic_1k.hdr', this.renderer),
        this.loader.loadGLB('/assets/models/cat_shorthair_opt.glb'),
        this.loader.loadGLB('/assets/models/owner_olive.glb'),
        this.loader.loadGLB('/assets/models/office_chair_dark.glb'),
        this.loader.loadGLB('/assets/models/bookshelf_teal.glb'),
        this.loader.loadGLB('/assets/models/eraser_pink.glb'),
      ]);

      if (this.disposed) return;

      this.scene.environment = envMap;
      this.scene.environmentIntensity = 0.62;
      this.preloadedItems.eraser = normalizeModelToHeight(eraserGltf.scene, 0.02);

      // 1. Hero GPU-Skinned Super-Fluffy Tabby Cat on Foreground-Left Dark Walnut Desk
      this.cat = new RealisticCatController(catGltf);
      this.cat.root.position.copy(this.catBasePos);
      this.cat.root.rotation.y = 1.5;
      this.scene.add(this.cat.root);

      // 2. Rigged Adult Male Owner seated in front of ultrawide dual-pane monitor (Studio Room)
      this.maleOwner = new RealisticOwnerController(ownerGltf, { heightMeters: 1.74 });
      this.maleOwner.root.position.copy(this.ownerBasePos);
      this.maleOwner.root.rotation.y = Math.PI;
      this.scene.add(this.maleOwner.root);
      this.syncActiveOwnerVisibility();

      // 3. Dark Ergonomic Office Chair behind Owner (naturally framing lower back)
      const chair = normalizeModelToHeight(chairGltf.scene, 1.04);
      chair.position.set(0.08, 0.0, -1.25);
      chair.rotation.y = Math.PI;
      this.optimizeStaticGlbByMaterial(chair);
      this.cacheGlbOriginals(chair, 'chair');
      this.chairGroup = chair;
      this.scene.add(chair);

      const disableShadowCast = (obj: THREE.Object3D) => {
        obj.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = false;
        });
      };

      // 4. Deep Teal Bookshelf on Back-Right Wall (shifted cleanly right so ZERO overlap with monitor!)
      const shelf = normalizeModelToHeight(shelfGltf.scene, 2.3);
      shelf.position.set(0.88, 0.0, -2.02);
      this.optimizeStaticGlbByMaterial(shelf);
      disableShadowCast(shelf);
      this.cacheGlbOriginals(shelf, 'shelf');
      this.shelfGroup = shelf;
      this.scene.add(shelf);

      // Apply room theme & quality tier immediately so core actors look right right away
      this.setRoomTheme(this.currentRoom, this.currentTime);
      this.applyQualitySettings(false);
      this.assetsReady = true;

      // Stage 2 (Background study props): load without stalling first frame!
      const [plantGltf, lampGltf, cameraGltf, booksGltf] = await Promise.all([
        this.loader.loadGLB('/assets/models/houseplant_opt.glb'),
        this.loader.loadGLB('/assets/models/desk_lamp.glb'),
        this.loader.loadGLB('/assets/models/vintage_camera.glb'),
        this.loader.loadGLB('/assets/models/books_set.glb'),
      ]);
      if (this.disposed) return;

      const cameraProp = normalizeModelToHeight(cameraGltf.scene, 0.11);
      cameraProp.position.set(0.76, 0.972, -1.94);
      cameraProp.rotation.y = -0.24;
      this.optimizeStaticGlbByMaterial(cameraProp);
      disableShadowCast(cameraProp);
      this.scene.add(cameraProp);
      this.pipCullStaticGroups.push(cameraProp);
      this.optionalDecorProps.push(cameraProp);

      const booksProp = normalizeModelToHeight(booksGltf.scene, 0.2);
      booksProp.position.set(0.68, 1.452, -1.96);
      this.optimizeStaticGlbByMaterial(booksProp);
      disableShadowCast(booksProp);
      this.scene.add(booksProp);
      this.pipCullStaticGroups.push(booksProp);
      this.optionalDecorProps.push(booksProp);

      const lamp = normalizeModelToHeight(lampGltf.scene, 0.56);
      lamp.position.set(-0.42, TABLE_Y, -1.55);
      lamp.rotation.y = 0.78;
      this.optimizeStaticGlbByMaterial(lamp);
      disableShadowCast(lamp);
      this.cacheGlbOriginals(lamp);
      this.lampGroup = lamp;
      this.scene.add(lamp);

      const plant = normalizeModelToHeight(plantGltf.scene, 0.62);
      plant.position.set(-0.5, TABLE_Y - 0.04, -1.32);
      this.optimizeStaticGlbByMaterial(plant);
      disableShadowCast(plant);
      this.scene.add(plant);
      this.pipCullStaticGroups.push(plant);

      this.setRoomTheme(this.currentRoom, this.currentTime);
      this.applyQualitySettings(false);

      // Stage 3 (Heavy 1K photogrammetry desktop items): skip on Low tier to save ~3.5MB VRAM & 1K maps!
      if (QUALITY_PROFILES[this.qualityTier].loadHeavyItemGltfs) {
        void this.loadHeavyItemModels();
      }
    } catch (err) {
      console.error('[CatGameScene] Asset loading failed:', err);
    }
  }

  private async loadHeavyItemModels(): Promise<void> {
    if (this.heavyItemsLoaded || this.heavyItemsLoading || this.disposed) return;
    this.heavyItemsLoading = true;
    try {
      const [vaseGltf, succulentGltf, laptopGltf] = await Promise.all([
        this.loader.loadGLB('/assets/models/antique_ceramic_vase_01/antique_ceramic_vase_01_1k.gltf'),
        this.loader.loadGLB('/assets/models/potted_plant_02/potted_plant_02_1k.gltf'),
        this.loader.loadGLB('/assets/models/classic_laptop/classic_laptop_1k.gltf'),
      ]);
      if (this.disposed) return;

      this.preloadedItems.vase = normalizeModelToHeight(vaseGltf.scene, 0.195);
      this.preloadedItems.succulent = normalizeModelToHeight(succulentGltf.scene, 0.145);
      this.preloadedItems.laptop = normalizeModelToHeight(laptopGltf.scene, 0.165);

      this.preloadedItems.vase.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) {
          o.material.roughness = 0.14;
          o.material.envMapIntensity = 1.25;
        }
      });

      this.heavyItemsLoaded = true;
      const cur = this.currentItemId;
      const nxt = this.nextItemId;
      if (cur === 'vase' || cur === 'succulent' || cur === 'laptop') this.currentItemId = '';
      if (nxt === 'vase' || nxt === 'succulent' || nxt === 'laptop') this.nextItemId = '';
      if (cur && nxt) this.syncItems(cur, nxt);
    } catch (err) {
      console.error('[CatGameScene] Optional photogrammetry items failed:', err);
    } finally {
      this.heavyItemsLoading = false;
    }
  }

  private syncItems(currentId: string, nextId: string): void {
    const profile = QUALITY_PROFILES[this.qualityTier];
    const itemsMap = profile.loadHeavyItemGltfs ? this.preloadedItems : { eraser: this.preloadedItems.eraser };

    if (this.currentItemId !== currentId || !this.currentItemMesh) {
      if (this.currentItemMesh) this.scene.remove(this.currentItemMesh);
      this.currentItemId = currentId;
      this.currentItemMesh = createCatItemMesh(currentId, itemsMap, profile.shadowsEnabled);
      this.currentItemMesh.position.set(ITEM_START_X, TABLE_Y + 0.09, ITEM_Z);
      this.currentItemDropAnim = 0.01;
      this.scene.add(this.currentItemMesh);
      if (this.itemContactShadow) {
        this.itemContactShadow.visible = !profile.shadowsEnabled;
      }
    }

    if (this.nextItemId !== nextId || !this.nextItemMesh) {
      if (this.nextItemMesh) this.scene.remove(this.nextItemMesh);
      this.nextItemId = nextId;
      this.nextItemMesh = createCatItemMesh(nextId, itemsMap, false);
      this.nextItemMesh.scale.setScalar(0.52);
      this.nextItemMesh.position.set(0.035, TABLE_Y, -0.145);
      this.nextItemMesh.rotation.y = 0.42;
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
      meshToFall = createCatItemMesh(itemId, this.preloadedItems);
      meshToFall.position.set(ITEM_EDGE_X, TABLE_Y, ITEM_Z);
      this.scene.add(meshToFall);
    }

    meshToFall.scale.setScalar(1);
    this.shatterSystem.launchItem(meshToFall, spec);

    // Activate live 3D Floor Crash-Cam PiP in bottom-right corner so player sees the fall & floor shatter!
    this.pipActiveUntil = this.time + 1.55;
    this.updateCrashPipLabel(spec);

    // Signature 3D coffee splash droplets bursting out as mug tips over (homage to 02-push-cup.png!)
    if (itemId === 'mug') {
      this.spawnCoffeeSplash(new THREE.Vector3(ITEM_EDGE_X + 0.03, TABLE_Y + 0.09, ITEM_Z));
    }
    // Real-cat behavior: curiously peek downward over the right edge right after knocking an item off!
    this.peekOverEdgeTimer = 0.58;
  }

  private updateCrashPipLabel(spec: SkinItemVisual): void {
    const labelEl = document.getElementById('crash-pip-item');
    if (labelEl) {
      labelEl.textContent = `${spec.emoji}`;
    }
  }

  private spawnCoffeeSplash(origin: THREE.Vector3): void {
    // Dynamic golden-backlit espresso splash fan arcing cleanly out of the tipping mug (cached materials!)
    const dropCount = Math.max(12, Math.round(28 * QUALITY_PROFILES[this.qualityTier].shardScale));
    for (let i = 0; i < dropCount; i++) {
      const isAmber = i % 3 === 0;
      const drop = new THREE.Mesh(
        this.dropletGeom,
        isAmber ? this.amberBacklitMat : this.espressoMat
      );
      const fanAngle = (i / dropCount) * Math.PI * 0.72 - 0.15;
      const speed = 0.48 + Math.random() * 0.78;
      drop.position.set(
        origin.x + Math.cos(fanAngle) * 0.022,
        origin.y + Math.sin(fanAngle) * 0.02,
        origin.z + (Math.random() - 0.5) * 0.03
      );
      const sz = isAmber ? 0.38 + Math.random() * 0.55 : 0.48 + Math.random() * 0.85;
      drop.scale.set(sz * 0.75, sz * 1.45, sz * 0.75);
      this.scene.add(drop);
      this.particles.push({
        mesh: drop,
        vel: new THREE.Vector3(
          Math.cos(fanAngle) * speed + 0.16,
          Math.sin(fanAngle) * speed * 1.05 + 0.25,
          (Math.random() - 0.5) * 0.32
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
          -4.5
        ),
        life: 0,
        maxLife: 0.58 + Math.random() * 0.35,
        gravity: 2.5,
        sharedMaterial: true,
      });
    }
  }

  triggerCaughtShake(): void {
    this.shakeIntensity = 0.036;
    this.caughtElapsed = 0;
    this.caughtEraserDropped = false;
    this.petPhase = 0;
    this.petIntensity = 1.0;
    this.struggleCount = 0;
    this.struggleBoost = 0;
    this.furSpawnTimer = 0;

    // Pick a random petting punishment style (avoiding immediate repeat so it stays hilarious!)
    const forced = (window as unknown as { __FORCE_PET_STYLE__?: PettingStyle }).__FORCE_PET_STYLE__;
    if (forced && PETTING_STYLES.includes(forced)) {
      this.pettingStyle = forced;
      this.lastPettingStyleIndex = PETTING_STYLES.indexOf(forced);
    } else {
      let idx = Math.floor(Math.random() * PETTING_STYLES.length);
      if (idx === this.lastPettingStyleIndex) {
        idx = (idx + 1 + Math.floor(Math.random() * (PETTING_STYLES.length - 1))) % PETTING_STYLES.length;
      }
      this.lastPettingStyleIndex = idx;
      this.pettingStyle = PETTING_STYLES[idx];
    }
  }

  triggerCloseCallFX(): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.014);
    this.cat?.triggerCloseCallPuff();
    if (this.cat) {
      const origin = this.cat.root.position.clone().add(new THREE.Vector3(0, 0.18, 0));
      this.spawnFurTufts(origin, 6);
    }
  }

  captureSnapshotDataUrl(): string | null {
    try {
      if (this.usePostComposer && this.post) {
        this.post.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      return this.renderer.domElement.toDataURL('image/jpeg', 0.86);
    } catch {
      return null;
    }
  }

  triggerPetStruggle(): { style: PettingStyle; intensity: number; struggleCount: number } | null {
    if (this.caughtElapsed < 0.36) return null;
    this.struggleCount += 1;
    this.petIntensity = Math.min(2.4, 1.0 + this.struggleCount * 0.16);
    this.struggleBoost = Math.min(1.0, this.struggleBoost + 0.55);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.016 + Math.min(0.022, this.struggleCount * 0.002));
    if (this.cat) {
      const origin = this.cat.root.position.clone().add(new THREE.Vector3(0, 0.2, 0));
      this.spawnFurTufts(origin, 5);
      this.spawnPetting3DReaction(origin, 'anger');
      this.spawnPetting3DReaction(origin.clone().add(new THREE.Vector3(0.08, 0.12, -0.06)), 'heart');
    }
    return {
      style: this.pettingStyle,
      intensity: this.petIntensity,
      struggleCount: this.struggleCount,
    };
  }

  private spawnPetting3DReaction(origin: THREE.Vector3, kind: 'heart' | 'anger'): void {
    let obj: THREE.Object3D;
    if (kind === 'heart') {
      const heart = new THREE.Mesh(this.heart3DGeom, this.heart3DMat);
      heart.scale.setScalar(0.95 + Math.random() * 0.55);
      obj = heart;
    } else {
      const grp = new THREE.Group();
      const offsets: Array<[number, number, number]> = [
        [0.013, 0.013, Math.PI],
        [-0.013, 0.013, Math.PI * 1.5],
        [-0.013, -0.013, 0],
        [0.013, -0.013, Math.PI * 0.5],
      ];
      for (const [ox, oy, rz] of offsets) {
        const arc = new THREE.Mesh(this.angerArcGeom, this.anger3DMat);
        arc.position.set(ox, oy, 0);
        arc.rotation.z = rz;
        grp.add(arc);
      }
      grp.scale.setScalar(0.95 + Math.random() * 0.4);
      obj = grp;
    }

    obj.position.set(
      origin.x + (Math.random() - 0.5) * 0.22,
      origin.y + 0.08 + Math.random() * 0.1,
      origin.z + 0.06 + (Math.random() - 0.5) * 0.1
    );
    this.scene.add(obj);
    this.particles.push({
      mesh: obj,
      vel: new THREE.Vector3(
        (kind === 'heart' ? 0.12 : -0.12) + (Math.random() - 0.5) * 0.18,
        0.34 + Math.random() * 0.22,
        0.04 + (Math.random() - 0.5) * 0.08
      ),
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * 2.5,
        kind === 'heart' ? 3.2 : (Math.random() - 0.5) * 2.5,
        (Math.random() - 0.5) * 2.2
      ),
      life: 0,
      maxLife: 0.95 + Math.random() * 0.35,
      gravity: 0.08,
      sharedMaterial: true,
    });
  }

  getPettingState(): {
    style: PettingStyle;
    elapsed: number;
    active: boolean;
    intensity: number;
    struggleCount: number;
  } {
    return {
      style: this.pettingStyle,
      elapsed: this.caughtElapsed,
      active: this.caughtElapsed >= 0.72,
      intensity: this.petIntensity,
      struggleCount: this.struggleCount,
    };
  }

  private spawnFurTufts(origin: THREE.Vector3, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = this.furTuftMats[Math.floor(Math.random() * this.furTuftMats.length)];
      const tuft = new THREE.Mesh(this.furTuftGeom, mat);
      tuft.position.set(
        origin.x + (Math.random() - 0.5) * 0.18,
        origin.y + (Math.random() - 0.3) * 0.14,
        origin.z + (Math.random() - 0.5) * 0.16
      );
      const sx = 0.6 + Math.random() * 0.9;
      tuft.scale.set(sx * 1.4, sx * 0.55, sx * 0.75);
      this.scene.add(tuft);
      this.particles.push({
        mesh: tuft,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.48,
          0.18 + Math.random() * 0.36,
          (Math.random() - 0.3) * 0.42
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        ),
        life: 0,
        maxLife: 0.95 + Math.random() * 0.65,
        gravity: 0.24,
        sharedMaterial: true,
      });
    }
  }

  clearFallingFX(): void {
    this.caughtElapsed = 0;
    this.caughtEraserDropped = false;
    this.pipActiveUntil = -1;
    this.pipImpactFlashUntil = -1;
    this.pipShake = 0;
    this.petPhase = 0;
    this.petIntensity = 1.0;
    this.struggleCount = 0;
    this.struggleBoost = 0;
    this.furSpawnTimer = 0;
    this.reaction3DTimer = 0;
    this.pushStrokePhase = 0;
    this.currentStrokeContact = 0;
    this.peekOverEdgeTimer = 0;
    this.itemRockImpulse = 0;
    this.shatterSystem?.clear();
    const frameEl = document.getElementById('crash-pip-frame');
    if (frameEl) frameEl.classList.remove('visible', 'is-impact', 'tier-gold', 'tier-electric');
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      if (!p.sharedMaterial && p.mesh instanceof THREE.Mesh) {
        (p.mesh.material as THREE.Material).dispose();
      }
    }
    this.particles = [];
  }

  render(dtSec: number, snapshot: EngineSnapshot): void {
    const dt = Math.min(dtSec, 0.05);
    this.time += dt;

    if (snapshot.status === 'ended' && snapshot.endReason === 'caught') {
      // Advance caught punishment timeline smoothly even on low-FPS GPUs (capped at 0.1s per frame)
      this.caughtElapsed += Math.min(dtSec, 0.1);
      // Scene 05 comedic detail (from 05-caught.png): a stray pink eraser slips off the desk edge while caught!
      if (!this.caughtEraserDropped && this.caughtElapsed >= 0.52) {
        this.caughtEraserDropped = true;
        const eraserSpec = CAT_ITEM_MAP.get('eraser');
        if (eraserSpec) {
          const stray = createCatItemMesh('eraser', this.preloadedItems);
          stray.position.set(ITEM_EDGE_X - 0.015, TABLE_Y, ITEM_Z + 0.05);
          stray.rotation.y = 0.35;
          this.scene.add(stray);
          this.shatterSystem.launchItem(stray, eraserSpec, { gentle: true });
        }
      }
    } else {
      this.caughtElapsed = 0;
    }

    for (const u of this.godRayUniforms) {
      u.uTime.value = this.time;
    }
    if (this.dustMotes) {
      this.dustMotes.rotation.y = this.time * 0.018;
      this.dustMotes.position.y = Math.sin(this.time * 0.35) * 0.02;
    }
    if (this.currentRoom === 'girls' && this.baseFairyLightIntensity > 0) {
      const twinkle = 0.92 + Math.sin(this.time * 2.4) * 0.05 + Math.sin(this.time * 5.7) * 0.03;
      this.fairyLight.intensity = this.baseFairyLightIntensity * twinkle;
      this.fairyBulbMat.emissiveIntensity = this.baseFairyEmissive * twinkle;
    }

    this.syncItems(snapshot.currentItem.id, snapshot.nextItem.id);
    this.animateCatAndOwner(dt, snapshot);
    this.animateCurrentItem(dt, snapshot);
    this.animatePhysicsFX(dt);
    this.animateCameraAndPost(dt, snapshot);

    this.renderer.info.reset();
    const activeProfile = QUALITY_PROFILES[this.qualityTier];
    if (activeProfile.shadowsEnabled && activeProfile.shadowUpdateInterval > 1) {
      this.shadowFrameCounter = (this.shadowFrameCounter + 1) % activeProfile.shadowUpdateInterval;
      if (this.shadowFrameCounter === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    if (this.usePostComposer && this.post) {
      this.post.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.renderFloorCrashPip(dt, snapshot);
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;

    // Live FPS & WebGL2 telemetry + automatic adaptive quality governor for weak GPUs!
    this.fpsFrames += 1;
    this.currentFrameMs = this.currentFrameMs * 0.85 + dt * 1000 * 0.15;
    const now = performance.now();
    if (now - this.fpsLastTs >= 800) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTs));
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const metrics: SceneMetrics = {
        fps,
        frameTimeMs: Number(this.currentFrameMs.toFixed(1)),
        drawCalls: this.lastDrawCalls,
        triangles: this.lastTriangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
        qualityTier: this.qualityTier,
        jsHeapMB: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
        ready: this.assetsReady,
      };
      (window as unknown as { __GAME_FPS__?: number }).__GAME_FPS__ = fps;
      (window as unknown as { __SCENE_METRICS__?: SceneMetrics }).__SCENE_METRICS__ = metrics;

      // Adaptive performance guard (after 2.5s warmup, only while tab is visible)
      const warmedUp = this.assetsReady && now - this.bootTs > 2500;
      const tabVisible = typeof document === 'undefined' || !document.hidden;
      if (warmedUp && tabVisible && fps > 0 && fps < 28) {
        this.lowFpsStrikes += 1;
        if (this.lowFpsStrikes >= 2) {
          this.lowFpsStrikes = 0;
          const lower = !this.qualityLocked ? stepDownQualityTier(this.qualityTier) : null;
          if (lower) {
            this.setQualityTier(lower, false);
          } else if (this.usePostComposer && this.post) {
            this.usePostComposer = false;
            this.post.dispose();
            this.post = null;
          } else if (this.dynamicResScale > 0.74 && fps < 24) {
            this.dynamicResScale = this.dynamicResScale > 0.88 ? 0.85 : 0.72;
            this.applyQualityPixelRatio();
            this.handleResize();
          }
        }
      } else {
        this.lowFpsStrikes = 0;
      }
      this.fpsFrames = 0;
      this.fpsLastTs = now;
    }
  }

  private animateCatAndOwner(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const isPushing = snap.status === 'playing' && snap.acting;
    const isLicking =
      snap.status === 'playing' && !snap.acting && snap.watcherState === 'look';

    let catMode: CatAnimMode = 'idle';
    if (isCaught) catMode = 'caught';
    else if (isPushing) catMode = 'pushing';
    else if (isLicking) catMode = 'lick_paw';

    // 0.00-0.36s: eye-contact freeze; 0.36-0.78s: owner rushes in; 0.72s+: frantic petting punishment!
    const rawApproach = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.36) / 0.42)) : 0;
    const approach = rawApproach * rawApproach * (3 - 2 * rawApproach); // smoothstep
    const petActive = isCaught && this.caughtElapsed >= 0.72;

    // Realistic cat push stroke cycle (wind-up curl -> crisp paw press/shove -> soft lift)
    const itemMeta = ITEM_CONTACT_META[snap.currentItem.id] ?? { halfW: 0.048, heaviness: 0.35 };
    if (this.peekOverEdgeTimer > 0) {
      this.peekOverEdgeTimer = Math.max(0, this.peekOverEdgeTimer - dt);
    }

    let strokeContact = 0;
    let strokeWindup = 0;
    if (isPushing) {
      // Light items get brisk cheeky taps (~3.0 Hz); heavy laptop/vase gets deliberate forceful shoves (~1.85 Hz)
      const cadenceHz = THREE.MathUtils.lerp(3.05, 1.85, itemMeta.heaviness);
      this.pushStrokePhase = (this.pushStrokePhase + dt * cadenceHz) % 1.0;
      const c = this.pushStrokePhase;
      if (c < 0.28) {
        // Wind-up: elbow curls paw back softly before batting
        strokeWindup = Math.sin((c / 0.28) * Math.PI);
        strokeContact = 0;
      } else if (c < 0.74) {
        // Active press & shove against the left side of the item!
        const u = (c - 0.28) / 0.46;
        strokeContact = Math.sin(u * Math.PI);
        if (u > 0.15 && u < 0.55) {
          this.itemRockImpulse = Math.max(this.itemRockImpulse, strokeContact * (0.65 + itemMeta.heaviness * 0.45));
        }
      } else {
        // Soft follow-through release
        strokeContact = 0;
        strokeWindup = 0;
      }
    } else {
      this.pushStrokePhase = 0.26; // Start next press immediately on a crisp push stroke!
    }
    this.currentStrokeContact = strokeContact;
    this.itemRockImpulse = Math.max(0, this.itemRockImpulse - dt * 3.8);

    if (petActive) {
      const freq = 17 + (this.petIntensity - 1) * 11;
      this.petPhase += dt * freq;
      this.struggleBoost = Math.max(0, this.struggleBoost - dt * 1.45);
      this.furSpawnTimer += dt;
      const furInterval = Math.max(0.06, 0.17 / this.petIntensity);
      if (this.furSpawnTimer >= furInterval && this.cat) {
        this.furSpawnTimer = 0;
        const origin = this.cat.root.position.clone().add(new THREE.Vector3(0, 0.2, 0));
        this.spawnFurTufts(origin, this.petIntensity > 1.5 ? 3 : 2);
      }
      this.reaction3DTimer += dt;
      const reactionInterval = Math.max(0.18, 0.38 / this.petIntensity);
      if (this.reaction3DTimer >= reactionInterval && this.cat) {
        this.reaction3DTimer = 0;
        const origin = this.cat.root.position.clone().add(new THREE.Vector3(0, 0.24, 0));
        this.spawnPetting3DReaction(origin, Math.random() < 0.5 ? 'heart' : 'anger');
      }
    } else if (!isCaught) {
      this.struggleBoost = 0;
    }

    // Compute exact current item left-face X so the cat steps organically and her white paw makes FLUSH contact!
    const itemCenterX = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * snap.itemProgress;
    const itemLeftFaceX = itemCenterX - itemMeta.halfW;

    if (this.cat) {
      let targetX = this.catBasePos.x;
      let targetY = this.catBasePos.y;
      let targetZ = this.catBasePos.z;
      let targetRotY = 1.5;

      if (isCaught) {
        if (this.pettingStyle === 'belly_huff') {
          // Iconic 05-caught.png lift: held cleanly at owner's left-center chest (owner's full face 100% visible!)
          const jiggleX = petActive ? Math.sin(this.petPhase) * 0.014 * Math.min(this.petIntensity, 1.8) : 0;
          const jiggleY = petActive ? Math.cos(this.petPhase * 1.1) * 0.01 * Math.min(this.petIntensity, 1.8) : 0;
          targetX = THREE.MathUtils.lerp(this.catBasePos.x, -0.075, approach) + jiggleX;
          targetY = THREE.MathUtils.lerp(this.catBasePos.y, 0.905, approach) + jiggleY;
          targetZ = THREE.MathUtils.lerp(this.catBasePos.z, -0.22, approach);
          targetRotY = THREE.MathUtils.lerp(1.5, 0.56, approach);
        } else if (this.pettingStyle === 'back_ruffle') {
          targetX = THREE.MathUtils.lerp(this.catBasePos.x, 0.0, approach);
          targetY = this.catBasePos.y;
          targetZ = THREE.MathUtils.lerp(this.catBasePos.z, 0.03, approach);
          targetRotY = THREE.MathUtils.lerp(1.5, 1.16, approach);
        } else {
          // 'mochi_cheeks': Centered nicely facing 3/4 toward camera so both palms cup cheeks cleanly!
          targetX = THREE.MathUtils.lerp(this.catBasePos.x, 0.0, approach);
          targetY = this.catBasePos.y;
          targetZ = THREE.MathUtils.lerp(this.catBasePos.z, 0.04, approach);
          targetRotY = THREE.MathUtils.lerp(1.5, 0.62, approach);
        }
      } else if (isPushing) {
        // Cat steps organically closer as item slides right while keeping her cute 3/4 face visible!
        const desiredCatX = THREE.MathUtils.clamp(itemLeftFaceX - 0.165, -0.145, -0.025);
        targetX = desiredCatX + strokeContact * 0.012;
        targetRotY = 1.64;
      }

      const k = Math.min(1, dt * 10);
      this.cat.root.position.x += (targetX - this.cat.root.position.x) * k;
      this.cat.root.position.y += (targetY - this.cat.root.position.y) * k;
      this.cat.root.position.z += (targetZ - this.cat.root.position.z) * k;
      this.cat.root.rotation.y += (targetRotY - this.cat.root.rotation.y) * k;

      // Hide desk contact shadow completely whenever cat is lifted off the table (zero floating dark smudge on shirt!)
      this.cat.setGrounded(this.cat.root.position.y <= TABLE_Y + 0.015);

      // Exact paw reach gap from cat root to item's left surface (converted to raw model space)
      const worldGap = Math.max(0.01, itemLeftFaceX - (this.cat.root.position.x + 0.142));
      const reachTarget = THREE.MathUtils.clamp(worldGap * 1.45, 0.015, 0.09);

      this.cat.update(
        dt,
        catMode,
        {
          itemProgress: snap.itemProgress,
          strokeContact,
          strokeWindup,
          reachTarget,
          peekOverEdge: Math.min(1, this.peekOverEdgeTimer / 0.35),
          itemHeaviness: itemMeta.heaviness,
        },
        {
          active: petActive,
          style: this.pettingStyle,
          intensity: this.petIntensity,
          phase: this.petPhase,
          struggleKick: this.struggleBoost,
          dangle: this.pettingStyle === 'belly_huff' ? approach : 0,
        }
      );
    }

    const owner = this.activeOwner;
    if (owner) {
      const turnAmt = owner.getTurnAmount();
      // During over-shoulder LOOK, swivel chair + owner root smoothly so they glare DEAD-ON at the cat (04-lick-paw.png)!
      const chairGlareSwivel = isCaught ? 0 : -turnAmt * 0.92;
      const isFemale = owner === this.femaleOwner;
      const seatLiftY = isFemale ? -0.045 : 0;
      const standY = isFemale ? -0.17 : -0.22;

      let targetOx = this.ownerBasePos.x;
      let targetOy = this.ownerBasePos.y + seatLiftY;
      let targetOz = this.ownerBasePos.z;
      let targetOrot = Math.PI + chairGlareSwivel;

      if (isCaught) {
        if (this.pettingStyle === 'belly_huff') {
          targetOx = THREE.MathUtils.lerp(this.ownerBasePos.x, 0.06, approach);
          targetOy = THREE.MathUtils.lerp(this.ownerBasePos.y + seatLiftY, standY, approach);
          targetOz = THREE.MathUtils.lerp(this.ownerBasePos.z, -0.54, approach);
          targetOrot = THREE.MathUtils.lerp(Math.PI, 0.06, approach);
        } else {
          targetOx = THREE.MathUtils.lerp(this.ownerBasePos.x, 0.0, approach);
          targetOy = THREE.MathUtils.lerp(this.ownerBasePos.y + seatLiftY, standY, approach);
          targetOz = THREE.MathUtils.lerp(this.ownerBasePos.z, -0.5, approach);
          targetOrot = THREE.MathUtils.lerp(Math.PI, 0, approach);
        }
      }

      const k = Math.min(1, dt * 8.5);
      owner.root.position.x += (targetOx - owner.root.position.x) * k;
      owner.root.position.y += (targetOy - owner.root.position.y) * k;
      owner.root.position.z += (targetOz - owner.root.position.z) * k;
      owner.root.rotation.y += (targetOrot - owner.root.rotation.y) * k;

      // Smoothly swivel chair with owner during glare, and roll chair cleanly aside when owner stands up (ZERO clipping!)
      if (this.chairGroup) {
        const chairTargetX = isCaught ? THREE.MathUtils.lerp(0.08, -0.58, approach) : 0.08;
        const chairTargetZ = isCaught ? THREE.MathUtils.lerp(-1.25, -1.52, approach) : -1.25;
        const chairTargetRot = isCaught
          ? THREE.MathUtils.lerp(Math.PI, Math.PI + 1.05, approach)
          : Math.PI + chairGlareSwivel;
        this.chairGroup.position.x += (chairTargetX - this.chairGroup.position.x) * k;
        this.chairGroup.position.z += (chairTargetZ - this.chairGroup.position.z) * k;
        this.chairGroup.rotation.y += (chairTargetRot - this.chairGroup.rotation.y) * k;
      }

      // Update owner bones AFTER root position/rotation are updated so 2-bone IK has zero 1-frame lag!
      this.catOriginTmp.copy(this.cat ? this.cat.root.position : this.catBasePos);
      owner.update(dt, snap, {
        active: petActive,
        approach,
        style: this.pettingStyle,
        intensity: this.petIntensity,
        phase: this.petPhase,
        catWorldPos: this.catOriginTmp,
      });
    }
  }

  private animateCurrentItem(dt: number, snap: EngineSnapshot): void {
    if (!this.currentItemMesh) return;

    this.currentItemDropAnim = Math.min(1, this.currentItemDropAnim + dt * 5.6);
    const t = this.currentItemDropAnim;
    const easeOutBack = t < 1 ? 1 + 1.5 * Math.pow(t - 1, 3) + 0.5 * Math.pow(t - 1, 2) : 1;
    this.currentItemMesh.scale.setScalar(Math.max(0.01, easeOutBack));

    // Synchronized visual contact surge + wood-friction micro-shudder so item visibly reacts to each paw shove!
    const p = snap.itemProgress;
    const contactSurge =
      snap.acting && snap.status === 'playing' && p > 0.02 && p < 0.96
        ? (this.currentStrokeContact - 0.35) * 0.008
        : 0;
    const x = ITEM_START_X + (ITEM_EDGE_X - ITEM_START_X) * p + contactSurge;
    const dropY = (1 - t) * 0.085;
    const microLift = this.itemRockImpulse * 0.004;
    this.currentItemMesh.position.set(x, TABLE_Y + dropY + microLift, ITEM_Z);

    if (this.itemContactShadow) {
      const showContact = !QUALITY_PROFILES[this.qualityTier].shadowsEnabled;
      this.itemContactShadow.visible = showContact;
      if (showContact) {
        this.itemContactShadow.position.set(x, TABLE_Y + 0.0014, ITEM_Z);
        const s = 0.78 + t * 0.22;
        this.itemContactShadow.scale.setScalar(s);
      }
    }

    // Dramatic teetering tilt over the right walnut edge + crisp contact impulse rock away from paw!
    const teeterStart = 0.54;
    const pushRockZ = -this.itemRockImpulse * 0.095;
    const pushTwistY =
      snap.acting && snap.status === 'playing'
        ? Math.sin(this.pushStrokePhase * Math.PI * 2) * 0.045 * this.currentStrokeContact
        : 0;
    if (p > teeterStart) {
      const k = (p - teeterStart) / (1 - teeterStart);
      const wobble = Math.sin(this.time * (16 + k * 20)) * (0.04 + k * 0.1);
      this.currentItemMesh.rotation.z =
        -k * 0.38 + pushRockZ * 0.65 + (snap.acting ? wobble : wobble * 0.32);
      this.currentItemMesh.rotation.y += (pushTwistY - this.currentItemMesh.rotation.y) * Math.min(1, dt * 12);
      this.currentItemMesh.position.y += Math.abs(wobble) * 0.015;
    } else if (snap.acting && snap.status === 'playing') {
      this.currentItemMesh.rotation.z += (pushRockZ - this.currentItemMesh.rotation.z) * Math.min(1, dt * 18);
      this.currentItemMesh.rotation.y += (pushTwistY - this.currentItemMesh.rotation.y) * Math.min(1, dt * 14);
    } else {
      this.currentItemMesh.rotation.z *= Math.max(0, 1 - dt * 12);
      this.currentItemMesh.rotation.y *= Math.max(0, 1 - dt * 10);
    }

    const isValuable = snap.currentItem.tier === 'rare' || snap.currentItem.tier === 'jackpot';
    const auraMat = this.rareAuraRing.material as THREE.MeshBasicMaterial;
    if (isValuable) {
      this.rareAuraRing.position.x = x;
      this.rareAuraRing.rotation.z = this.time * 1.8;
      const pulse = 0.92 + Math.sin(this.time * 6) * 0.12;
      this.rareAuraRing.scale.setScalar(
        (snap.currentItem.tier === 'jackpot' ? 1.45 : 1.1) * pulse
      );
      auraMat.color.setHex(snap.currentItem.tier === 'jackpot' ? 0xffcf40 : 0x5cc8ff);
      auraMat.opacity = 0.65;
    } else {
      auraMat.opacity = 0;
    }
  }

  private animatePhysicsFX(dt: number): void {
    this.shatterSystem.step(dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const remain = Math.max(0, 1 - p.life / p.maxLife);
      p.mesh.scale.multiplyScalar(0.96 + remain * 0.04);

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  /**
   * Renders the live bottom-right 3D Floor Crash-Cam PiP directly via WebGL scissor+viewport
   * whenever an item falls & shatters onto the hardwood floor — zero extra WebGL context & never
   * interrupts watching the owner!
   */
  private renderFloorCrashPip(dt: number, snap: EngineSnapshot): void {
    const frameEl = document.getElementById('crash-pip-frame');
    const viewEl = document.getElementById('crash-pip-viewport');
    if (!frameEl || !viewEl) return;

    const showPip =
      QUALITY_PROFILES[this.qualityTier].enableFloorPip &&
      snap.status === 'playing' &&
      (this.time < this.pipActiveUntil || this.shatterSystem.hasActiveDrops());

    if (!showPip) {
      if (frameEl.classList.contains('visible')) {
        frameEl.classList.remove('visible', 'is-impact', 'tier-gold', 'tier-electric');
      }
      return;
    }

    if (!frameEl.classList.contains('visible')) {
      frameEl.classList.add('visible');
    }
    const isImpactFlash = this.time < this.pipImpactFlashUntil;
    frameEl.classList.toggle('is-impact', isImpactFlash);
    frameEl.classList.toggle('tier-gold', isImpactFlash && this.pipLastImpactTier === 'gold');
    frameEl.classList.toggle('tier-electric', isImpactFlash && this.pipLastImpactTier === 'electric');

    const canvasRect = this.renderer.domElement.getBoundingClientRect();
    const viewRect = viewEl.getBoundingClientRect();
    if (viewRect.width < 12 || viewRect.height < 12 || canvasRect.width < 12) return;

    const vx = Math.round(viewRect.left - canvasRect.left);
    const vy = Math.round(canvasRect.bottom - viewRect.bottom);
    const vw = Math.round(viewRect.width);
    const vh = Math.round(viewRect.height);

    // Smoothly track the falling item down into the accumulated wreckage on the hardwood floor
    this.shatterSystem.getCrashCamFocus(this.pipFocusTmp);
    this.pipFocusCurrent.lerp(this.pipFocusTmp, Math.min(1, dt * 11));

    let sx = 0;
    let sy = 0;
    if (this.pipShake > 0.0005) {
      sx = (Math.random() - 0.5) * this.pipShake;
      sy = (Math.random() - 0.5) * this.pipShake;
      this.pipShake *= Math.pow(0.012, dt);
    } else {
      this.pipShake = 0;
    }

    this.pipCamera.aspect = vw / vh;
    this.pipCamera.updateProjectionMatrix();
    this.pipCamera.position.set(
      this.pipFocusCurrent.x + 0.09 + sx,
      0.34 + sy,
      this.pipFocusCurrent.z + 0.56
    );
    this.pipCamera.lookAt(
      this.pipFocusCurrent.x - 0.02,
      this.pipFocusCurrent.y + 0.02,
      this.pipFocusCurrent.z
    );

    // Cull all off-camera / background heavy meshes during the PiP floor pass (cuts PiP draw calls by ~70%!)
    const hiddenForPip: Array<{ obj: THREE.Object3D; prev: boolean }> = [];
    const hideIfVisible = (obj: THREE.Object3D | null | undefined) => {
      if (obj && obj.visible) {
        hiddenForPip.push({ obj, prev: true });
        obj.visible = false;
      }
    };
    hideIfVisible(this.warnChevronGroup);
    hideIfVisible(this.cat?.root);
    hideIfVisible(this.maleOwner?.root);
    hideIfVisible(this.femaleOwner?.root);
    hideIfVisible(this.chairGroup);
    hideIfVisible(this.shelfGroup);
    hideIfVisible(this.lampGroup);
    hideIfVisible(this.girlsRoomProps);
    hideIfVisible(this.studioShelfProps);
    hideIfVisible(this.dustMotes);
    for (const beam of this.godRayMeshes) hideIfVisible(beam);
    for (const grp of this.pipCullStaticGroups) hideIfVisible(grp);

    const prevAutoClear = this.renderer.autoClear;
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
    this.renderer.autoClear = false;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setScissorTest(true);
    this.renderer.setViewport(vx, vy, vw, vh);
    this.renderer.setScissor(vx, vy, vw, vh);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.pipCamera);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, canvasRect.width, canvasRect.height);
    this.renderer.shadowMap.autoUpdate = prevShadowAuto;
    this.renderer.autoClear = prevAutoClear;

    for (const entry of hiddenForPip) {
      entry.obj.visible = entry.prev;
    }
  }

  private animateCameraAndPost(dt: number, snap: EngineSnapshot): void {
    const isCaught = snap.status === 'ended' && snap.endReason === 'caught';
    const targetWarn =
      snap.watcherState === 'tell' || snap.watcherState === 'turning' ? 1 : 0;
    const targetDanger = isCaught ? 1 : snap.watcherState === 'look' ? 0.85 : 0;

    this.warnBlend += (targetWarn - this.warnBlend) * Math.min(1, dt * 10);
    this.dangerBlend += (targetDanger - this.dangerBlend) * Math.min(1, dt * 10);

    this.dangerLight.intensity = this.dangerBlend * 1.45 + this.warnBlend * 0.55;
    this.dangerLight.color.setHex(this.dangerBlend > 0.3 ? 0xff3b30 : 0xffa833);

    this.post?.updateUniforms(this.time, this.warnBlend, this.dangerBlend);

    // Subtle organic handheld camera breathing + dramatic close-up swoop for petting punishment!
    const breathX = Math.sin(this.time * 0.7) * 0.0025;
    const breathY = Math.cos(this.time * 0.55) * 0.002;

    const rawApproach = isCaught ? Math.max(0, Math.min(1, (this.caughtElapsed - 0.36) / 0.42)) : 0;
    const approach = rawApproach * rawApproach * (3 - 2 * rawApproach);
    const petActive = isCaught && this.caughtElapsed >= 0.72;

    let desiredPosX = this.baseCameraPos.x + breathX;
    let desiredPosY = this.baseCameraPos.y + breathY;
    let desiredPosZ =
      this.baseCameraPos.z +
      (isCaught
        ? -0.14
        : snap.watcherState === 'look'
          ? -0.045
          : snap.acting && snap.currentItem.tier === 'jackpot'
            ? -0.035
            : 0);

    let desiredTgtX = this.baseCameraTarget.x;
    let desiredTgtY = isCaught ? this.baseCameraTarget.y + 0.1 : this.baseCameraTarget.y;
    let desiredTgtZ = this.baseCameraTarget.z;

    if (isCaught && approach > 0.001) {
      const isBelly = this.pettingStyle === 'belly_huff';
      // Frame owner's FULL head/expression + BOTH IK hands cupping the cat + cat's face cleanly with banner headroom!
      const closeupPosX = isBelly ? 0.02 : 0.07;
      const closeupPosY = isBelly ? 1.25 : 1.15;
      const closeupPosZ = isBelly ? 0.84 : 0.92;
      const closeupTgtX = isBelly ? -0.01 : 0.0;
      const closeupTgtY = isBelly ? 1.16 : 1.04;
      const closeupTgtZ = isBelly ? -0.28 : -0.14;

      desiredPosX = THREE.MathUtils.lerp(desiredPosX, closeupPosX, approach);
      desiredPosY = THREE.MathUtils.lerp(desiredPosY, closeupPosY, approach);
      desiredPosZ = THREE.MathUtils.lerp(desiredPosZ, closeupPosZ, approach);
      desiredTgtX = THREE.MathUtils.lerp(desiredTgtX, closeupTgtX, approach);
      desiredTgtY = THREE.MathUtils.lerp(desiredTgtY, closeupTgtY, approach);
      desiredTgtZ = THREE.MathUtils.lerp(desiredTgtZ, closeupTgtZ, approach);
    }

    if (!this.camInitialized) {
      this.camPosCurrent.set(desiredPosX, desiredPosY, desiredPosZ);
      this.camTargetCurrent.set(desiredTgtX, desiredTgtY, desiredTgtZ);
      this.camInitialized = true;
    } else {
      const camLerp = Math.min(1, dt * (isCaught ? 7.5 : 10));
      this.camDesiredPosTmp.set(desiredPosX, desiredPosY, desiredPosZ);
      this.camDesiredTgtTmp.set(desiredTgtX, desiredTgtY, desiredTgtZ);
      this.camPosCurrent.lerp(this.camDesiredPosTmp, camLerp);
      this.camTargetCurrent.lerp(this.camDesiredTgtTmp, camLerp);
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.0004) {
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.015, dt);
    } else {
      this.shakeIntensity = 0;
    }
    if (petActive) {
      const petJolt = 0.0035 * Math.min(this.petIntensity, 2.2);
      shakeX += Math.sin(this.petPhase * 1.1) * petJolt;
      shakeY += Math.cos(this.petPhase * 1.4) * petJolt * 0.7;
    }

    this.camera.position.set(
      this.camPosCurrent.x + shakeX,
      this.camPosCurrent.y + shakeY,
      this.camPosCurrent.z
    );
    this.camera.lookAt(this.camTargetCurrent.x, this.camTargetCurrent.y, this.camTargetCurrent.z);

    // Scene 03 iconic glowing amber dual-chevron warning cue (`<<` beside owner's turning ear!)
    const showWarnChevrons =
      snap.status === 'playing' &&
      (snap.watcherState === 'tell' || snap.watcherState === 'turning');
    this.warnChevronGroup.visible = showWarnChevrons;
    const warnOwner = this.activeOwner;
    if (showWarnChevrons && warnOwner) {
      warnOwner.getWarningEarWorldPos(this.warnEarTmp);
      this.warnChevronGroup.position.copy(this.warnEarTmp);
      this.warnChevronGroup.lookAt(this.camera.position);
      const pulse = 0.68 + Math.sin(this.time * 22) * 0.32;
      this.warnChevronMat.opacity = pulse;
      this.warnChevronGroup.scale.setScalar(0.95 + pulse * 0.16);
    } else {
      this.warnChevronMat.opacity = 0;
    }
  }

  private updateCameraForViewport(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;

    if (aspect < 0.78) {
      // Portrait 9:16 framing faithfully matching docs/concept/01-opening.png (full cat + mug + owner + 101!)
      this.camera.fov = 54;
      this.baseCameraPos.set(0.015, 0.995, 0.96);
      this.baseCameraTarget.set(0.01, 0.875, -1.35);
    } else if (aspect < 1.25) {
      this.camera.fov = 45;
      this.baseCameraPos.set(0.025, 1.0, 0.92);
      this.baseCameraTarget.set(0.01, 0.875, -1.35);
    } else {
      // Widescreen 16:9 cinema framing (cat & yellow mug sit 100% cleanly above slim bottom HUD!)
      this.camera.fov = 39;
      this.baseCameraPos.set(0.015, 1.01, 0.93);
      this.baseCameraTarget.set(0.01, 0.855, -1.35);
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.updateCameraForViewport(width, height);
    this.renderer.setSize(width, height);
    this.post?.resize(width, height, this.renderer.getPixelRatio());
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.clearFallingFX();
    this.shatterSystem?.dispose();
    this.dropletGeom.dispose();
    this.espressoMat.dispose();
    this.amberBacklitMat.dispose();
    this.furTuftGeom.dispose();
    for (const m of this.furTuftMats) m.dispose();
    this.heart3DGeom.dispose();
    this.heart3DMat.dispose();
    this.angerArcGeom.dispose();
    this.anger3DMat.dispose();
    if (this.itemContactShadow) {
      this.itemContactShadow.geometry.dispose();
      const mat = this.itemContactShadow.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.loader.dispose();
    this.post?.dispose();
    this.post = null;
    this.renderer.dispose();
    void this.assetsReady;
  }
}
