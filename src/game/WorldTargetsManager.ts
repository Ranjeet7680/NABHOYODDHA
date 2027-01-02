import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';

interface PatrolDrone {
  id: string;
  label: string;
  cx: number;
  cz: number;
  alt: number;
  radius: number;
  angularSpeed: number;
  phase: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  pos: THREE.Vector3;
}

interface TracerBolt {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  isMissile: boolean;
  targetIdx: number;
}

export interface LockedTargetHudInfo {
  id: string;
  name: string;
  distanceM: number;
  hpPct: number;
  xPct: number;
  yPct: number;
  onScreen: boolean;
}

export interface TargetUpdateOutcome {
  kills: number;
  hits: number;
  explosionPositions: THREE.Vector3[];
  lockedTarget: LockedTargetHudInfo | null;
}

const MAX_BOLTS = 48;
const _tmpDir = new THREE.Vector3();
const _proj = new THREE.Vector3();

/**
 * Lightweight instanced patrolling Black Vortex Recon Drones around Hot Locations
 * + twin 30mm tracer bursts & lock-on micro-missiles for responsive core combat gameplay.
 */
export class WorldTargetsManager {
  readonly group = new THREE.Group();

  private readonly drones: PatrolDrone[] = [];
  private readonly bolts: TracerBolt[] = [];
  private readonly hullInst: THREE.InstancedMesh;
  private readonly eyeInst: THREE.InstancedMesh;
  private readonly boltInst: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  private fireCooldown = 0;
  private missileCooldown = 0;
  private boltCursor = 0;

