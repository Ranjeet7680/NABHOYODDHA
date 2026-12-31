import * as THREE from 'three';
import type { CameraModeId } from '../data/worldData';
import { sampleTerrainHeight } from '../world/TerrainHeight';
import { CameraShake, type ShakeInputs } from './CameraShake';
import { DynamicFOV } from './DynamicFOV';

export interface AircraftCameraHost {
  group: THREE.Group;
  cockpitMount: THREE.Object3D;
  wingMount: THREE.Object3D;
}

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _blendedUp = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _desiredQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _pitchQuat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _flyByLift = new THREE.Vector3(0, 16, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _axisX = new THREE.Vector3(1, 0, 0);
const _sweepOrigin = new THREE.Vector3();
const _sweepDir = new THREE.Vector3();

export interface CameraUpdateOptions {
  chaseDistance: number;
  chaseHeight: number;
  smoothing: number;
  horizonStabilization: boolean;
  shakeEnabled: boolean;
  shakeIntensity: number;
  dynamicFovEnabled: boolean;
  fovDamping: number;
  reducedMotion: boolean;
  throttle: number;
  speedMs: number;
  speedKmh: number;
  accelMs2: number;
  gLoad: number;
  aglM: number;
  turbulence: number;
  stallWarning: boolean;
  afterburner: boolean;
  afterburnerLevel: number;
  angularVel: THREE.Vector3;
  jetVelocity: THREE.Vector3;
  obstacleQuery?: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number) => number | null;
}

export class CameraController {
  mode: CameraModeId = 'chase';
  baseFov = 65;

  readonly fovController = new DynamicFOV();
  readonly shakeController = new CameraShake();

  private readonly smoothedPos = new THREE.Vector3();
  private readonly smoothedVel = new THREE.Vector3();
  private readonly smoothedQuat = new THREE.Quaternion();
  private readonly transitionFromPos = new THREE.Vector3();
  private readonly transitionFromQuat = new THREE.Quaternion();
  private transitionAlpha = 1;

  private initialized = false;
  private cameraCutPending = true;

  // Fly-by station
  private readonly flyByAnchor = new THREE.Vector3();
  private flyByInitialized = false;

  // Free orbit & chase free-look angles
  orbitYaw = 0.45;
  orbitPitch = 0.24;
  orbitDistance = 26;
  chaseZoomOffset = 0;
  freeLookYaw = 0;
  freeLookPitch = 0;
  freeLookActive = false;
  private freeLookHoldTimer = 0;
  private boomScale = 1.0;

  // Cinematic auto director timer
  private autoTimer = 0;
  private autoIndex = 0;
  private readonly autoCycle: CameraModeId[] = [
    'chase',
    'close-chase',
    'side-tracking',
    'wing-mount',
    'fly-by',
    'front-view',
  ];

  // Photo mode free camera override
  photoOverride = {
    active: false,
    position: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    roll: 0,
    fov: 50,
  };

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  setMode(mode: CameraModeId): void {
    if (this.mode === mode) return;
    this.transitionFromPos.copy(this.camera.position);
    this.transitionFromQuat.copy(this.camera.quaternion);
    this.transitionAlpha = mode === 'cockpit' || mode === 'fly-by' ? 1 : 0;
    this.mode = mode;
    this.cameraCutPending = true;

    if (mode === 'fly-by') this.flyByInitialized = false;
    if (mode === 'cinematic-auto') {
      this.autoTimer = 0;
      this.autoIndex = 0;
      this.flyByInitialized = false;
    }
  }

  consumeCameraCut(): boolean {
    const cut = this.cameraCutPending;
    this.cameraCutPending = false;
    return cut;
  }

  notifyTeleport(): void {
    this.cameraCutPending = true;
    this.flyByInitialized = false;
  }

