import * as THREE from 'three';
import { AfterburnerSystem } from '../game/AfterburnerSystem';
import {
  DEFAULT_FLIGHT_TUNING,
  GRAVITY_MS2,
  getAirDensityRatio,
  getLocalSpeedOfSoundMs,
  kmhToMs,
  msToKmh,
  sweepTerrainCollision,
} from '../game/FlightPhysics';
import { sampleTerrainHeight } from '../world/TerrainHeight';

export interface FlightControlInput {
  throttleDelta: number; // -1..1
  throttleTarget?: number | null; // persistent 0..1 target from touch slider
  bankInput: number; // -1 (left) .. +1 (right)
  pitchInput: number; // -1 (nose down) .. +1 (nose up)
  yawInput: number; // -1 (left) .. +1 (right)
  afterburner: boolean;
  airbrake?: boolean;
  wheelBrake?: boolean;
}

export type FlightLifecycleState =
  | 'PARKED'
  | 'STARTING'
  | 'ENGINE_IDLE'
  | 'TAXIING'
  | 'RUNWAY_READY'
  | 'TAKEOFF_ROLL'
  | 'ROTATION'
  | 'AIRBORNE'
  | 'CLIMBING'
  | 'CRUISING'
  | 'APPROACH'
  | 'LANDING'
  | 'TOUCHDOWN'
  | 'BRAKING'
  | 'TAXI_TO_HANGAR'
  | 'SHUTDOWN';

export interface FlightSettings {
  invertPitch: boolean;
  sensitivity: number;
  flightAssist: boolean;
  autoLeveling?: boolean;
  stallAssist?: boolean;
  collisionDetection?: boolean;
  unlimitedBoost?: boolean;
  handling?: 'arcade' | 'advanced';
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
  mach: number;
  speedOfSoundMs: number;
  accelMs2: number;
  altitudeM: number;
  aglM: number;
  headingDeg: number;
  throttlePct: number;
  enginePowerPct: number;
  gLoad: number;
  verticalSpeedMs: number;
  pitchDeg: number;
  rollDeg: number;
  aoaDeg: number;
  terrainWarning: boolean;
  stallWarning: boolean;
  overspeedWarning: boolean;
  crashed: boolean;
  afterburnerActive: boolean;
  afterburnerLevel: number;
  boostEnergy: number;
  boostCooldown: boolean;
  transonicIntensity: number;
  airbrakeActive: boolean;
  groundProximity: number; // 0..1
  gearDeployed: boolean;
  flapsDeployed: boolean;
  landingLights: boolean;
  knifeEdgeActive: boolean;
  onGround: boolean;
  landingGrade: string | null;
  wheelCompression: { nose: number; left: number; right: number };
}

const _forward = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();
const _incEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _hitPos = new THREE.Vector3();

export class FlightModel {
  readonly position = new THREE.Vector3();
  readonly prevPosition = new THREE.Vector3();
  readonly quaternion = new THREE.Quaternion();
  readonly velocity = new THREE.Vector3();
  readonly afterburnerSystem = new AfterburnerSystem();

  speedMs = 148; // ~533 km/h initial cruise
  throttle = 0.68; // 0..1
  effectiveThrottle = 0.68;
  accelMs2 = 0;
  angularVel = new THREE.Vector3(); // pitch, yaw, roll rates (local rad/s)
  gLoad = 1.0;
  verticalSpeedMs = 0;
  aoaDeg = 1.5;
  crashed = false;
  afterburnerActive = false;
  airbrakeActive = false;
  sonicBoomJustTriggered = false;

  // Landing Gear, Flaps, Runway Contact & Suspension (R08 / R09)
  gearDeployed = false;
  flapsDeployed = false;
  landingLights = false;
  onGround = false;
  landingGrade: string | null = null;
  wheelCompression = { nose: 0, left: 0, right: 0 };
  touchdownMainJustFired = false;
  touchdownNoseJustFired = false;
  private noseWasOnGround = false;
  private mainWasOnGround = false;
  private runwayBounceCooldown = 0;

