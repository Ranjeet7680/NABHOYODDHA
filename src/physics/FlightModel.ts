import * as THREE from 'three';
import { sampleTerrainHeight } from '../world/TerrainHeight';

export interface FlightControlInput {
  throttleDelta: number; // -1..1
  bankInput: number; // -1 (left) .. +1 (right)
  pitchInput: number; // -1 (nose down) .. +1 (nose up)
  yawInput: number; // -1 (left) .. +1 (right)
  afterburner: boolean;
}

export interface FlightSettings {
  invertPitch: boolean;
  sensitivity: number;
  flightAssist: boolean;
}

export interface StuntProgress {
  phase: 'approach' | 'roll' | 'loop' | 'level-pass' | 'complete';
  stars: number;
  rollAccumDeg: number;
  loopAccumDeg: number;
  message: string;
}

export interface FlightTelemetry {
  speedKmh: number;
  speedMs: number;
  altitudeM: number;
  aglM: number;
  headingDeg: number;
  throttlePct: number;
  gLoad: number;
  verticalSpeedMs: number;
  pitchDeg: number;
  rollDeg: number;
  aoaDeg: number;
  terrainWarning: boolean;
  stallWarning: boolean;
  crashed: boolean;
  afterburnerActive: boolean;
}

const GRAVITY = 9.81;
const MIN_FLY_SPEED = 62; // m/s (~223 km/h)
const STALL_SPEED = 78; // m/s (~280 km/h)
const CRUISE_MAX_SPEED = 245; // m/s (~882 km/h)
const AFTERBURNER_MAX_SPEED = 365; // m/s (~1314 km/h)