  constructor() {
    // Swept stealth drone body merged cleanly from fuselage + wing
    const hullGeo = new THREE.ConeGeometry(8.5, 22, 4);
    hullGeo.rotateX(-Math.PI / 2);
    hullGeo.scale(1.65, 0.38, 1.0);
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x181e29,
      metalness: 0.78,
      roughness: 0.32,
      emissive: 0x3b0d14,
      emissiveIntensity: 0.45,
    });

    const eyeGeo = new THREE.SphereGeometry(2.6, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const boltGeo = new THREE.BoxGeometry(0.9, 0.9, 24);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    const spawnAnchors: { wpId: string; label: string; alt: number; radius: number; speed: number }[] = [
      { wpId: '02', label: 'VORTEX SCOUT-01', alt: 290, radius: 750, speed: 0.24 },
      { wpId: '03', label: 'MAYA INTERCEPTOR-01', alt: 380, radius: 950, speed: -0.22 },
      { wpId: '03', label: 'MAYA INTERCEPTOR-02', alt: 440, radius: 1150, speed: 0.19 },
      { wpId: '04', label: 'VARNA PATROL-01', alt: 310, radius: 850, speed: 0.25 },
      { wpId: '05', label: 'CARRIER RECON-01', alt: 320, radius: 1050, speed: -0.2 },
      { wpId: '06', label: 'BEACON DRONE-01', alt: 300, radius: 820, speed: 0.22 },
      { wpId: '09', label: 'JAL FALLS SENTRY', alt: 420, radius: 780, speed: 0.24 },
      { wpId: '38', label: 'KAALGARH GUARD-01', alt: 360, radius: 900, speed: 0.28 },
      { wpId: '38', label: 'KAALGARH GUARD-02', alt: 420, radius: 1180, speed: -0.24 },
      { wpId: '42', label: 'DAM SENTRY-01', alt: 440, radius: 820, speed: 0.21 },
      { wpId: '43', label: 'SHAKTI DRONE-01', alt: 340, radius: 880, speed: -0.25 },
      { wpId: '43', label: 'SHAKTI DRONE-02', alt: 390, radius: 1020, speed: 0.22 },
      { wpId: '10', label: 'SHAILA PASS DRONE', alt: 780, radius: 850, speed: 0.2 },
      { wpId: '12', label: 'SURYA RIDGE SCOUT', alt: 420, radius: 900, speed: -0.23 },
    ];

    for (let i = 0; i < spawnAnchors.length; i += 1) {
      const a = spawnAnchors[i];
      const wp = WAYPOINT_BY_ID[a.wpId] ?? WAYPOINT_BY_ID['03'];
      const phase = (i * 1.37) % (Math.PI * 2);
      const px = wp.x + Math.cos(phase) * a.radius;
      const pz = wp.z + Math.sin(phase) * a.radius;
      this.drones.push({
        id: `drone-${i}`,
        label: a.label,
        cx: wp.x,
        cz: wp.z,
        alt: a.alt,
        radius: a.radius,
        angularSpeed: a.speed,
        phase,
        hp: 100,
        maxHp: 100,
        alive: true,
        respawnTimer: 0,
        pos: new THREE.Vector3(px, a.alt, pz),
      });
    }

    for (let i = 0; i < MAX_BOLTS; i += 1) {
      this.bolts.push({
        active: false,
        age: 0,
        life: 1.8,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        isMissile: false,
        targetIdx: -1,
      });
    }

    this.hullInst = new THREE.InstancedMesh(hullGeo, hullMat, this.drones.length);
    this.eyeInst = new THREE.InstancedMesh(eyeGeo, eyeMat, this.drones.length);
    this.boltInst = new THREE.InstancedMesh(boltGeo, boltMat, MAX_BOLTS);

    this.hullInst.frustumCulled = false;
    this.eyeInst.frustumCulled = false;
    this.boltInst.frustumCulled = false;

    this.group.add(this.hullInst, this.eyeInst, this.boltInst);
  }

  reset(): void {
    for (let i = 0; i < this.drones.length; i += 1) {
      this.drones[i].hp = this.drones[i].maxHp;
      this.drones[i].alive = true;
      this.drones[i].respawnTimer = 0;
    }
    for (const b of this.bolts) b.active = false;
    this.fireCooldown = 0;
    this.missileCooldown = 0;
  }

  private findLockIndex(jetPos: THREE.Vector3, jetForward: THREE.Vector3): number {
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.drones.length; i += 1) {
      const d = this.drones[i];
      if (!d.alive) continue;
      _tmpDir.subVectors(d.pos, jetPos);
      const dist = _tmpDir.length();
      if (dist > 2800 || dist < 12) continue;
      const cosAng = _tmpDir.dot(jetForward) / dist;
      if (cosAng > 0.92) {
        const weighted = dist * (1.1 - cosAng);
        if (weighted < bestScore) {
          bestScore = weighted;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  }

  fire(jetPos: THREE.Vector3, jetForward: THREE.Vector3, jetQuat: THREE.Quaternion, jetSpeedMs: number): boolean {
    if (this.fireCooldown > 0) return false;
    this.fireCooldown = 0.14;

    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(jetQuat).normalize();
    const boltSpeed = Math.max(680, jetSpeedMs + 560);
    const lockIdx = this.findLockIndex(jetPos, jetForward);

    // Twin wing-root 30mm autocannon tracer bolts
    for (const side of [-1.4, 1.4]) {
      const b = this.bolts[this.boltCursor];
      this.boltCursor = (this.boltCursor + 1) % MAX_BOLTS;
      b.active = true;
      b.age = 0;
      b.life = 1.65;
      b.isMissile = false;
      b.targetIdx = -1;
      b.pos.copy(jetPos).addScaledVector(right, side).addScaledVector(jetForward, 6.5);
      b.vel.copy(jetForward).multiplyScalar(boltSpeed);
    }

    // Guided Astra micro-missile when target locked
    if (lockIdx >= 0 && this.missileCooldown <= 0) {
      this.missileCooldown = 1.6;
      const m = this.bolts[this.boltCursor];
      this.boltCursor = (this.boltCursor + 1) % MAX_BOLTS;
      m.active = true;
      m.age = 0;
      m.life = 3.2;
      m.isMissile = true;
      m.targetIdx = lockIdx;
      m.pos.copy(jetPos).addScaledVector(jetForward, 7.0);
      m.vel.copy(jetForward).multiplyScalar(Math.max(460, jetSpeedMs + 280));
    }

    return true;
  }

  update(
    dt: number,
    elapsed: number,
    jetPos: THREE.Vector3,
    jetForward: THREE.Vector3,
    camera: THREE.Camera,
  ): TargetUpdateOutcome {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.missileCooldown > 0) this.missileCooldown = Math.max(0, this.missileCooldown - dt);

    let kills = 0;
    let hits = 0;
    const explosionPositions: THREE.Vector3[] = [];

    // 1. Update patrolling drones
    for (let i = 0; i < this.drones.length; i += 1) {
      const d = this.drones[i];
      if (!d.alive) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.alive = true;
          d.hp = d.maxHp;
        }
        this.dummy.scale.setScalar(0);
        this.dummy.position.set(0, -5000, 0);
        this.dummy.updateMatrix();
        this.hullInst.setMatrixAt(i, this.dummy.matrix);
        this.eyeInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const ang = d.phase + elapsed * d.angularSpeed;
      const nx = d.cx + Math.cos(ang) * d.radius;
      const nz = d.cz + Math.sin(ang) * d.radius;
      const ny = d.alt + Math.sin(elapsed * 0.9 + d.phase) * 28;
      d.pos.set(nx, ny, nz);

      const tangentAngle = ang + (d.angularSpeed >= 0 ? Math.PI / 2 : -Math.PI / 2);
      this.dummy.position.copy(d.pos);
      this.dummy.rotation.set(0, -tangentAngle, d.angularSpeed >= 0 ? -0.28 : 0.28);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.hullInst.setMatrixAt(i, this.dummy.matrix);

      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.eyeInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.hullInst.instanceMatrix.needsUpdate = true;
    this.eyeInst.instanceMatrix.needsUpdate = true;

    // 2. Advance projectiles & check drone impacts
    for (let i = 0; i < MAX_BOLTS; i += 1) {
      const b = this.bolts[i];
      if (!b.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.position.set(0, -5000, 0);
        this.dummy.updateMatrix();
        this.boltInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      b.age += dt;
      if (b.age >= b.life) {
        b.active = false;
        continue;
      }

      if (b.isMissile && b.targetIdx >= 0) {
        const tgt = this.drones[b.targetIdx];
        if (tgt && tgt.alive) {
          _tmpDir.subVectors(tgt.pos, b.pos).normalize();
          const speed = b.vel.length();
          b.vel.lerp(_tmpDir.multiplyScalar(speed), Math.min(1, dt * 6.5));
        }
      }

      b.pos.addScaledVector(b.vel, dt);

      const hitRadius = b.isMissile ? 44 : 30;
      for (let j = 0; j < this.drones.length; j += 1) {
        const d = this.drones[j];
        if (!d.alive) continue;
        if (b.pos.distanceToSquared(d.pos) <= hitRadius * hitRadius) {
          b.active = false;
          d.hp -= b.isMissile ? 100 : 34;
          hits += 1;
          if (d.hp <= 0) {
            d.alive = false;
            d.respawnTimer = 18;
            kills += 1;
            explosionPositions.push(d.pos.clone());
          }
          break;
        }
      }

      if (!b.active) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.boltInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      this.dummy.position.copy(b.pos);
      _tmpDir.copy(b.pos).add(b.vel);
      this.dummy.lookAt(_tmpDir);
      this.dummy.scale.set(b.isMissile ? 2.2 : 1.0, b.isMissile ? 2.2 : 1.0, b.isMissile ? 1.8 : 1.0);
      this.dummy.updateMatrix();
      this.boltInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.boltInst.instanceMatrix.needsUpdate = true;

    // 3. Project lock-on indicator for HUD
    let lockedTarget: LockedTargetHudInfo | null = null;
    const lockIdx = this.findLockIndex(jetPos, jetForward);
    if (lockIdx >= 0) {
      const d = this.drones[lockIdx];
      _proj.copy(d.pos).project(camera);
      lockedTarget = {
        id: d.id,
        name: d.label,
        distanceM: Math.round(d.pos.distanceTo(jetPos)),
        hpPct: Math.max(0, Math.round((d.hp / d.maxHp) * 100)),
        xPct: (_proj.x * 0.5 + 0.5) * 100,
        yPct: (-_proj.y * 0.5 + 0.5) * 100,
        onScreen: _proj.z > -1 && _proj.z < 1 && Math.abs(_proj.x) <= 0.96 && Math.abs(_proj.y) <= 0.96,
      };
    }

    return { kills, hits, explosionPositions, lockedTarget };
  }

  dispose(): void {
    this.hullInst.geometry.dispose();
    (this.hullInst.material as THREE.Material).dispose();
    this.eyeInst.geometry.dispose();
    (this.eyeInst.material as THREE.Material).dispose();
    this.boltInst.geometry.dispose();
    (this.boltInst.material as THREE.Material).dispose();
  }
}
