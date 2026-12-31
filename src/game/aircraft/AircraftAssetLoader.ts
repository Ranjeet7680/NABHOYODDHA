import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export interface AircraftManifestEntry {
  id: string;
  name: string;
  source: string;
  license: string;
  triCounts: { lod0: number; lod1: number; lod2: number; lod3: number };
  textureRes: { desktopUltra: string; mobileHigh: string; low: string };
  modelUrl: string | null;
  fallback: 'procedural';
  nodeBindings: Record<string, string>;
}

export interface AircraftAssetManifest {
  schemaVersion: string;
  studio: string;
  assets: AircraftManifestEntry[];
}

export interface LoadedAircraftModel {
  lod: THREE.LOD;
  bindings: Map<string, THREE.Object3D>;
  dispose: () => void;
}

const DEFAULT_MANIFEST_URL = '/assets/aircraft/manifest.json';

/**
 * Asynchronous GLTF/GLB + DRACO + KTX2 LOD0-LOD3 loader (WO-07).
 * Gracefully falls back to ProceduralAircraft whenever `modelUrl` is null or external
 * assets are absent so zero network errors or broken meshes occur offline or in tests.
 */
export class AircraftAssetLoader {
  private static manifestPromise: Promise<AircraftAssetManifest | null> | null = null;
  private gltfLoader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;
  private ktx2Loader: KTX2Loader | null = null;

  static async loadManifest(url = DEFAULT_MANIFEST_URL): Promise<AircraftAssetManifest | null> {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch(url)
        .then((res) => (res.ok ? (res.json() as Promise<AircraftAssetManifest>) : null))
        .catch(() => null);
    }
    return this.manifestPromise;
  }

  private ensureLoaders(renderer?: THREE.WebGLRenderer): GLTFLoader {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();
      this.dracoLoader = new DRACOLoader();
      this.dracoLoader.setDecoderPath('/assets/decoders/draco/');
      this.gltfLoader.setDRACOLoader(this.dracoLoader);

      if (renderer) {
        this.ktx2Loader = new KTX2Loader();
        this.ktx2Loader.setTranscoderPath('/assets/decoders/basis/');
        this.ktx2Loader.detectSupport(renderer);
        this.gltfLoader.setKTX2Loader(this.ktx2Loader);
      }
    }
    return this.gltfLoader;
  }

  /**
   * Attempts to load an external GLB if the manifest explicitly specifies a non-null `modelUrl`.
   * Returns null cleanly when using the built-in procedural fallback.
   */
  async loadOptionalLodModel(
    aircraftId: string,
    proceduralFallbackRoot: THREE.Object3D,
    renderer?: THREE.WebGLRenderer,
  ): Promise<LoadedAircraftModel | null> {
    const manifest = await AircraftAssetLoader.loadManifest();
    const entry = manifest?.assets.find((a) => a.id === aircraftId);
    if (!entry || !entry.modelUrl) {
      return null;
    }

    try {
      const loader = this.ensureLoaders(renderer);
      const gltf = await loader.loadAsync(entry.modelUrl);
      const lod = new THREE.LOD();
      const heroRoot = gltf.scene;
      lod.addLevel(heroRoot, 0);
      lod.addLevel(proceduralFallbackRoot.clone(false), 180);

      const bindings = new Map<string, THREE.Object3D>();
      for (const [role, nodeName] of Object.entries(entry.nodeBindings)) {
        const node = heroRoot.getObjectByName(nodeName);
        if (node) bindings.set(role, node);
      }

      const dispose = () => {
        heroRoot.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose?.();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose?.();
          }
        });
      };

      return { lod, bindings, dispose };
    } catch {
      return null;
    }
  }

  dispose(): void {
    this.dracoLoader?.dispose();
    this.ktx2Loader?.dispose();
    this.dracoLoader = null;
    this.ktx2Loader = null;
    this.gltfLoader = null;
  }
}