  // Stunt mode tracking
  stunt: StuntProgress = {
    phase: 'approach',
    stars: 0,
    rollAccumDeg: 0,
    loopAccumDeg: 0,
    message: 'Fly into Varna Bay display zone',
  };

  spawnAt(x: number, y: number, z: number, headingDeg: number, speedMs = 148): void {
    this.position.set(x, y, z);
    this.prevPosition.copy(this.position);
    const headingRad = THREE.MathUtils.degToRad(headingDeg);
    this.quaternion.setFromEuler(new THREE.Euler(0.015, -headingRad, 0, 'YXZ'));
    this.speedMs = speedMs;
    this.throttle = 0.68;
    this.effectiveThrottle = 0.68;
    this.accelMs2 = 0;
    this.angularVel.set(0, 0, 0);
    this.gLoad = 1.0;
    this.verticalSpeedMs = 0;
    this.aoaDeg = 1.5;
    this.crashed = false;
    this.afterburnerActive = false;
    this.airbrakeActive = false;
    this.sonicBoomJustTriggered = false;
    this.gearDeployed = false;
    this.flapsDeployed = false;
    this.landingLights = false;
    this.onGround = false;
    this.landingGrade = null;
    this.wheelCompression = { nose: 0, left: 0, right: 0 };
    this.touchdownMainJustFired = false;
    this.touchdownNoseJustFired = false;
    this.noseWasOnGround = false;
    this.mainWasOnGround = false;
    this.runwayBounceCooldown = 0;
    this.afterburnerSystem.reset();
    this.getForward(_forward);
    this.velocity.copy(_forward).multiplyScalar(this.speedMs);
    this.resetStunt();
  }

