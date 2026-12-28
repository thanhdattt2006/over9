import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyPS1VertexSnap } from '../render/ps1Material';

export interface CustomAssetManifest {
  models: Record<string, string | null>;
  images: Record<string, string | null>;
  audio: Record<string, string | null>;
  video: Record<string, string | null>;
}

export class AssetManager {
  private readonly gltfLoader = new GLTFLoader();
  private readonly modelTemplates = new Map<string, THREE.Object3D>();
  private readonly modelAnimations = new Map<string, THREE.AnimationClip[]>();
  private polyManifest: Record<string, string> = {};
  public customManifest: CustomAssetManifest = {
    models: {},
    images: {},
    audio: {},
    video: {},
  };

  public async init(): Promise<void> {
    const [polyRes, customRes] = await Promise.allSettled([
      fetch('./assets/models/manifest.json').then((r) => (r.ok ? r.json() : {})),
      fetch('./assets/custom/manifest.json').then((r) => (r.ok ? r.json() : null)),
    ]);

    if (polyRes.status === 'fulfilled' && polyRes.value) {
      this.polyManifest = polyRes.value as Record<string, string>;
    }
    if (customRes.status === 'fulfilled' && customRes.value) {
      this.customManifest = {
        models: customRes.value.models ?? {},
        images: customRes.value.images ?? {},
        audio: customRes.value.audio ?? {},
        video: customRes.value.video ?? {},
      };
    }

    // Preload all available Poly Haven GLTF models & any custom user GLB models in parallel
    const loadTasks: Promise<void>[] = [];
    for (const [id, url] of Object.entries(this.polyManifest)) {
      loadTasks.push(this.preloadModel(id, url));
    }
    for (const [slot, url] of Object.entries(this.customManifest.models)) {
      if (url) {
        loadTasks.push(this.preloadModel(`custom_${slot}`, url));
      }
    }
    await Promise.allSettled(loadTasks);
  }

  private async preloadModel(id: string, url: string): Promise<void> {
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const root = gltf.scene;
      let isCharacter = false;
      root.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) isCharacter = true;
      });
      // Convert every loaded mesh material into crisp PS1 retro shading + vertex snapping
      // Characters use PS1 Gouraud smooth shading + NearestFilter photo textures (never flat faceted clay!)
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const converted = mats.map((m) => this.ps1ifyLoadedMaterial(m, isCharacter));
          mesh.material = Array.isArray(mesh.material) ? converted : converted[0];
          // Disable frustum culling on rigged SkinnedMesh characters so close-up bone animations never pop out!
          mesh.frustumCulled = !isCharacter;
        }
      });
      this.modelTemplates.set(id, root);
      if (gltf.animations && gltf.animations.length > 0) {
        this.modelAnimations.set(id, gltf.animations);
      }
    } catch (err) {
      console.warn(`[AssetManager] Could not load model "${id}" from ${url}:`, err);
    }
  }

  private ps1ifyLoadedMaterial(src: THREE.Material, isCharacter = false): THREE.Material {
    const std = src as THREE.MeshStandardMaterial;
    const map = std.map ?? null;
    if (map) {
      map.minFilter = THREE.NearestFilter;
      map.magFilter = THREE.NearestFilter;
      map.generateMipmaps = false;
      map.needsUpdate = true;
    }
    const colorScale = isCharacter && map ? 0.78 : 0.88;
    const lambert = new THREE.MeshLambertMaterial({
      color: std.color ? std.color.clone().multiplyScalar(colorScale) : new THREE.Color(isCharacter ? 0xf2efe8 : 0x9a988e),
      map,
      emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: std.emissiveIntensity ?? 1.0,
      transparent: std.transparent || Boolean(std.alphaMap),
      alphaTest: std.alphaTest > 0 ? std.alphaTest : std.transparent ? 0.35 : 0,
      side: std.side,
      flatShading: !(isCharacter && Boolean(map)),
    });
    return applyPS1VertexSnap(lambert);
  }

  public hasModel(id: string): boolean {
    return this.modelTemplates.has(id);
  }

  public getAnimations(id: string): THREE.AnimationClip[] {
    return this.modelAnimations.get(id) ?? [];
  }

  /**
   * Extracts the first Mesh geometry + PS1 material from a preloaded model (for zero-overhead InstancedMesh!).
   */
  public extractFirstMeshData(
    id: string
  ): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
    const template = this.modelTemplates.get(id);
    if (!template) return null;
    let found: THREE.Mesh | null = null;
    template.traverse((o) => {
      if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
    });
    if (!found) return null;
    const mesh = found as THREE.Mesh;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    return { geometry: mesh.geometry, material: mat };
  }

  /**
   * Clones a preloaded GLTF/GLB model (using SkeletonUtils.clone when rigged so Armature & AnimationMixer work!),
   * normalizes its height in meters, and shifts its base cleanly to y = 0 centered on X/Z.
   */
  public cloneNormalized(id: string, targetHeight: number, subNodeName?: string): THREE.Group | null {
    const template = this.modelTemplates.get(id);
    if (!template) return null;

    let source: THREE.Object3D = template;
    if (subNodeName) {
      const found = template.getObjectByName(subNodeName);
      if (found) source = found;
    }

    let hasSkinned = false;
    source.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) hasSkinned = true;
    });
    const clone = hasSkinned ? cloneSkinned(source) : source.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);

    const wrapper = new THREE.Group();
    wrapper.add(clone);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(0.01, size.y);
    const scale = targetHeight / h;
    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return wrapper;
  }

  public getImageUrl(slot: string, fallbackUrl: string): string {
    return this.customManifest.images[slot] || fallbackUrl;
  }

  public getAudioUrl(slot: string): string | null {
    return this.customManifest.audio[slot] || null;
  }

  public getVideoUrl(slot: string): string | null {
    return this.customManifest.video[slot] || null;
  }
}