  addOrbitDrag(dx: number, dy: number): void {
    if (this.mode === 'free-orbit') {
      this.orbitYaw -= dx * 0.0065;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0055, -0.7, 1.25);
    } else {
      this.freeLookYaw = THREE.MathUtils.clamp(this.freeLookYaw - dx * 0.0065, -2.2, 2.2);
      this.freeLookPitch = THREE.MathUtils.clamp(this.freeLookPitch + dy * 0.0055, -0.75, 0.95);
      this.freeLookHoldTimer = 1.4;
    }
  }

  addOrbitZoom(deltaY: number): void {
    if (this.mode === 'free-orbit') {
      this.orbitDistance = THREE.MathUtils.clamp(this.orbitDistance + deltaY * 0.035, 12, 110);
    } else {
      this.chaseZoomOffset = THREE.MathUtils.clamp(this.chaseZoomOffset + deltaY * 0.014, -5.5, 14.0);
    }
  }

  addTrauma(amount: number): void {
    this.shakeController.addTrauma(amount);
  }

  enterPhotoMode(): void {
    this.photoOverride.active = true;
    this.photoOverride.position.copy(this.camera.position);
    _euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.photoOverride.yaw = _euler.y;
    this.photoOverride.pitch = _euler.x;
    this.photoOverride.roll = _euler.z;
    this.photoOverride.fov = this.camera.fov;
    this.cameraCutPending = true;
  }

  exitPhotoMode(): void {
    this.photoOverride.active = false;
    this.cameraCutPending = true;
  }

  snapToJet(jet: AircraftCameraHost, jetPos: THREE.Vector3, jetQuat: THREE.Quaternion): void {
    _forward.set(0, 0, -1).applyQuaternion(jetQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(jetQuat).normalize();
    this.smoothedPos.copy(jetPos).addScaledVector(_forward, -16.8).addScaledVector(_up, 3.4);
    this.smoothedVel.set(0, 0, 0);
    // Look slightly above aircraft so jet sits comfortably in the lower-central third (~28% screen width)
    _target.copy(jetPos).addScaledVector(_forward, 46).addScaledVector(_up, 2.4);
    _lookMat.lookAt(this.smoothedPos, _target, _worldUp);
    this.smoothedQuat.setFromRotationMatrix(_lookMat);

    this.camera.position.copy(this.smoothedPos);
    this.camera.quaternion.copy(this.smoothedQuat);
    this.initialized = true;
    this.flyByInitialized = false;
    this.transitionAlpha = 1;
    this.cameraCutPending = true;
    this.fovController.reset(this.baseFov);
    this.shakeController.reset();
    void jet;
  }

  update(
    delta: number,
    jet: AircraftCameraHost,
    jetPos: THREE.Vector3,
    jetQuat: THREE.Quaternion,
    options: CameraUpdateOptions,
  ): void {
    if (this.photoOverride.active) {
      this.camera.position.copy(this.photoOverride.position);
      _euler.set(this.photoOverride.pitch, this.photoOverride.yaw, this.photoOverride.roll, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
      if (Math.abs(this.camera.fov - this.photoOverride.fov) > 0.05) {
        this.camera.fov = this.photoOverride.fov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (!this.initialized) {
      this.snapToJet(jet, jetPos, jetQuat);
    }

    let effectiveMode = this.mode;
    if (this.mode === 'cinematic-auto') {
      this.autoTimer += delta;
      if (this.autoTimer > 7.0) {
        this.autoTimer = 0;
        this.autoIndex = (this.autoIndex + 1) % this.autoCycle.length;
        effectiveMode = this.autoCycle[this.autoIndex];
        if (effectiveMode === 'fly-by') this.flyByInitialized = false;
        this.cameraCutPending = true;
      } else {
        effectiveMode = this.autoCycle[this.autoIndex];
      }
    }

    _forward.set(0, 0, -1).applyQuaternion(jetQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(jetQuat).normalize();
    _right.set(1, 0, 0).applyQuaternion(jetQuat).normalize();

    if (options.jetVelocity.lengthSq() > 1) {
      _velDir.copy(options.jetVelocity).normalize();
    } else {
      _velDir.copy(_forward);
    }

    const boostPullback = options.afterburnerLevel * 2.8;
    const speedRatio = THREE.MathUtils.clamp((options.speedKmh - 420) / 1380, 0, 1);

    if (this.freeLookActive) {
      this.freeLookHoldTimer = 1.4;
    } else if (this.freeLookHoldTimer > 0) {
      this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - delta);
    } else {
      const recenter = 1 - Math.exp(-delta * 5.2);
      this.freeLookYaw = THREE.MathUtils.lerp(this.freeLookYaw, 0, recenter);
      this.freeLookPitch = THREE.MathUtils.lerp(this.freeLookPitch, 0, recenter);
    }

    if (effectiveMode === 'chase' || effectiveMode === 'close-chase') {
      const isClose = effectiveMode === 'close-chase';
      const aspectBoost = this.camera.aspect < 1.35 ? 3.5 : 0;
      const baseDist = THREE.MathUtils.clamp(options.chaseDistance + this.chaseZoomOffset + aspectBoost, 10.5, 34);
      const dist = (isClose ? baseDist * 0.72 : baseDist) + boostPullback;
      const height = isClose ? options.chaseHeight * 0.78 : options.chaseHeight;

      // Pitch anticipation: dive shows more ground below; climb reveals sky & clouds above
      const pitchComp = _forward.y;
      const diveHeightBias = pitchComp < 0 ? -pitchComp * 2.0 : -pitchComp * 1.1;

      // Turning anticipation: camera lags & peeks slightly into turn direction without hiding jet
      const turnLead = THREE.MathUtils.clamp(-options.angularVel.z * 1.65, -2.6, 2.6);
      const yawLead = THREE.MathUtils.clamp(-options.angularVel.y * 3.4, -2.8, 2.8);

      if (Math.abs(this.freeLookYaw) > 0.005 || Math.abs(this.freeLookPitch) > 0.005) {
        const flDist = dist;
        const flYaw = this.freeLookYaw;
        const flPitch = this.freeLookPitch;
        _pos
          .copy(jetPos)
          .addScaledVector(_forward, -Math.cos(flPitch) * Math.cos(flYaw) * flDist)
          .addScaledVector(_right, Math.cos(flPitch) * Math.sin(flYaw) * flDist)
          .addScaledVector(_up, height + Math.sin(flPitch) * flDist * 0.75);
      } else {
        _pos
          .copy(jetPos)
          .addScaledVector(_velDir, -dist)
          .addScaledVector(_up, height + diveHeightBias)
          .addScaledVector(_right, turnLead);
      }

      // Obstacle clearance sweep from jet anchor toward desired chase pose (WO-01)
      _sweepOrigin.copy(jetPos).addScaledVector(_up, 1.2);
      _sweepDir.subVectors(_pos, _sweepOrigin);
      const desiredBoomLen = _sweepDir.length();
      let targetBoomScale = 1.0;
      if (desiredBoomLen > 0.5 && options.obstacleQuery) {
        _sweepDir.divideScalar(desiredBoomLen);
        const hitDist = options.obstacleQuery(_sweepOrigin, _sweepDir, desiredBoomLen);
        if (hitDist !== null && hitDist < desiredBoomLen) {
          targetBoomScale = THREE.MathUtils.clamp((hitDist - 0.7) / desiredBoomLen, 0.28, 1.0);
        }
      }
      const boomRate = targetBoomScale < this.boomScale ? 34 : 4.5;
      this.boomScale = THREE.MathUtils.lerp(
        this.boomScale,
        targetBoomScale,
        1 - Math.exp(-delta * boomRate),
      );
      if (this.boomScale < 0.995) {
        _pos.lerpVectors(_sweepOrigin, _pos, this.boomScale);
      }

      // Terrain collision avoidance
      const minGround = Math.max(0, sampleTerrainHeight(_pos.x, _pos.z, true)) + 4.8;
      if (_pos.y < minGround) _pos.y = minGround;

      const springK = (isClose ? 14.0 : options.smoothing) * (1 + speedRatio * 0.65);
      const posAlpha = 1 - Math.exp(-delta * springK);
      this.smoothedPos.lerp(_pos, posAlpha);

      // Target positioned slightly above aircraft nose so jet sits in lower-central screen third
      _target
        .copy(jetPos)
        .addScaledVector(_velDir, Math.abs(this.freeLookYaw) > 0.12 ? 8 : 44 + speedRatio * 18)
        .addScaledVector(_up, Math.abs(this.freeLookYaw) > 0.12 ? 1.2 : 2.35 - pitchComp * 2.2)
        .addScaledVector(_right, yawLead * 0.55);

      // Partial horizon-stabilized up vector (keeps horizon readable while conveying bank)
      const bankFollowWeight = options.horizonStabilization ? 0.24 : 0.72;
      _blendedUp.copy(_worldUp).lerp(_up, bankFollowWeight).normalize();
      if (_blendedUp.lengthSq() < 0.01) _blendedUp.copy(_worldUp);

      _lookMat.lookAt(this.smoothedPos, _target, _blendedUp);
      _desiredQuat.setFromRotationMatrix(_lookMat);

      const rotAlpha = 1 - Math.exp(-delta * (isClose ? 12.0 : 9.2));
      this.smoothedQuat.slerp(_desiredQuat, rotAlpha);

      this.camera.position.copy(this.smoothedPos);
      this.camera.quaternion.copy(this.smoothedQuat);
    } else if (effectiveMode === 'cockpit') {
      jet.group.updateWorldMatrix(true, false);
      jet.cockpitMount.getWorldPosition(this.camera.position);
      if (!options.reducedMotion) {
        const gShift = THREE.MathUtils.clamp((options.gLoad - 1) * 0.012, -0.045, 0.045);
        const latShift = THREE.MathUtils.clamp(-options.angularVel.y * 0.03, -0.035, 0.035);
        const fwdShift = THREE.MathUtils.clamp(-options.accelMs2 * 0.0022, -0.04, 0.04);
        this.camera.position
          .addScaledVector(_up, -gShift)
          .addScaledVector(_right, latShift)
          .addScaledVector(_forward, fwdShift);
      }
      _target
        .copy(this.camera.position)
        .addScaledVector(_forward, Math.cos(this.freeLookYaw) * 140)
        .addScaledVector(_right, Math.sin(this.freeLookYaw) * 140)
        .addScaledVector(_up, Math.sin(this.freeLookPitch) * 110);
      _lookMat.lookAt(this.camera.position, _target, _up);
      this.camera.quaternion.setFromRotationMatrix(_lookMat);
    } else if (effectiveMode === 'side-tracking') {
      _pos
        .copy(jetPos)
        .addScaledVector(_right, 26 + boostPullback * 0.5)
        .addScaledVector(_up, 4.2)
        .addScaledVector(_forward, -5);
      const minGround = Math.max(0, sampleTerrainHeight(_pos.x, _pos.z, true)) + 4.5;
      if (_pos.y < minGround) _pos.y = minGround;

      this.smoothedPos.lerp(_pos, 1 - Math.exp(-delta * 9.5));
      _lookMat.lookAt(this.smoothedPos, jetPos, _worldUp);
      _desiredQuat.setFromRotationMatrix(_lookMat);
      this.smoothedQuat.slerp(_desiredQuat, 1 - Math.exp(-delta * 10));
      this.camera.position.copy(this.smoothedPos);
      this.camera.quaternion.copy(this.smoothedQuat);
    } else if (effectiveMode === 'wing-mount') {
      jet.group.updateWorldMatrix(true, false);
      jet.wingMount.getWorldPosition(this.camera.position);
      _target.copy(jetPos).addScaledVector(_forward, 28).addScaledVector(_right, -1.2);
      _lookMat.lookAt(this.camera.position, _target, _up);
      this.camera.quaternion.setFromRotationMatrix(_lookMat);
    } else if (effectiveMode === 'front-view') {
      _pos
        .copy(jetPos)
        .addScaledVector(_forward, 25 + boostPullback * 0.4)
        .addScaledVector(_up, 3.5)
        .addScaledVector(_right, 5.2);
      const minGround = Math.max(0, sampleTerrainHeight(_pos.x, _pos.z, true)) + 4.5;
      if (_pos.y < minGround) _pos.y = minGround;

      this.smoothedPos.lerp(_pos, 1 - Math.exp(-delta * 10.5));
      _lookMat.lookAt(this.smoothedPos, jetPos, _worldUp);
      _desiredQuat.setFromRotationMatrix(_lookMat);
      this.smoothedQuat.slerp(_desiredQuat, 1 - Math.exp(-delta * 10.5));
      this.camera.position.copy(this.smoothedPos);
      this.camera.quaternion.copy(this.smoothedQuat);
    } else if (effectiveMode === 'fly-by') {
      const distToAnchor = this.camera.position.distanceTo(jetPos);
      if (!this.flyByInitialized || distToAnchor > 1100) {
        const leadDist = Math.max(520, options.speedMs * 2.1);
        this.flyByAnchor
          .copy(jetPos)
          .addScaledVector(_forward, leadDist)
          .addScaledVector(_right, 58)
          .add(_flyByLift);
        const minGround = Math.max(0, sampleTerrainHeight(this.flyByAnchor.x, this.flyByAnchor.z, true)) + 12;
        if (this.flyByAnchor.y < minGround) this.flyByAnchor.y = minGround;
        this.flyByInitialized = true;
        this.cameraCutPending = true;
      }
      this.camera.position.copy(this.flyByAnchor);
      _lookMat.lookAt(this.flyByAnchor, jetPos, _worldUp);
      this.camera.quaternion.setFromRotationMatrix(_lookMat);
    } else if (effectiveMode === 'free-orbit') {
      const cx = Math.cos(this.orbitPitch) * Math.sin(this.orbitYaw) * this.orbitDistance;
      const cy = Math.sin(this.orbitPitch) * this.orbitDistance;
      const cz = Math.cos(this.orbitPitch) * Math.cos(this.orbitYaw) * this.orbitDistance;
      _pos.set(jetPos.x + cx, jetPos.y + cy, jetPos.z + cz);
      if (options.obstacleQuery) {
        _sweepOrigin.copy(jetPos).addScaledVector(_up, 1.2);
        _sweepDir.subVectors(_pos, _sweepOrigin);
        const maxD = _sweepDir.length();
        if (maxD > 0.5) {
          _sweepDir.divideScalar(maxD);
          const hitDist = options.obstacleQuery(_sweepOrigin, _sweepDir, maxD);
          if (hitDist !== null && hitDist < maxD) {
            _pos.copy(_sweepOrigin).addScaledVector(_sweepDir, Math.max(4.5, hitDist - 0.7));
          }
        }
      }
      const minGround = Math.max(0, sampleTerrainHeight(_pos.x, _pos.z, true)) + 4.5;
      if (_pos.y < minGround) _pos.y = minGround;
      this.camera.position.copy(_pos);
      _lookMat.lookAt(_pos, jetPos, _worldUp);
      this.camera.quaternion.setFromRotationMatrix(_lookMat);
    }

    // Smooth camera-mode blend (for non-cut transitions)
    if (this.transitionAlpha < 1) {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + delta * 3.8);
      const t = 1 - Math.pow(1 - this.transitionAlpha, 3);
      this.camera.position.lerpVectors(this.transitionFromPos, this.camera.position, t);
      this.camera.quaternion.slerpQuaternions(this.transitionFromQuat, this.camera.quaternion, t);
    }

    // Coherent layered CameraShake
    const shakeInputs: ShakeInputs = {
      throttle: options.throttle,
      accelMs2: options.accelMs2,
      afterburner: options.afterburner,
      gLoad: options.gLoad,
      turbulence: options.turbulence,
      aglM: options.aglM,
      speedMs: options.speedMs,
      stallWarning: options.stallWarning,
      enabled: options.shakeEnabled,
      reducedMotion: options.reducedMotion,
      intensityMultiplier: options.shakeIntensity,
    };
    this.shakeController.update(delta, shakeInputs);

    if (this.shakeController.offset.lengthSq() > 0) {
      // Apply shake in camera local space so pitch/roll feel authentic
      this.camera.position.addScaledVector(_right, this.shakeController.offset.x);
      this.camera.position.addScaledVector(_up, this.shakeController.offset.y);
      this.camera.position.addScaledVector(_forward, this.shakeController.offset.z);
      _rollQuat.setFromAxisAngle(_axisZ, this.shakeController.rollOffsetRad);
      _pitchQuat.setFromAxisAngle(_axisX, this.shakeController.pitchOffsetRad);
      this.camera.quaternion.multiply(_rollQuat).multiply(_pitchQuat);
    }

    // Dynamic FOV (smooth speed & afterburner expansion)
    const fovAnchor = effectiveMode === 'cockpit' ? this.baseFov + 4 : this.baseFov;
    const nextFov = this.fovController.update(
      delta,
      fovAnchor,
      options.speedKmh,
      options.afterburner,
      options.dynamicFovEnabled && effectiveMode !== 'free-orbit',
      options.fovDamping,
    );
    if (Math.abs(this.camera.fov - nextFov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }
}