  spawnOnRunway(): void {
    // Centerline of Vayu Field Runway 14R (rotated -52 deg around waypoint 01: 11200, 35680)
    const cos52 = 0.615661475;
    const sin52 = 0.788010754;
    const localX = -1050;
    const localZ = 115;
    const runwayX = 11200 + localX * cos52 - localZ * sin52;
    const runwayZ = 35680 + localX * sin52 + localZ * cos52;
    const groundY = Math.max(35.0, sampleTerrainHeight(runwayX, runwayZ, true));
    this.spawnAt(runwayX, groundY + 1.65, runwayZ, 142, 0);
    this.throttle = 0.12;
    this.effectiveThrottle = 0.12;
    this.gearDeployed = true;
    this.flapsDeployed = true;
    this.landingLights = true;
    this.onGround = true;
    this.wheelCompression = { nose: 0.45, left: 0.45, right: 0.45 };
    this.noseWasOnGround = true;
    this.mainWasOnGround = true;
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
  computeAutopilotInput(target: THREE.Vector3, desiredSpeedMs = 185): FlightControlInput {
    this.getForward(_forward);
    this.getRight(_right);
    this.getUp(_up);

    _toTarget.subVectors(target, this.position);
    const dist = _toTarget.length();
    if (dist > 1) _toTarget.divideScalar(dist);

    const localX = _toTarget.dot(_right);
    const localY = _toTarget.dot(_up);
    const localZ = _toTarget.dot(_forward);

    const desiredBank = THREE.MathUtils.clamp(-localX * 2.15, -0.95, 0.95);
    const currentRoll = this.getRollRad();
    const bankError = desiredBank - currentRoll;

    const pitchCmd = THREE.MathUtils.clamp(localY * 2.35 + (localZ < 0 ? 0.35 : 0), -0.85, 0.85);
    const bankCmd = THREE.MathUtils.clamp(-bankError * 1.5, -1, 1);
    const yawCmd = THREE.MathUtils.clamp(localX * 0.4, -0.5, 0.5);

    const speedErr = desiredSpeedMs - this.speedMs;
    const throttleDelta = THREE.MathUtils.clamp(speedErr * 0.02, -1, 1);

    return {
      throttleDelta,
      bankInput: bankCmd,
      pitchInput: pitchCmd,
      yawInput: yawCmd,
      afterburner: speedErr > 65,
      airbrake: speedErr < -60,
    };
  }

  /**
   * Fixed-timestep aerodynamic & swept collision step (dt = 1/60s).
   */
  step(dt: number, input: FlightControlInput, settings: FlightSettings, turbulence = 0): void {
    this.prevPosition.copy(this.position);

    if (this.crashed) {
      this.speedMs = Math.max(0, this.speedMs - 65 * dt);
      this.accelMs2 = 0;
      this.afterburnerActive = false;
      this.airbrakeActive = false;
      return;
    }

    const minSpeedMs = this.onGround ? 0 : kmhToMs(DEFAULT_FLIGHT_TUNING.minSpeedKmh); // 0 on runway, 200 km/h airborne
    const stallSpeedMs = kmhToMs(this.flapsDeployed ? 195 : DEFAULT_FLIGHT_TUNING.stallSpeedKmh);
    const maxArcadeMs = kmhToMs(DEFAULT_FLIGHT_TUNING.maxArcadeSpeedKmh); // 500 m/s (1800 km/h)
    this.touchdownMainJustFired = false;
    this.touchdownNoseJustFired = false;
    if (this.runwayBounceCooldown > 0) this.runwayBounceCooldown -= dt;

    // 1. Throttle + Airbrake + Wheel Brake + Afterburner System
    this.airbrakeActive = Boolean(input.airbrake) && !input.afterburner;
    const minThr = this.onGround ? 0.0 : 0.08;
    if (input.throttleTarget !== null && input.throttleTarget !== undefined && !this.airbrakeActive) {
      const targetThr = THREE.MathUtils.clamp(input.throttleTarget, minThr, 1.0);
      this.throttle = THREE.MathUtils.lerp(this.throttle, targetThr, 1 - Math.exp(-5.5 * dt));
    } else {
      const throttleStep = this.airbrakeActive ? -0.55 : input.throttleDelta * 0.48;
      this.throttle = THREE.MathUtils.clamp(this.throttle + throttleStep * dt, minThr, 1.0);
    }
    if (input.afterburner) {
      this.throttle = Math.max(this.throttle, 0.94);
    }

    const speedOfSound = getLocalSpeedOfSoundMs(this.position.y);
    const mach = this.speedMs / speedOfSound;
    const abState = this.afterburnerSystem.update(
      dt,
      input.afterburner,
      this.throttle,
      mach,
      Boolean(settings.unlimitedBoost),
    );
    this.afterburnerActive = abState.active;
    this.sonicBoomJustTriggered = abState.sonicBoomTriggered;

    // Exponential spool-up / spool-down response
    const targetEffectiveThrottle = this.throttle + abState.ignitionLevel * 0.48;
    const spoolRate = this.afterburnerActive ? 4.8 : 3.2;
    this.effectiveThrottle = THREE.MathUtils.lerp(
      this.effectiveThrottle,
      targetEffectiveThrottle,
      1 - Math.exp(-spoolRate * dt),
    );

    // 2. Altitude-dependent handling & speed-dependent turning radius
    const airDensity = getAirDensityRatio(this.position.y);
    const pitchSign = settings.invertPitch ? -1 : 1;
    const sens = THREE.MathUtils.clamp(settings.sensitivity, 0.5, 2.0);
    const speedKmh = msToKmh(this.speedMs);

    // Corner speed peaks around 620-850 km/h; high supersonic speeds widen turning radius naturally
    const lowSpeedAuthority = THREE.MathUtils.clamp((this.speedMs - 38) / 78, 0.36, 1.0);
    const highSpeedStiffness = 1.0 - THREE.MathUtils.clamp((speedKmh - 950) / 1600, 0, 0.42);
    const aeroAuthority = lowSpeedAuthority * highSpeedStiffness * (0.65 + 0.35 * airDensity);

    const isAdvanced = settings.handling === 'advanced';
    const targetPitchRate = input.pitchInput * pitchSign * (isAdvanced ? 1.55 : 1.38) * sens * aeroAuthority;
    const targetRollRate = -input.bankInput * (isAdvanced ? 2.65 : 2.38) * sens * (0.55 + 0.45 * aeroAuthority);
    const bankAngle = this.getRollRad();
    const isKnifeEdge = !this.onGround && this.speedMs > 90 && Math.abs(bankAngle) > 1.22;

    // Bank-to-turn yaw coupling + manual rudder (stabilized in Knife-Edge > 75 deg bank)
    const knifeAtten = isKnifeEdge ? 0.42 : 1.0;
    const bankTurnYaw =
      Math.sin(bankAngle) *
      0.52 *
      THREE.MathUtils.clamp(this.speedMs / 155, 0.35, 1.1) *
      highSpeedStiffness *
      knifeAtten;
    const targetYawRate = -input.yawInput * 0.78 * sens + bankTurnYaw;

    // Auto-level assist + optional Knife-Edge angle stabilization
    let assistRollRate = 0;
    const autoLevel = settings.autoLeveling ?? settings.flightAssist;
    if (autoLevel && !isAdvanced && Math.abs(input.bankInput) < 0.05) {
      if (Math.abs(bankAngle) < 0.65) {
        assistRollRate = -bankAngle * 0.85;
      } else if (isKnifeEdge) {
        const targetKnifeRoll = Math.sign(bankAngle) * (Math.PI * 0.5);
        assistRollRate = (targetKnifeRoll - bankAngle) * 1.15;
      }
    }

    // Stall nose-drop torque if below stall speed (suppressed while rolling on ground)
    const stallRatio = !this.onGround && this.speedMs < stallSpeedMs ? (stallSpeedMs - this.speedMs) / stallSpeedMs : 0;
    const stallNoseDrop = stallRatio > 0 ? -stallRatio * (settings.stallAssist ? 0.25 : 0.62) : 0;

    // Pitch, yaw, roll inertia
    const pitchInertia = 6.8 * dt;
    const yawInertia = 5.4 * dt;
    const rollInertia = 8.4 * dt;
    this.angularVel.x = THREE.MathUtils.lerp(
      this.angularVel.x,
      targetPitchRate + stallNoseDrop,
      Math.min(1, pitchInertia),
    );
    this.angularVel.y = THREE.MathUtils.lerp(this.angularVel.y, targetYawRate, Math.min(1, yawInertia));
    this.angularVel.z = THREE.MathUtils.lerp(
      this.angularVel.z,
      targetRollRate + assistRollRate,
      Math.min(1, rollInertia),
    );

    // Turbulence subtle attitude perturbation
    if (turbulence > 0.01) {
      this.angularVel.z += Math.sin(this.position.x * 0.017) * turbulence * 0.06 * dt;
    }

    _incEuler.set(this.angularVel.x * dt, this.angularVel.y * dt, this.angularVel.z * dt, 'YXZ');
    _rotQuat.setFromEuler(_incEuler);
    this.quaternion.multiply(_rotQuat).normalize();

    // 3. Longitudinal aerodynamics: exponential thrust vs drag vs dive gravity
    this.getForward(_forward);
    this.getUp(_up);

    // Desired speed curve mapped to throttle + afterburner:
    // throttle 0.08 -> ~220 km/h (61 m/s)
    // throttle 0.50 -> ~560 km/h (155 m/s)
    // throttle 0.72 -> ~750 km/h (208 m/s)
    // throttle 1.00 -> ~1,000 km/h (278 m/s)
    // afterburner 1.00 -> ~1,640 km/h (455 m/s) level, up to 1,800 km/h (500 m/s) in dive
    const groundDriveMs = Math.max(0, (this.throttle - 0.14) / 0.86) * 320 + abState.ignitionLevel * 182;
    const baseTargetMs = this.onGround
      ? groundDriveMs
      : 56 + Math.pow(this.throttle, 1.15) * 222 + abState.ignitionLevel * 182;
    const speedGap = baseTargetMs - this.speedMs;

    // Exponential responsiveness on acceleration, controlled deceleration on chop
    const accelResponse = speedGap >= 0 ? (this.afterburnerActive ? 0.56 : 0.44) : 0.34;
    const thrustDrive = speedGap * accelResponse;

    // Induced drag from high-G turns + airbrake + gear/flaps + wheel brake friction
    const inducedDrag = Math.max(0, Math.abs(this.gLoad) - 1.2) * 5.8 + Math.abs(this.angularVel.x) * 16;
    const airbrakeDrag = this.airbrakeActive ? 68 + this.speedMs * 0.14 : 0;
    const gearFlapDrag = (this.gearDeployed ? 11 : 0) + (this.flapsDeployed ? 9 : 0);
    const wheelBrakeDrag = this.onGround && input.wheelBrake ? 48 : 0;
    const rollingFriction = this.onGround ? 3.8 : 0;
    const transonicWaveDrag = mach > 0.94 && mach < 1.06 ? 12 * (1 - Math.abs(mach - 1.0) / 0.06) : 0;
    const gravityAlongNose = -_forward.y * GRAVITY_MS2 * 1.95; // dive speeds up, climb bleeds energy

    const prevSpeed = this.speedMs;
    const netAccel =
      (thrustDrive - inducedDrag - airbrakeDrag - gearFlapDrag - wheelBrakeDrag - rollingFriction - transonicWaveDrag) *
        (0.72 + 0.28 * airDensity) +
      gravityAlongNose;

    this.speedMs = THREE.MathUtils.clamp(this.speedMs + netAccel * dt, minSpeedMs, maxArcadeMs);
    this.accelMs2 = (this.speedMs - prevSpeed) / Math.max(dt, 1e-4);

    // 4. Speed-dependent lift, stall drop & ground-effect cushion
    const liftFactor = THREE.MathUtils.clamp(this.speedMs / 105, 0.35, 1.35) * airDensity;
    const stallDrop = stallRatio * 24;

    _desiredVel.copy(_forward).multiplyScalar(this.speedMs);
    if (isKnifeEdge) {
      // Fuselage side-lift sustains level knife-edge flight cleanly during steep bank
      _desiredVel.y += Math.abs(Math.sin(bankAngle)) * 14.5 * airDensity;
    }
    if (stallRatio > 0 && !this.onGround) {
      _desiredVel.y -= stallDrop;
    }
    if (this.onGround && _desiredVel.y < 0) {
      _desiredVel.y = 0;
    }

    // Ground proximity cushion (< 35m AGL) gently buoys nose slightly
    const quickGroundY = Math.max(0, sampleTerrainHeight(this.position.x, this.position.z, true));
    const quickAgl = this.position.y - quickGroundY;
    if (quickAgl < 35 && this.speedMs > 90 && _forward.y < 0.05) {
      _desiredVel.y += (1 - quickAgl / 35) * 4.5;
    }

    const alignRate = THREE.MathUtils.clamp((3.6 + liftFactor * 1.6) * dt, 0, 1);
    this.velocity.lerp(_desiredVel, alignRate);
    // Keep speed magnitude synced cleanly
    if (this.velocity.lengthSq() > 1) {
      this.velocity.normalize().multiplyScalar(this.speedMs);
    }

    // Advance position
    const prevY = this.position.y;
    this.position.addScaledVector(this.velocity, dt);
    this.verticalSpeedMs = (this.position.y - prevY) / Math.max(dt, 1e-4);

    // Compute G-load & Angle of Attack
    const pitchAccelG = (this.angularVel.x * this.speedMs) / GRAVITY_MS2;
    const bankG = 1 / Math.max(0.32, Math.cos(Math.min(1.25, Math.abs(bankAngle))));
    const targetG = THREE.MathUtils.clamp(bankG + pitchAccelG * 0.72, -3.0, 9.5);
    this.gLoad = THREE.MathUtils.lerp(this.gLoad, targetG, Math.min(1, 9 * dt));

    _velDir.copy(this.velocity).normalize();
    this.aoaDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(_forward.dot(_velDir), -1, 1)));

