import * as THREE from 'three';

const POOL_SIZE = 72;

interface SmokePuff {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size: number;
}

/**
 * Pooled wheel touchdown tire smoke puffs emitted behind individual landing wheels
 * during initial high-slip runway contact (per Visual Guide R09).
 */
export class LandingSmoke {
  readonly mesh: THREE.InstancedMesh;
  private readonly geo: THREE.SphereGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly puffs: SmokePuff[] = [];
  private readonly dummy = new THREE.Object3D();
  private cursor = 0;

  constructor() {
    this.geo = new THREE.SphereGeometry(0.65, 8, 8);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, POOL_SIZE);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_SIZE; i += 1) {
      this.puffs.push({
        active: false,
        age: 0,
        life: 1.0,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        size: 1,
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  emitTouchdownBurst(
    wheelWorldPos: THREE.Vector3,
    aircraftBackwardDir: THREE.Vector3,
    speedMs: number,
    count = 3,
  ): void {
    for (let i = 0; i < count; i += 1) {
      const p = this.puffs[this.cursor];
      this.cursor = (this.cursor + 1) % POOL_SIZE;
      p.active = true;
      p.age = 0;
      p.life = 0.75 + Math.random() * 0.55;
      p.pos.copy(wheelWorldPos);
      p.pos.y += 0.22;
      p.vel
        .copy(aircraftBackwardDir)
        .multiplyScalar(Math.min(28, speedMs * 0.22))
        .add(new THREE.Vector3((Math.random() - 0.5) * 4, 1.8 + Math.random() * 2.2, (Math.random() - 0.5) * 4));
      p.size = 0.8 + Math.random() * 0.7;
    }
  }

  update(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const p = this.puffs[i];
      if (!p.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      anyActive = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.exp(-dt * 2.6));
      const t = p.age / p.life;
      const s = p.size * (0.7 + t * 2.8) * (1 - t * 0.45);
      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.visible = anyActive;
    if (anyActive) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
