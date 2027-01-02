import * as THREE from 'three';
import { EXPANDED_WORLD_SIZE_M, WORLD_OFFSET_M, WORLD_SIZE_M } from '../data/worldData';
import { distanceToRiver, sampleTerrainHeight } from './TerrainHeight';

export interface TerrainChunk {
  key: string;
  cx: number;
  cz: number;
  mesh: THREE.Mesh;
  lod: 'high' | 'low';
}

interface PendingChunkJob {
  key: string;
  cx: number;
  cz: number;
  lod: 'high' | 'low';
  priority: number;
}

const CHUNK_SIZE_M = 12_000;
const MIN_WORLD_M = -WORLD_OFFSET_M; // -24,000 m
const MAX_WORLD_M = MIN_WORLD_M + EXPANDED_WORLD_SIZE_M; // +72,000 m
const FRAME_BUDGET_MS = 2.5;

/**
 * Streams outer-ring 96x96 km terrain chunks around the aircraft with velocity-predicted
 * corridor priority, time-sliced construction, distance-based LOD, and explicit resource cleanup (WO-03).
 */
export class ChunkTerrainStreamer {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<string, TerrainChunk>();
  private readonly buildQueue: PendingChunkJob[] = [];
  private readonly material: THREE.MeshStandardMaterial;
  private lastCenterKey = '';

  constructor(sharedMaterial: THREE.MeshStandardMaterial) {
    this.material = sharedMaterial;
  }

  get activeChunkCount(): number {
    return this.chunks.size;
  }

  private buildChunkGeometry(cx: number, cz: number, lod: 'high' | 'low'): THREE.BufferGeometry {
    const segs = lod === 'high' ? 36 : 16;
    const x0 = cx * CHUNK_SIZE_M;
    const z0 = cz * CHUNK_SIZE_M;
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE_M, CHUNK_SIZE_M, segs, segs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(x0 + CHUNK_SIZE_M / 2, 0, z0 + CHUNK_SIZE_M / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const count = pos.count;
    const colors = new Float32Array(count * 3);

    const cSand = new THREE.Color('#c7a977');
    const cDesert = new THREE.Color('#d29a5e');
    const cMeadow = new THREE.Color('#3b6734');
    const cForest = new THREE.Color('#204228');
    const cRock = new THREE.Color('#5a5f68');
    const cSnow = new THREE.Color('#e2ecf7');
    const cRiver = new THREE.Color('#1f6b7a');
    const cTmp = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = sampleTerrainHeight(x, z, true);
      pos.setY(i, h);

      const dRiver = distanceToRiver(x, z);
      const macro = Math.sin(x * 0.00035) * Math.cos(z * 0.00035) * 0.5 + 0.5;

      if (h < 5.5) {
        cTmp.copy(cSand);
      } else if (dRiver < 340 && h < 210) {
        cTmp.copy(cRiver).lerp(cMeadow, THREE.MathUtils.clamp((dRiver - 150) / 190, 0, 1));
      } else if (x < 0 && z < 32000) {
        cTmp.copy(cDesert).lerp(cRock, THREE.MathUtils.clamp((h - 140) / 360, 0, 0.75) * macro);
      } else if (h < 240) {
        cTmp.copy(cMeadow).lerp(cForest, THREE.MathUtils.clamp((h - 35) / 205, 0, 1));
      } else if (h < 1080) {
        cTmp.copy(cForest).lerp(cRock, THREE.MathUtils.clamp((h - 240) / 460, 0, 1));
      } else {
        cTmp.copy(cRock).lerp(cSnow, THREE.MathUtils.clamp((h - 1080) / 360, 0, 1));
      }

      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Queues needed outer-ring chunks around predicted forward corridor and builds
   * them within a strict per-frame time budget so sudden turns never hitch.
   */
  update(jetX: number, jetZ: number, drawDistanceM = 42_000, velX = 0, velZ = 0): void {
    const leadX = jetX + THREE.MathUtils.clamp(velX * 4.5, -10000, 10000);
    const leadZ = jetZ + THREE.MathUtils.clamp(velZ * 4.5, -10000, 10000);
    const jetCx = Math.floor(leadX / CHUNK_SIZE_M);
    const jetCz = Math.floor(leadZ / CHUNK_SIZE_M);
    const radiusChunks = Math.max(2, Math.min(4, Math.ceil(drawDistanceM / CHUNK_SIZE_M)));
    const centerKey = `${jetCx},${jetCz},${radiusChunks}`;

    if (centerKey !== this.lastCenterKey) {
      this.lastCenterKey = centerKey;
      const needed = new Set<string>();
      this.buildQueue.length = 0;

      const velMag = Math.hypot(velX, velZ);
      const dirX = velMag > 10 ? velX / velMag : 0;
      const dirZ = velMag > 10 ? velZ / velMag : -1;

      for (let dz = -radiusChunks; dz <= radiusChunks; dz += 1) {
        for (let dx = -radiusChunks; dx <= radiusChunks; dx += 1) {
          const cx = jetCx + dx;
          const cz = jetCz + dz;
          const x0 = cx * CHUNK_SIZE_M;
          const z0 = cz * CHUNK_SIZE_M;

          if (x0 < MIN_WORLD_M || x0 >= MAX_WORLD_M || z0 < MIN_WORLD_M || z0 >= MAX_WORLD_M) continue;
          if (x0 >= 0 && x0 < WORLD_SIZE_M && z0 >= 0 && z0 < WORLD_SIZE_M) continue;

          const distChunks = Math.hypot(dx, dz);
          if (distChunks > radiusChunks + 0.5) continue;

          const key = `${cx},${cz}`;
          needed.add(key);
          const lod: 'high' | 'low' = distChunks <= 1.5 ? 'high' : 'low';
          const existing = this.chunks.get(key);

          if (!existing || existing.lod !== lod) {
            const align = dx * dirX + dz * dirZ;
            const priority = distChunks - align * 0.6;
            this.buildQueue.push({ key, cx, cz, lod, priority });
          }
        }
      }

      this.buildQueue.sort((a, b) => a.priority - b.priority);

      for (const [key, chunk] of this.chunks.entries()) {
        if (!needed.has(key)) {
          this.group.remove(chunk.mesh);
          chunk.mesh.geometry.dispose();
          this.chunks.delete(key);
        }
      }
    }

    // Time-sliced chunk build execution (initial sync warms up to 6 chunks on frame 0)
    const startMs = typeof performance !== 'undefined' ? performance.now() : 0;
    const isInitialWarmup = this.chunks.size === 0;
    while (this.buildQueue.length > 0) {
      const job = this.buildQueue.shift()!;
      const existing = this.chunks.get(job.key);
      if (!existing) {
        const geo = this.buildChunkGeometry(job.cx, job.cz, job.lod);
        const mesh = new THREE.Mesh(geo, this.material);
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;
        this.group.add(mesh);
        this.chunks.set(job.key, { key: job.key, cx: job.cx, cz: job.cz, mesh, lod: job.lod });
      } else if (existing.lod !== job.lod) {
        existing.mesh.geometry.dispose();
        existing.mesh.geometry = this.buildChunkGeometry(job.cx, job.cz, job.lod);
        existing.lod = job.lod;
      }

      if (!isInitialWarmup && typeof performance !== 'undefined' && performance.now() - startMs >= FRAME_BUDGET_MS) {
        break;
      }
    }
  }

  dispose(): void {
    this.buildQueue.length = 0;
    for (const chunk of this.chunks.values()) {
      this.group.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    this.chunks.clear();
  }
}
