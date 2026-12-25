import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RealisticAssetLoader, normalizeModelToHeight } from './assetLoader';
import { RealisticCatController } from './catController';
import { createRealisticYellowMug } from './mugFactory';
import { RealisticOwnerController } from './ownerController';
import { createMonitorScreenTexture, createTaipeiSkylineTexture } from './proceduralMaps';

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

export class Scene01Studio {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private loader = new RealisticAssetLoader();

  private cat: RealisticCatController | null = null;
  private owner: RealisticOwnerController | null = null;
  private mug: THREE.Group | null = null;
  private mugBasePos = new THREE.Vector3(0.165, TABLE_Y, 0.19);

  private qualityTier: QualityTier;
  private isPushing = false;
  private pushProgress = 0;
  private paused = false;
  private ready = false;
  private disposed = false;

  // Performance telemetry (accurate full-frame drawCalls & triangles via autoReset=false)
  private frameCount = 0;
  private fpsSampleStart = performance.now();
  private lastFrameTs = performance.now();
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

    this.camera = new THREE.PerspectiveCamera(53, width / height, 0.04, 30);
    this.updateCameraForViewport(width, height);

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

    this.setupLights();
    this.buildStudioArchitecture();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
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

  setPushing(pushing: boolean): void {
    this.isPushing = pushing;
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight('#ffd2a2', '#223436', 0.62);
    this.scene.add(hemi);

    // Golden-hour Taipei sunset streaming through the left wooden Venetian blinds!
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

    // Warm sunset rim-light kissing the back of the orange cat's ears & fur without blowing out the face
    const catRim = new THREE.SpotLight('#ff9f4a', 1.15, 2.8, Math.PI / 5, 0.72, 1.6);
    catRim.position.set(-0.78, 1.16, -0.05);
    catRim.target.position.set(-0.12, 0.84, 0.14);
    this.scene.add(catRim);
    this.scene.add(catRim.target);

    // Soft ambient fill on the cat's face so amber eyes & nose stay readable
    const faceFill = new THREE.PointLight('#ffe0be', 0.22, 1.2, 2.0);
    faceFill.position.set(0.08, 0.96, 0.48);
    this.scene.add(faceFill);

    // Warm architect desk lamp pool near the left window desk
    const lampLight = new THREE.PointLight('#ffbb5c', 1.55, 2.6, 1.8);
    lampLight.position.set(-0.32, 1.18, -1.45);
    this.scene.add(lampLight);

    // Subtle cool cyan monitor glow on the owner
    const monitorGlow = new THREE.PointLight('#7bb5e8', 0.65, 1.8, 2.0);
    monitorGlow.position.set(0.08, 1.12, -1.65);
    this.scene.add(monitorGlow);

    // Warm moon-lamp glow inside the right teal bookshelf
    const moonLight = new THREE.PointLight('#ffbf69', 0.85, 1.4, 2.0);
    moonLight.position.set(0.68, 1.46, -1.85);
    this.scene.add(moonLight);
  }

