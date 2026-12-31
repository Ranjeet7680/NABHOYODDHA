import * as THREE from 'three';

export interface ColliderBox {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

const CELL_SIZE = 1000;

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/**
 * Lightweight 2D-hashed AABB spatial index used by CameraController to prevent
 * camera clipping inside buildings, hangars, towers, and fortress geometry.
 */
export class WorldColliderIndex {
  private readonly cells = new Map<string, ColliderBox[]>();
  private readonly seen = new Set<ColliderBox>();
  private count = 0;

  addBox(
    cx: number,
    baseY: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const box: ColliderBox = {
      minX: cx - hw,
      minY: baseY,
      minZ: cz - hd,
      maxX: cx + hw,
      maxY: baseY + height,
      maxZ: cz + hd,
    };
    const x0 = Math.floor(box.minX / CELL_SIZE);
    const x1 = Math.floor(box.maxX / CELL_SIZE);
    const z0 = Math.floor(box.minZ / CELL_SIZE);
    const z1 = Math.floor(box.maxZ / CELL_SIZE);
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        const key = cellKey(x, z);
        let list = this.cells.get(key);
        if (!list) {
          list = [];
          this.cells.set(key, list);
        }
        list.push(box);
      }
    }
    this.count += 1;
  }

  get totalBoxes(): number {
    return this.count;
  }

  clear(): void {
    this.cells.clear();
    this.count = 0;
  }

  /**
   * Sweeps an expanded AABB ray from `origin` along unit `dir` up to `maxDist`.
   * Returns nearest hit distance in [0, maxDist], or null if completely clear.
   */
  sweepRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    pad = 0.65,
  ): number | null {
    if (this.count === 0 || maxDist <= 0.01) return null;

    const endX = origin.x + dir.x * maxDist;
    const endZ = origin.z + dir.z * maxDist;
    const minX = Math.min(origin.x, endX) - pad;
    const maxX = Math.max(origin.x, endX) + pad;
    const minZ = Math.min(origin.z, endZ) - pad;
    const maxZ = Math.max(origin.z, endZ) + pad;

    const cx0 = Math.floor(minX / CELL_SIZE);
    const cx1 = Math.floor(maxX / CELL_SIZE);
    const cz0 = Math.floor(minZ / CELL_SIZE);
    const cz1 = Math.floor(maxZ / CELL_SIZE);

    this.seen.clear();
    let bestT = maxDist;
    let hit = false;

    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const list = this.cells.get(cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 1) {
          const b = list[i];
          if (this.seen.has(b)) continue;
          this.seen.add(b);

          const t1 = (b.minX - pad - origin.x) * invX;
          const t2 = (b.maxX + pad - origin.x) * invX;
          const t3 = (b.minY - pad - origin.y) * invY;
          const t4 = (b.maxY + pad - origin.y) * invY;
          const t5 = (b.minZ - pad - origin.z) * invZ;
          const t6 = (b.maxZ + pad - origin.z) * invZ;

          const tMin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
          const tMax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

          if (tMax < 0 || tMin > tMax || tMin > bestT) continue;
          const candidate = tMin >= 0 ? tMin : 0.25;
          if (candidate < bestT) {
            bestT = candidate;
            hit = true;
          }
        }
      }
    }

    return hit ? bestT : null;
  }
}
