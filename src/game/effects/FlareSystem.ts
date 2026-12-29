import * as THREE from 'three';

interface FlareParticle {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  isSmoke: boolean;
  size: number;
}

const MAX_FLARES = 96;
const _tmpCol = new THREE.Color();

export type FlarePackId = 'flare-amber-std' | 'flare-cyan-plasma' | 'flare-tricolour-aero';

/**
 * Player-triggered countermeasure flare salvo system (KeyF / Touch FLARE).
 * Emits bright glowing dual flares with gravity arc, smoke trail puffs,
 * natural falloff, and supports unlocked Store flare color packs.
 */
export class FlareSystem {
  readonly group = new THREE.Group();
  private readonly coreInst: THREE.InstancedMesh;
  private readonly smokeInst: THREE.InstancedMesh;
  private readonly particles: FlareParticle[] = [];
  private readonly dummy = new THREE.Object3D();
  private coreCursor = 0;
  private smokeCursor = 0;
  private cooldownSec = 0;

  constructor() {
    const coreGeo = new THREE.SphereGeometry(0.82, 10, 10);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.99,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coreInst = new THREE.InstancedMesh(coreGeo, coreMat, MAX_FLARES);
    this.coreInst.frustumCulled = false;

    const smokeGeo = new THREE.SphereGeometry(0.24, 7, 7);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    this.smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_FLARES);
    this.smokeInst.frustumCulled = false;

    for (let i = 0; i < MAX_FLARES * 2; i += 1) {
      this.particles.push({
        active: false,
        age: 0,
        life: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0xffcc66),
        isSmoke: i >= MAX_FLARES,
        size: 1,
      });
    }

    for (let i = 0; i < MAX_FLARES; i += 1) {
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.coreInst.setMatrixAt(i, this.dummy.matrix);
      this.coreInst.setColorAt(i, _tmpCol.setHex(0xffcc66));
      this.smokeInst.setMatrixAt(i, this.dummy.matrix);
      this.smokeInst.setColorAt(i, _tmpCol.setHex(0xe2e8f0));
    }
    this.group.add(this.coreInst, this.smokeInst);
  }

  triggerSalvo(
    aircraftPos: THREE.Vector3,
    aircraftVel: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3,
    backDir: THREE.Vector3,
    packId: string = 'flare-amber-std',
  ): boolean {
    if (this.cooldownSec > 0) return false;
    this.cooldownSec = 0.65;

    const palette: number[] =
      packId === 'flare-cyan-plasma'
        ? [0x55e6ff, 0x38bdf8, 0xe0f2fe]
        : packId === 'flare-tricolour-aero'
          ? [0xff9933, 0xf8fafc, 0x22c55e]
          : [0xffd166, 0xff9f1c, 0xfff3b0];

    // Eject 3 pairs (left/right ventral dispensers)
    for (let pair = 0; pair < 3; pair += 1) {
      for (const side of [-1, 1]) {
        const idx = this.coreCursor;
        this.coreCursor = (this.coreCursor + 1) % MAX_FLARES;
        const p = this.particles[idx];
        p.active = true;
        p.age = 0;
        p.life = 1.9 + pair * 0.25;
        p.pos
          .copy(aircraftPos)
          .addScaledVector(backDir, 3.2 + pair * 1.1)
          .addScaledVector(rightDir, side * 1.1)
          .addScaledVector(upDir, -0.8);
        p.vel
          .copy(aircraftVel)
          .multiplyScalar(0.55)
          .addScaledVector(rightDir, side * (16 + pair * 5))
          .addScaledVector(upDir, -(10 + pair * 3))
          .addScaledVector(backDir, 12);
        p.color.setHex(palette[(pair + (side > 0 ? 1 : 0)) % palette.length]);
        p.size = 1.25;
      }
    }
    return true;
  }

  private emitSmoke(pos: THREE.Vector3, color: THREE.Color): void {
    const idx = MAX_FLARES + this.smokeCursor;
    this.smokeCursor = (this.smokeCursor + 1) % MAX_FLARES;
    const p = this.particles[idx];
    p.active = true;
    p.age = 0;
    p.life = 1.1;
    p.pos.copy(pos);
    p.vel.set((Math.random() - 0.5) * 2.4, 1.5, (Math.random() - 0.5) * 2.4);
    p.color.copy(color).lerp(_tmpCol.setHex(0xdbeafe), 0.7);
    p.size = 0.85;
  }

  update(dt: number, enabled = true): void {
    if (this.cooldownSec > 0) this.cooldownSec = Math.max(0, this.cooldownSec - dt);
    this.group.visible = enabled;
    if (!enabled) return;

    for (let i = 0; i < MAX_FLARES * 2; i += 1) {
      const p = this.particles[i];
      const isCore = i < MAX_FLARES;
      const inst = isCore ? this.coreInst : this.smokeInst;
      const localIdx = isCore ? i : i - MAX_FLARES;

      if (!p.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        inst.setMatrixAt(localIdx, this.dummy.matrix);
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        inst.setMatrixAt(localIdx, this.dummy.matrix);
        continue;
      }

      if (isCore) {
        p.vel.y -= 9.8 * dt;
        p.vel.multiplyScalar(Math.exp(-dt * 1.1));
        if (Math.random() < Math.min(1, dt * 18) && p.age < p.life * 0.75) {
          this.emitSmoke(p.pos, p.color);
        }
      } else {
        p.vel.multiplyScalar(Math.exp(-dt * 1.8));
      }

      p.pos.addScaledVector(p.vel, dt);
      const t = p.age / p.life;
      const scale = isCore
        ? p.size * (1.35 - t * 0.95) * (0.88 + 0.16 * Math.sin(p.age * 42))
        : p.size * (0.5 + t * 1.45) * (1.0 - t * 0.72);

      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(Math.max(0.001, scale));
      this.dummy.updateMatrix();
      inst.setMatrixAt(localIdx, this.dummy.matrix);
      inst.setColorAt(localIdx, p.color);
    }

    this.coreInst.instanceMatrix.needsUpdate = true;
    if (this.coreInst.instanceColor) this.coreInst.instanceColor.needsUpdate = true;
    this.smokeInst.instanceMatrix.needsUpdate = true;
    if (this.smokeInst.instanceColor) this.smokeInst.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.coreInst.geometry.dispose();
    (this.coreInst.material as THREE.Material).dispose();
    this.smokeInst.geometry.dispose();
    (this.smokeInst.material as THREE.Material).dispose();
  }
}