  private buildStudioArchitecture(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const walnutDiff = this.loader.loadTexture('/assets/textures/walnut/diff.jpg', {
      srgb: true,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutNor = this.loader.loadTexture('/assets/textures/walnut/nor_gl.jpg', {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      maxAnisotropy: maxAniso,
    });
    const walnutRough = this.loader.loadTexture('/assets/textures/walnut/rough.jpg', {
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

    // 1. Foreground Walnut Desk with crisp right drop-off edge clearly visible below the yellow mug!
    const fgDeskGroup = new THREE.Group();
    const fgTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.048, 0.88), walnutMat);
    fgTop.position.set(-0.345, TABLE_Y - 0.024, 0.16);
    fgTop.castShadow = true;
    fgTop.receiveShadow = true;
    fgDeskGroup.add(fgTop);

    const legMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.65 });
    const fgLeg = new THREE.Mesh(new THREE.BoxGeometry(0.055, TABLE_Y - 0.04, 0.055), legMat);
    fgLeg.position.set(0.155, (TABLE_Y - 0.04) / 2, 0.46);
    fgDeskGroup.add(fgLeg);
    this.scene.add(fgDeskGroup);

    // 2. Background Computer Desk for Owner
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

    // 4. Left Window Wall with InstancedMesh 3D Wooden Venetian Blinds & Taipei 101 Sunset Skyline!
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

    // Batched InstancedMesh Venetian blinds (1 draw call instead of 34!) angled so Taipei 101 reads clearly
    const slatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8e5c34'),
      roughness: 0.52,
      metalness: 0.04,
    });
    const slatCount = 30;
    const slatGeom = new THREE.BoxGeometry(2.14, 0.012, 0.036);
    const blindInstances = new THREE.InstancedMesh(slatGeom, slatMat, slatCount);
    blindInstances.castShadow = true;
    blindInstances.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      dummy.position.set(0, 1.02 + i * 0.062, 0.042);
      dummy.rotation.set(0.14, 0, 0);
      dummy.updateMatrix();
      blindInstances.setMatrixAt(i, dummy.matrix);
    }
    blindInstances.instanceMatrix.needsUpdate = true;
    winGroup.add(blindInstances);

    // Backlit Taipei 101 Sunset Skyline visible right through the wooden blinds
    const skylineTex = createTaipeiSkylineTexture();
    const skyline = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 2.5),
      new THREE.MeshBasicMaterial({ map: skylineTex })
    );
    skyline.position.set(-0.22, 1.85, -0.35);
    winGroup.add(skyline);

    this.scene.add(winGroup);

    // 5. Framed Taipei 101 Sunset Print on Back Wall above Owner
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

    // 6. Ultrawide Dual-Pane Computer Monitor on Back Desk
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
    monitorBody.castShadow = true;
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

    // 7. Glowing Warm Moon Lamp on Right Bookshelf
    const moonLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 20, 16),
      new THREE.MeshStandardMaterial({
        color: '#ffe4ad',
        emissive: new THREE.Color('#ffaa42'),
        emissiveIntensity: 2.2,
        roughness: 0.65,
      })
    );
    moonLamp.position.set(0.7, 1.46, -1.86);
    this.scene.add(moonLamp);

    // 8. Foreground Mustard-Yellow Glazed Ceramic Mug perched on the right table edge
    this.mug = createRealisticYellowMug();
    this.mug.position.copy(this.mugBasePos);
    this.mug.rotation.y = -0.15;
    this.scene.add(this.mug);
  }

  async loadAssets(): Promise<void> {
    await this.loader.init();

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
      this.loader.loadHDRI('/assets/hdri/pine_attic_1k.hdr', this.renderer),
      this.loader.loadGLB('/assets/models/cat_orange.glb'),
      this.loader.loadGLB('/assets/models/owner_olive.glb'),
      this.loader.loadGLB('/assets/models/office_chair_dark.glb'),
      this.loader.loadGLB('/assets/models/bookshelf_teal.glb'),
      this.loader.loadGLB('/assets/models/houseplant_opt.glb'),
      this.loader.loadGLB('/assets/models/eraser_pink.glb'),
      this.loader.loadGLB('/assets/models/desk_lamp.glb'),
      this.loader.loadGLB('/assets/models/vintage_camera.glb'),
      this.loader.loadGLB('/assets/models/books_set.glb'),
    ]);

    if (this.disposed) return;

    this.scene.environment = envMap;
    this.scene.environmentIntensity = 0.72;

    // 1. Hero Rigged Orange Tabby Cat crouched on Foreground-Left walnut table, 3/4 toward camera & mug!
    this.cat = new RealisticCatController(catGltf);
    this.cat.root.position.set(-0.145, TABLE_Y + 0.005, 0.14);
    this.cat.root.rotation.y = Math.PI * 0.34;
    this.scene.add(this.cat.root);

    // 2. Rigged Adult Male Owner seated in chair facing monitor (olive T-shirt, black hair)
    this.owner = new RealisticOwnerController(ownerGltf);
    this.owner.root.position.set(0.08, -0.22, -1.34);
    this.owner.root.rotation.y = Math.PI;
    this.scene.add(this.owner.root);

    // 3. Dark Ergonomic Office Chair behind Owner
    const chair = normalizeModelToHeight(chairGltf.scene, 1.08);
    chair.position.set(0.08, 0.0, -1.24);
    chair.rotation.y = Math.PI;
    this.scene.add(chair);

    const disableShadowCast = (obj: THREE.Object3D) => {
      obj.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
    };

    // 4. Deep Teal Bookshelf on Back-Right Wall (receives shadows without casting extra shadow-pass calls)
    const shelf = normalizeModelToHeight(shelfGltf.scene, 2.3);
    shelf.position.set(0.72, 0.0, -2.0);
    disableShadowCast(shelf);
    this.scene.add(shelf);

    // 5. Poly Haven Vintage SLR Camera + Hardcover Books on Teal Bookshelf
    const cameraProp = normalizeModelToHeight(cameraGltf.scene, 0.11);
    cameraProp.position.set(0.62, 1.06, -1.9);
    cameraProp.rotation.y = -0.22;
    disableShadowCast(cameraProp);
    this.scene.add(cameraProp);

    const booksProp = normalizeModelToHeight(booksGltf.scene, 0.24);
    booksProp.position.set(0.56, 1.38, -1.95);
    disableShadowCast(booksProp);
    this.scene.add(booksProp);

    // 6. Poly Haven Architect Desk Lamp on Left Side of Back Desk
    const lamp = normalizeModelToHeight(lampGltf.scene, 0.56);
    lamp.position.set(-0.42, TABLE_Y, -1.55);
    lamp.rotation.y = 0.78;
    disableShadowCast(lamp);
    this.scene.add(lamp);

    // 7. Potted Houseplant near Left Window Sill
    const plant = normalizeModelToHeight(plantGltf.scene, 0.62);
    plant.position.set(-0.5, TABLE_Y - 0.04, -1.32);
    disableShadowCast(plant);
    this.scene.add(plant);

    // 8. Pink Eraser resting further back on foreground walnut desk
    const eraser = normalizeModelToHeight(eraserGltf.scene, 0.018);
    eraser.position.set(0.075, TABLE_Y, -0.14);
    eraser.rotation.y = 0.28;
    this.scene.add(eraser);

    this.ready = true;
    this.startLoop();
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      requestAnimationFrame(tick);

      if (this.paused) {
        this.lastFrameTs = now;
        return;
      }

      const dtMs = Math.min(60, Math.max(1, now - this.lastFrameTs));
      this.lastFrameTs = now;
      const dtSec = dtMs / 1000;

      this.cat?.update(dtSec, this.isPushing);
      this.owner?.update(dtSec);

      if (this.mug) {
        const target = this.isPushing ? 1 : 0;
        this.pushProgress += (target - this.pushProgress) * Math.min(1, dtSec * 6);
        this.mug.position.x = this.mugBasePos.x + this.pushProgress * 0.042;
        this.mug.rotation.z = -this.pushProgress * 0.14;
      }

      // Reset stats manually once per frame so drawCalls & triangles include the entire 3D pass!
      this.renderer.info.reset();
      if (this.qualityTier === 'low') {
        this.renderer.render(this.scene, this.camera);
      } else {
        this.composer.render();
      }
      this.lastDrawCalls = this.renderer.info.render.calls;
      this.lastTriangles = this.renderer.info.render.triangles;

      this.updateMetrics(now, dtMs);
    };
    requestAnimationFrame(tick);
  }

  private updateMetrics(now: number, dtMs: number): void {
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

  private updateCameraForViewport(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;

    if (aspect < 0.78) {
      // Portrait 9:16 framing closely matching 01-opening.png A-axis close-up!
      this.camera.fov = 54;
      this.camera.position.set(0.04, 0.96, 0.79);
      this.camera.lookAt(0.01, 1.01, -1.35);
    } else {
      this.camera.fov = 42;
      this.camera.position.set(0.04, 0.98, 0.88);
      this.camera.lookAt(0.01, 1.0, -1.35);
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.updateCameraForViewport(width, height);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  private onVisibilityChange = (): void => {
    this.paused = document.hidden;
  };

  dispose(): void {
    this.disposed = true;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver.disconnect();
    this.loader.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