const _forward = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class FlightModel {
  readonly position = new THREE.Vector3();
  readonly quaternion = new THREE.Quaternion();
  readonly velocity = new THREE.Vector3();

  speedMs = 148; // ~533 km/h initial cruise
  throttle = 0.68; // 0..1
  angularVel = new THREE.Vector3(); // pitch, yaw, roll rates (local rad/s)
  gLoad = 1.0;
  verticalSpeedMs = 0;
  aoaDeg = 1.5;
  crashed = false;
  afterburnerActive = false;

  // Stunt mode tracking
  stunt: StuntProgress = {
    phase: 'approach',
    stars: 0,
    rollAccumDeg: 0,
    loopAccumDeg: 0,
    message: 'Fly into Varna Bay display zone',
  };

  private prevRollRate = 0;

  spawnAt(x: number, y: number, z: number, headingDeg: number, speedMs = 145): void {
    this.position.set(x, y, z);
    const headingRad = THREE.MathUtils.degToRad(headingDeg);
    // In Three.js, local -Z is forward. Heading 0 = North (-Z), 90 = East (+X), so yaw = -headingRad
    this.quaternion.setFromEuler(new THREE.Euler(0.02, -headingRad, 0, 'YXZ'));
    this.speedMs = speedMs;
    this.throttle = 0.68;
    this.angularVel.set(0, 0, 0);
    this.gLoad = 1.0;
    this.verticalSpeedMs = 0;
    this.aoaDeg = 1.5;
    this.crashed = false;
    this.afterburnerActive = false;
    this.getForward(_forward);
    this.velocity.copy(_forward).multiplyScalar(this.speedMs);
    this.resetStunt();
  }

  resetStunt(): void {
    this.stunt = {
      phase: 'approach',
      stars: 0,
      rollAccumDeg: 0,
      loopAccumDeg: 0,
      message: 'Fly to Varna Bay (04) to begin display',
    };
  }

  getForward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0, -1).applyQuaternion(this.quaternion).normalize();
  }

  getUp(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 1, 0).applyQuaternion(this.quaternion).normalize();
  }

  getRight(out: THREE.Vector3): THREE.Vector3 {
    return out.set(1, 0, 0).applyQuaternion(this.quaternion).normalize();
  }

  /**
   * Computes steering inputs for autopilot toward a target 3D point.
   */
  computeAutopilotInput(target: THREE.Vector3, desiredSpeedMs = 165): FlightControlInput {
    this.getForward(_forward);
    this.getRight(_right);
    this.getUp(_up);

    const toTarget = _rotQuat as unknown as THREE.Vector3;
    const dir = new THREE.Vector3().subVectors(target, this.position);
    const dist = dir.length();
    if (dist > 1) dir.divideScalar(dist);

    // Local direction components
    const localX = dir.dot(_right); // >0 target is right
    const localY = dir.dot(_up); // >0 target is above
    const localZ = dir.dot(_forward); // >0 target is ahead

    // Desired bank angle proportional to lateral error
    const desiredBank = THREE.MathUtils.clamp(localX * 2.1, -0.95, 0.95);
    const currentRoll = this.getRollRad();
    const bankError = desiredBank - currentRoll;

    const pitchCmd = THREE.MathUtils.clamp(localY * 2.4 + (localZ < 0 ? 0.35 : 0), -0.85, 0.85);
    const bankCmd = THREE.MathUtils.clamp(bankError * 1.45, -1, 1);
    const yawCmd = THREE.MathUtils.clamp(localX * 0.4, -0.5, 0.5);

    const speedErr = desiredSpeedMs - this.speedMs;
    const throttleDelta = THREE.MathUtils.clamp(speedErr * 0.018, -1, 1);
    void toTarget;

    return {
      throttleDelta,
      bankInput: bankCmd,
      pitchInput: pitchCmd,
      yawInput: yawCmd,
      afterburner: speedErr > 45,
    };
  }

  step(dt: number, input: FlightControlInput, settings: FlightSettings): void {
    if (this.crashed) {
      this.speedMs = Math.max(0, this.speedMs - 55 * dt);
      return;
    }

    // 1. Throttle & Engine Thrust
    this.throttle = THREE.MathUtils.clamp(this.throttle + input.throttleDelta * 0.42 * dt, 0.08, 1.0);
    this.afterburnerActive = input.afterburner && this.throttle > 0.35;
    const effectiveThrottle = this.afterburnerActive ? 1.38 : this.throttle;

    // 2. Angular rates (Pitch, Roll, Yaw) with aerodynamic authority scaling
    const airAuthority = THREE.MathUtils.clamp(this.speedMs / 115, 0.42, 1.35);
    const pitchSign = settings.invertPitch ? -1 : 1;
    const sens = THREE.MathUtils.clamp(settings.sensitivity, 0.5, 2.0);

    const targetPitchRate = input.pitchInput * pitchSign * 1.32 * sens * airAuthority;
    const targetRollRate = -input.bankInput * 2.35 * sens * airAuthority;
    const bankAngle = this.getRollRad();
    // Natural bank-to-turn yaw coupling + manual rudder
    const bankTurnYaw = Math.sin(bankAngle) * 0.48 * THREE.MathUtils.clamp(this.speedMs / 150, 0.3, 1.1);
    const targetYawRate = -input.yawInput * 0.72 * sens - bankTurnYaw;

    // Gentle auto-level assist when Flight Assist is on and stick is neutral
    let assistRollRate = 0;
    if (settings.flightAssist && Math.abs(input.bankInput) < 0.05 && Math.abs(bankAngle) < 0.55) {
      assistRollRate = -bankAngle * 0.75;
    }

    const response = 6.5 * dt;
    this.angularVel.x = THREE.MathUtils.lerp(this.angularVel.x, targetPitchRate, Math.min(1, response));
    this.angularVel.y = THREE.MathUtils.lerp(this.angularVel.y, targetYawRate, Math.min(1, response));
    this.angularVel.z = THREE.MathUtils.lerp(
      this.angularVel.z,
      targetRollRate + assistRollRate,
      Math.min(1, response * 1.25),
    );

    // Apply local rotation increments
    const dPitch = this.angularVel.x * dt;
    const dYaw = this.angularVel.y * dt;
    const dRoll = this.angularVel.z * dt;
    _rotQuat.setFromEuler(new THREE.Euler(dPitch, dYaw, dRoll, 'YXZ'));
    this.quaternion.multiply(_rotQuat).normalize();

    // 3. Longitudinal aerodynamics: thrust vs drag vs gravity component
    this.getForward(_forward);
    this.getUp(_up);

    const maxTargetSpeed = this.afterburnerActive ? AFTERBURNER_MAX_SPEED : CRUISE_MAX_SPEED;
    const thrustAccel = effectiveThrottle * 58;
    const dragAccel = 0.00058 * this.speedMs * this.speedMs + Math.abs(this.angularVel.x) * 14;
    const gravityAlongNose = -_forward.y * GRAVITY * 1.45; // dive speeds up, climb slows down

    this.speedMs += (thrustAccel - dragAccel + gravityAlongNose) * dt;
    this.speedMs = THREE.MathUtils.clamp(this.speedMs, MIN_FLY_SPEED, maxTargetSpeed + 40);

    // 4. Lift & Stall check
    const stallFactor = this.speedMs < STALL_SPEED ? (STALL_SPEED - this.speedMs) / STALL_SPEED : 0;
    const liftDrop = stallFactor * 18 * dt;

    // Velocity smoothly aligns toward aircraft nose (angle-of-attack lag)
    const desiredVel = _forward.clone().multiplyScalar(this.speedMs);
    if (stallFactor > 0) {
      desiredVel.y -= stallFactor * 28;
    }
    const alignRate = THREE.MathUtils.clamp(4.2 * dt, 0, 1);
    this.velocity.lerp(desiredVel, alignRate);
    this.velocity.y -= liftDrop;

    // Advance position
    const prevY = this.position.y;
    this.position.addScaledVector(this.velocity, dt);
    this.verticalSpeedMs = (this.position.y - prevY) / Math.max(dt, 1e-4);

    // Compute G-load & AoA
    const pitchAccelG = (this.angularVel.x * this.speedMs) / GRAVITY;
    const bankG = 1 / Math.max(0.32, Math.cos(Math.min(1.25, Math.abs(bankAngle))));
    const targetG = THREE.MathUtils.clamp(bankG + pitchAccelG * 0.65, -2.5, 9.0);
    this.gLoad = THREE.MathUtils.lerp(this.gLoad, targetG, Math.min(1, 8 * dt));

    const velDir = this.velocity.clone().normalize();
    this.aoaDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(_forward.dot(velDir), -1, 1)));

    // Track stunt maneuvers if active
    this.prevRollRate = this.angularVel.z;
    void this.prevRollRate;

    // Clamp world boundaries softly (turn inward near 0..48000m border)
    const margin = 900;
    if (this.position.x < margin) this.position.x = margin;
    if (this.position.x > 48000 - margin) this.position.x = 48000 - margin;
    if (this.position.z < margin) this.position.z = margin;
    if (this.position.z > 48000 - margin) this.position.z = 48000 - margin;
    if (this.position.y > 5500) this.position.y = 5500;

    // Terrain & sea floor collision check
    const groundY = Math.max(0, sampleTerrainHeight(this.position.x, this.position.z));
    if (this.position.y <= groundY + 4.5) {
      this.position.y = groundY + 4.5;
      this.crashed = true;
    }
  }

  updateStuntProgress(dt: number, inVarnaBox: boolean, nearFinishRing: boolean): boolean {
    if (this.stunt.phase === 'complete') return false;
    if (this.stunt.phase === 'approach') {
      if (inVarnaBox) {
        this.stunt.phase = 'roll';
        this.stunt.rollAccumDeg = 0;
        this.stunt.message = '01 ROLL — Hold A or D for a full 360° barrel roll';
      }
      return false;
    }

    if (this.stunt.phase === 'roll') {
      const deg = Math.abs(THREE.MathUtils.radToDeg(this.angularVel.z * dt));
      if (deg > 25 * dt) {
        this.stunt.rollAccumDeg += deg;
      } else {
        this.stunt.rollAccumDeg = Math.max(0, this.stunt.rollAccumDeg - 30 * dt);
      }
      if (this.stunt.rollAccumDeg >= 330) {
        this.stunt.stars = Math.max(this.stunt.stars, 1);
        this.stunt.phase = 'loop';
        this.stunt.loopAccumDeg = 0;
        this.stunt.message = '02 LOOP — Hold Nose Up through a full 360° vertical loop';
        return true;
      }
      return false;
    }

    if (this.stunt.phase === 'loop') {
      const pitchDeg = Math.abs(THREE.MathUtils.radToDeg(this.angularVel.x * dt));
      if (pitchDeg > 18 * dt) {
        this.stunt.loopAccumDeg += pitchDeg;
      } else {
        this.stunt.loopAccumDeg = Math.max(0, this.stunt.loopAccumDeg - 20 * dt);
      }
      if (this.stunt.loopAccumDeg >= 320) {
        this.stunt.stars = Math.max(this.stunt.stars, 2);
        this.stunt.phase = 'level-pass';
        this.stunt.message = '03 LEVEL PASS — Cross finish ring with wings level (<18° bank)';
        return true;
      }
      return false;
    }

    if (this.stunt.phase === 'level-pass') {
      const rollDeg = Math.abs(THREE.MathUtils.radToDeg(this.getRollRad()));
      if (nearFinishRing && rollDeg < 18) {
        this.stunt.stars = 3;
        this.stunt.phase = 'complete';
        this.stunt.message = 'Display complete! 3/3 Stars earned at Varna Bay';
        return true;
      }
    }
    return false;
  }

  getHeadingDeg(): number {
    this.getForward(_forward);
    // North = (0, 0, -1), East = (+1, 0, 0)
    const rad = Math.atan2(_forward.x, -_forward.z);
    return (THREE.MathUtils.radToDeg(rad) + 360) % 360;
  }

  getPitchRad(): number {
    _euler.setFromQuaternion(this.quaternion, 'YXZ');
    return _euler.x;
  }

  getRollRad(): number {
    _euler.setFromQuaternion(this.quaternion, 'YXZ');
    return _euler.z;
  }

  getTelemetry(): FlightTelemetry {
    const groundY = Math.max(0, sampleTerrainHeight(this.position.x, this.position.z));
    const aglM = this.position.y - groundY;
    return {
      speedKmh: Math.round(this.speedMs * 3.6),
      speedMs: this.speedMs,
      altitudeM: Math.round(this.position.y),
      aglM: Math.round(aglM),
      headingDeg: Math.round(this.getHeadingDeg()) % 360,
      throttlePct: Math.round(this.throttle * 100),
      gLoad: Number(this.gLoad.toFixed(1)),
      verticalSpeedMs: Math.round(this.verticalSpeedMs),
      pitchDeg: Math.round(THREE.MathUtils.radToDeg(this.getPitchRad())),
      rollDeg: Math.round(THREE.MathUtils.radToDeg(this.getRollRad())),
      aoaDeg: Number(this.aoaDeg.toFixed(1)),
      terrainWarning: aglM < 95 && this.verticalSpeedMs < 15,
      stallWarning: this.speedMs < STALL_SPEED + 6,
      crashed: this.crashed,
      afterburnerActive: this.afterburnerActive,
    };
  }
}