    // 96x96 km Expanded World boundary (-24 km to +72 km) & altitude ceiling clamp
    const margin = 850;
    const minCoord = -24000 + margin;
    const maxCoord = 72000 - margin;
    if (this.position.x < minCoord) this.position.x = minCoord;
    if (this.position.x > maxCoord) this.position.x = maxCoord;
    if (this.position.z < minCoord) this.position.z = minCoord;
    if (this.position.z > maxCoord) this.position.z = maxCoord;
    if (this.position.y > DEFAULT_FLIGHT_TUNING.maxAltitudeM) {
      this.position.y = DEFAULT_FLIGHT_TUNING.maxAltitudeM;
    }

    // Swept terrain, ocean & Vayu Field runway touchdown / suspension / smoke detection
    const quickTerrainY = Math.max(0, sampleTerrainHeight(this.position.x, this.position.z, true));
    const rdx = this.position.x - 11200;
    const rdz = this.position.z - 35680;
    const rLocalX = rdx * 0.615661475 + rdz * 0.788010754;
    const rLocalZ = -rdx * 0.788010754 + rdz * 0.615661475;
    const onRunwayCorridor =
      Math.abs(rLocalX) <= 1320 &&
      (Math.abs(rLocalZ - 115) <= 45 || Math.abs(rLocalZ + 115) <= 45);
    const gearPadY = (onRunwayCorridor ? Math.max(quickTerrainY, 35.0) : quickTerrainY) + 1.65;
    const sinkRate = -this.verticalSpeedMs;