/**
 * Loads a generated/custom image with a pure-black background and extracts crisp alpha transparency
 * while downscaling & posterizing to authentic PS1 pixel density.
 */
export function loadBlackKeyedPS1Texture(
  url: string,
  options: {
    size?: number;
    lumaLow?: number;
    lumaHigh?: number;
    darken?: number;
    edgeFade?: boolean;
    clamp?: boolean;
    floodFillExterior?: boolean;
  } = {}
): THREE.CanvasTexture {
  const size = options.size ?? 256;
  const lumaLow = options.lumaLow ?? 14;
  const lumaHigh = options.lumaHigh ?? 42;
  const darken = options.darken ?? 0.92;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (options.clamp !== false) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const scale = Math.min(size / img.width, size / img.height);
    const dw = Math.round(img.width * scale);
    const dh = Math.round(img.height * scale);
    const dx = Math.floor((size - dw) / 2);
    const dy = Math.floor(size - dh);

    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, dx, dy, dw, dh);

    const imgData = ctx.getImageData(0, 0, size, size);
    const d = imgData.data;

    if (options.floodFillExterior) {
      // Flood-fill only exterior black pixels from image border so dark hair/eyes/pants stay 100% solid!
      const bgMask = new Uint8Array(size * size);
      const queue = new Int32Array(size * size);
      let head = 0;
      let tail = 0;

      const trySeed = (px: number, py: number) => {
        const idx = py * size + px;
        if (bgMask[idx]) return;
        const o = idx * 4;
        const maxCh = Math.max(d[o], d[o + 1], d[o + 2]);
        if (d[o + 3] === 0 || maxCh <= lumaLow) {
          bgMask[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < size; x++) {
        trySeed(x, 0);
        trySeed(x, size - 1);
      }
      for (let y = 0; y < size; y++) {
        trySeed(0, y);
        trySeed(size - 1, y);
      }

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % size;
        const cy = (cur - cx) / size;
        if (cx > 0) trySeed(cx - 1, cy);
        if (cx < size - 1) trySeed(cx + 1, cy);
        if (cy > 0) trySeed(cx, cy - 1);
        if (cy < size - 1) trySeed(cx, cy + 1);
      }

      for (let idx = 0; idx < size * size; idx++) {
        const o = idx * 4;
        if (bgMask[idx]) {
          d[o + 3] = 0;
        } else {
          d[o] = Math.min(255, Math.round((d[o] * darken) / 8) * 8);
          d[o + 1] = Math.min(255, Math.round((d[o + 1] * darken) / 8) * 8);
          d[o + 2] = Math.min(255, Math.round((d[o + 2] * darken) / 8) * 8);
        }
      }
    } else {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = (y * size + x) * 4;
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const a = d[i + 3];
          if (a === 0) continue;

          const maxCh = Math.max(r, g, b);
          let alpha = a / 255;
          if (maxCh <= lumaLow) {
            alpha = 0;
          } else if (maxCh < lumaHigh) {
            alpha *= (maxCh - lumaLow) / (lumaHigh - lumaLow);
          }

          if (options.edgeFade) {
            const nx = (x / size) * 2 - 1;
            const ny = (y / size) * 2 - 1;
            const dist = Math.hypot(nx, ny);
            const radial = Math.max(0, Math.min(1, (1.0 - dist) / 0.35));
            alpha *= radial;
          }

          d[i] = Math.min(255, Math.round((r * darken) / 10) * 10);
          d[i + 1] = Math.min(255, Math.round((g * darken) / 10) * 10);
          d[i + 2] = Math.min(255, Math.round((b * darken) / 10) * 10);
          d[i + 3] = Math.round(alpha * 255);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

/**
 * Loads an opaque horror photo texture (like the close-up jumpscare face) with PS1 crunch.
 */
export function loadPS1PhotoTexture(url: string, size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#08080a';
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.drawImage(img, 0, 0, size, size);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}
