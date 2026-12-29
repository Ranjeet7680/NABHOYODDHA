import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';
import { sampleTerrainHeight } from './TerrainHeight';

export interface DestructibleTarget {
  id: string;
  mesh: THREE.Mesh;
  baseY: number;
  maxHp: number;
  hp: number;
  state: 'intact' | 'damaged' | 'destroyed';
  collapseProgress: number;
}

/**
 * Staged destructible training targets placed at designated arena/range zones
 * (kept separate from civilian cities). Supports intact -> damaged -> collapsed states
 * and clean reset between matches.
 */
export class DestructibleProps {
  readonly group = new THREE.Group();
  readonly targets: DestructibleTarget[] = [];
  private readonly intactMat: THREE.MeshStandardMaterial;
  private readonly damagedMat: THREE.MeshStandardMaterial;
  private readonly destroyedMat: THREE.MeshStandardMaterial;

  constructor() {
    this.intactMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.5,
      metalness: 0.35,
    });
    this.damagedMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.7,
      metalness: 0.2,
      emissive: new THREE.Color('#ea580c'),
      emissiveIntensity: 0.35,
    });
    this.destroyedMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.95,
      metalness: 0.1,
    });

    const targetCoords: [string, number, number][] = [
      ['range-vikram-1', WAYPOINT_BY_ID['25'].x + 650, WAYPOINT_BY_ID['25'].z - 400],
      ['range-vikram-2', WAYPOINT_BY_ID['25'].x + 950, WAYPOINT_BY_ID['25'].z + 300],
      ['arena-vajra-1', WAYPOINT_BY_ID['34'].x - 420, WAYPOINT_BY_ID['34'].z + 350],
      ['arena-vajra-2', WAYPOINT_BY_ID['34'].x + 480, WAYPOINT_BY_ID['34'].z - 320],
    ];

    const geo = new THREE.BoxGeometry(55, 48, 55);
    for (const [id, x, z] of targetCoords) {
      const y = Math.max(4, sampleTerrainHeight(x, z, true));
      const mesh = new THREE.Mesh(geo, this.intactMat);
      mesh.position.set(x, y + 24, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.targets.push({
        id,
        mesh,
        baseY: y + 24,
        maxHp: 100,
        hp: 100,
        state: 'intact',
        collapseProgress: 0,
      });
    }
  }

  applyDamage(id: string, amount: number): void {
    const t = this.targets.find((item) => item.id === id);
    if (!t || t.state === 'destroyed') return;
    t.hp = Math.max(0, t.hp - amount);
    if (t.hp === 0) {
      t.state = 'destroyed';
      t.mesh.material = this.destroyedMat;
    } else if (t.hp <= 50 && t.state === 'intact') {
      t.state = 'damaged';
      t.mesh.material = this.damagedMat;
    }
  }

  update(dt: number): void {
    for (const t of this.targets) {
      if (t.state === 'destroyed' && t.collapseProgress < 1) {
        t.collapseProgress = Math.min(1, t.collapseProgress + dt * 1.4);
        t.mesh.scale.y = Math.max(0.22, 1 - t.collapseProgress * 0.78);
        t.mesh.position.y = t.baseY - t.collapseProgress * 18;
        t.mesh.rotation.z = t.collapseProgress * 0.14;
      }
    }
  }

  reset(): void {
    for (const t of this.targets) {
      t.hp = t.maxHp;
      t.state = 'intact';
      t.collapseProgress = 0;
      t.mesh.material = this.intactMat;
      t.mesh.scale.set(1, 1, 1);
      t.mesh.position.y = t.baseY;
      t.mesh.rotation.set(0, 0, 0);
    }
  }

  dispose(): void {
    this.targets[0]?.mesh.geometry.dispose();
    this.intactMat.dispose();
    this.damagedMat.dispose();
    this.destroyedMat.dispose();
  }
}
