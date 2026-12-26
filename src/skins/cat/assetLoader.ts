import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

export function resolveAssetUrl(url: string): string {
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = url.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}

export class RealisticAssetLoader {
  private gltfLoader: GLTFLoader;
  private rgbeLoader: RGBELoader;
  private texLoader: THREE.TextureLoader;
  private textureCache = new Map<string, THREE.Texture>();
  private gltfCache = new Map<string, Promise<GLTF>>();

  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    this.rgbeLoader = new RGBELoader();
    this.texLoader = new THREE.TextureLoader();
  }

  async init(): Promise<void> {
    await MeshoptDecoder.ready;
  }

  loadGLB(url: string): Promise<GLTF> {
    const resolved = resolveAssetUrl(url);
    const cached = this.gltfCache.get(resolved);
    if (cached) return cached;
    const p = this.gltfLoader.loadAsync(resolved);
    this.gltfCache.set(resolved, p);
    return p;
  }

  async loadHDRI(url: string, renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
    const hdr = await this.rgbeLoader.loadAsync(resolveAssetUrl(url));
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envTex = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    pmrem.dispose();
    return envTex;
  }

  loadTexture(
    url: string,
    opts?: { srgb?: boolean; repeatX?: number; repeatY?: number; maxAnisotropy?: number }
  ): THREE.Texture {
    const resolved = resolveAssetUrl(url);
    const key = `${resolved}|${opts?.srgb ? 1 : 0}|${opts?.repeatX ?? 1}|${opts?.repeatY ?? 1}`;
    const existing = this.textureCache.get(key);
    if (existing) return existing;

    const tex = this.texLoader.load(resolved);
    tex.colorSpace = opts?.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (opts?.repeatX || opts?.repeatY) {
      tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
    }
    if (opts?.maxAnisotropy) {
      tex.anisotropy = opts.maxAnisotropy;
    }
    this.textureCache.set(key, tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
  }
}

/**
 * Normalizes any loaded GLB/GLTF root so its bounding box height equals targetHeightMeters
 * and its bottom rests cleanly at y = 0 (centered on X and Z).
 */
export function normalizeModelToHeight(
  root: THREE.Object3D,
  targetHeightMeters: number
): THREE.Group {
  const wrapper = new THREE.Group();
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.0001 ? targetHeightMeters / size.y : 1;
  root.scale.multiplyScalar(scale);
  root.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      // Strip KHR_materials_transmission (e.g. tiny glass lens on vintage_camera.glb) so Three.js NEVER
      // triggers a hidden second full-scene transmission render pass + mipmap chain every frame!
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshPhysicalMaterial && m.transmission > 0) {
          m.transmission = 0;
          m.transparent = true;
          m.opacity = 0.42;
          m.roughness = Math.min(m.roughness, 0.12);
          m.needsUpdate = true;
        }
      }
    }
  });
  wrapper.add(root);
  return wrapper;
}