    if (onRunwayCorridor && this.gearDeployed && this.position.y <= gearPadY + 0.35) {
      if (!this.onGround && this.verticalSpeedMs < -3 && (Math.abs(bankAngle) > 0.48 || sinkRate > 26)) {
        this.landingGrade = sinkRate > 26 ? 'Hard Landing Impact' : 'Wingstrike on Runway';
        this.crashed = true;
      } else if (!this.onGround && sinkRate > 14 && this.runwayBounceCooldown <= 0) {
        // Recoverable hard-landing bounce with oleo absorption (WO-08)
        this.position.y = gearPadY + 0.4;
        this.verticalSpeedMs = Math.min(8.5, sinkRate * 0.36);
        this.speedMs = Math.max(45, this.speedMs * 0.88);
        this.wheelCompression = { nose: 0.35, left: 0.95, right: 0.95 };
        this.touchdownMainJustFired = true;
        this.runwayBounceCooldown = 0.65;
        this.landingGrade = 'Hard Bounce — Flare & Recover';
      } else {
        this.position.y = gearPadY;
        const pitchRad = this.getPitchRad();
        // Lift-off rotation when throttle is up and speed exceeds rotation speed (~215 km/h)
        if (this.speedMs > 60 && pitchRad > 0.06 && !input.wheelBrake) {
          this.onGround = false;
          this.position.y = gearPadY + 0.45;
          this.wheelCompression = { nose: 0, left: 0, right: 0 };
          this.noseWasOnGround = false;
          this.mainWasOnGround = false;
        } else {
          this.onGround = true;
          this.verticalSpeedMs = 0;
          // Separate main vs nose gear compression (nose settles independently when pitch < 0.04)
          const mainContact = true;
          const noseContact = pitchRad < 0.045;
          const impactComp = THREE.MathUtils.clamp(sinkRate / 12, 0.28, 0.95);
          this.wheelCompression.left = mainContact ? THREE.MathUtils.lerp(this.wheelCompression.left, impactComp, 0.35) : 0;
          this.wheelCompression.right = mainContact ? THREE.MathUtils.lerp(this.wheelCompression.right, impactComp, 0.35) : 0;
          this.wheelCompression.nose = noseContact ? THREE.MathUtils.lerp(this.wheelCompression.nose, 0.45, 0.28) : 0;

          if (!this.mainWasOnGround && this.speedMs > 28 && this.runwayBounceCooldown <= 0) {
            this.touchdownMainJustFired = true;
            this.runwayBounceCooldown = 0.6;
            const crabAngle = Math.abs(Math.atan2(_right.dot(this.velocity), _forward.dot(this.velocity)));
            if (crabAngle > 0.28) this.landingGrade = 'Excessive Sideways Drift';
            else if (sinkRate > 10) this.landingGrade = 'Hard Landing';
            else this.landingGrade = 'Smooth Touchdown';
          }
          if (!this.noseWasOnGround && noseContact && this.speedMs > 22) {
            this.touchdownNoseJustFired = true;
          }
          this.mainWasOnGround = mainContact;
          this.noseWasOnGround = noseContact;

          // Keep wings level and damp excessive pitch down on tarmac
          _euler.setFromQuaternion(this.quaternion, 'YXZ');
          _euler.z = THREE.MathUtils.lerp(_euler.z, 0, Math.min(1, 10 * dt));
          _euler.x = THREE.MathUtils.clamp(_euler.x, -0.02, 0.22);
          this.quaternion.setFromEuler(_euler);
          if (this.speedMs < 2) this.speedMs = 0;
        }
      }
    } else {
      this.onGround = false;
      this.wheelCompression.nose = THREE.MathUtils.lerp(this.wheelCompression.nose, 0, 0.2);
      this.wheelCompression.left = THREE.MathUtils.lerp(this.wheelCompression.left, 0, 0.2);
      this.wheelCompression.right = THREE.MathUtils.lerp(this.wheelCompression.right, 0, 0.2);
      this.mainWasOnGround = false;
      this.noseWasOnGround = false;

      if (settings.collisionDetection !== false) {
        const climbingFromRunway = onRunwayCorridor && this.gearDeployed && this.verticalSpeedMs >= -2;
        const clearanceRadius = this.gearDeployed ? 1.25 : 4.5;
        if (!climbingFromRunway) {
          const sweep = sweepTerrainCollision(this.prevPosition, this.position, clearanceRadius, true, _hitPos);
          if (sweep.hit) {
            if (onRunwayCorridor && !this.gearDeployed) {
              this.landingGrade = 'Gear-Up Belly Landing';
            }
            this.position.copy(_hitPos);
            this.crashed = true;
          }
        }
      } else {
        const floorY = quickTerrainY + 12;
        if (this.position.y < floorY) this.position.y = floorY;
      }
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
    const groundY = Math.max(0, sampleTerrainHeight(this.position.x, this.position.z, true));
    const aglM = Math.max(0, this.position.y - groundY);
    const speedKmh = Math.round(msToKmh(this.speedMs));
    const speedOfSoundMs = getLocalSpeedOfSoundMs(this.position.y);
    const mach = Number((this.speedMs / speedOfSoundMs).toFixed(2));
    const groundProximity = THREE.MathUtils.clamp(1 - aglM / 120, 0, 1);

    return {
      speedKmh,
      speedMs: this.speedMs,
      mach,
      speedOfSoundMs,
      accelMs2: Number(this.accelMs2.toFixed(1)),
      altitudeM: Math.round(this.position.y),
      aglM: Math.round(aglM),
      headingDeg: Math.round(this.getHeadingDeg()) % 360,
      throttlePct: Math.round(this.throttle * 100),
      enginePowerPct: Math.round(Math.min(148, this.effectiveThrottle * 100)),
      gLoad: Number(this.gLoad.toFixed(1)),
      verticalSpeedMs: Math.round(this.verticalSpeedMs),
      pitchDeg: Math.round(THREE.MathUtils.radToDeg(this.getPitchRad())),
      rollDeg: Math.round(THREE.MathUtils.radToDeg(this.getRollRad())),
      aoaDeg: Number(this.aoaDeg.toFixed(1)),
      terrainWarning: aglM < 95 && this.verticalSpeedMs < 15,
      stallWarning: speedKmh < 245,
      overspeedWarning: speedKmh > 1740,
      crashed: this.crashed,
      afterburnerActive: this.afterburnerActive,
      afterburnerLevel: this.afterburnerSystem.ignitionLevel,
      boostEnergy: this.afterburnerSystem.energy,
      boostCooldown: this.afterburnerSystem.cooldownActive,
      transonicIntensity: this.afterburnerSystem.transonicIntensity,
      airbrakeActive: this.airbrakeActive,
      groundProximity,
      gearDeployed: this.gearDeployed,
      flapsDeployed: this.flapsDeployed,
      landingLights: this.landingLights,
      knifeEdgeActive: !this.onGround && this.speedMs > 90 && Math.abs(this.getRollRad()) > 1.22,
      onGround: this.onGround,
      landingGrade: this.landingGrade,
      wheelCompression: { ...this.wheelCompression },
    };
  }
}
