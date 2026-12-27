import * as THREE from 'three';
import type { CameraModeId } from '../data/worldData';
import type { VayuJet } from '../world/VayuJet';

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();

function pseudoNoise(t: number, seed: number): number {
  const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export class CameraRig {
  mode: CameraModeId = 'chase';
  baseFov = 58;
  private fovPunch = 0;
  private trauma = 0;
  private time = 0;

  // Smoothed chase state
  private readonly smoothedPos = new THREE.Vector3();
  private readonly smoothedLook = new THREE.Vector3();
  private initialized = false;

  // Fly-by station
  private readonly flyByAnchor = new THREE.Vector3();
  private flyByInitialized = false;

  // Free orbit angles
  orbitYaw = 0.45;
  orbitPitch = 0.24;
  orbitDistance = 36;

  // Cinematic auto timer
  private autoTimer = 0;
  private autoIndex = 0;
  private readonly autoCycle: CameraModeId[] = ['chase', 'side-tracking', 'wing-mount', 'fly-by'];

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  setMode(mode: CameraModeId): void {
    this.mode = mode;
    if (mode === 'fly-by') this.flyByInitialized = false;
    if (mode === 'cinematic-auto') {
      this.autoTimer = 0;
      this.autoIndex = 0;
      this.flyByInitialized = false;
    }
  }

  addOrbitDrag(dx: number, dy: number): void {
    this.orbitYaw -= dx * 0.0065;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0055, -0.7, 1.25);
  }

  addOrbitZoom(deltaY: number): void {
    this.orbitDistance = THREE.MathUtils.clamp(this.orbitDistance + deltaY * 0.03, 18, 95);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  snapToJet(jet: VayuJet, jetPos: THREE.Vector3, jetQuat: THREE.Quaternion): void {
    _forward.set(0, 0, -1).applyQuaternion(jetQuat);
    _up.set(0, 1, 0).applyQuaternion(jetQuat);
    this.smoothedPos.copy(jetPos).addScaledVector(_forward, -25).addScaledVector(_up, 5.4);
    this.smoothedLook.copy(jetPos).addScaledVector(_forward, 48).addScaledVector(_up, 1.2);
    this.camera.position.copy(this.smoothedPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.smoothedLook);
    this.initialized = true;
    this.flyByInitialized = false;
    void jet;
  }

  update(
    delta: number,
    jet: VayuJet,
    jetPos: THREE.Vector3,
    jetQuat: THREE.Quaternion,
    afterburner: boolean,
    options: {
      shakeEnabled: boolean;
      fixedBoostFov: boolean;
      reducedMotion: boolean;
    },
  ): void {
    this.time += delta;
    this.trauma = Math.max(0, this.trauma - 1.5 * delta);

    let effectiveMode = this.mode;
    if (this.mode === 'cinematic-auto') {
      this.autoTimer += delta;
      if (this.autoTimer > 7.5) {
        this.autoTimer = 0;
        this.autoIndex = (this.autoIndex + 1) % this.autoCycle.length;
        if (this.autoCycle[this.autoIndex] === 'fly-by') this.flyByInitialized = false;
      }
      effectiveMode = this.autoCycle[this.autoIndex];
    }

    _forward.set(0, 0, -1).applyQuaternion(jetQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(jetQuat).normalize();
    _right.set(1, 0, 0).applyQuaternion(jetQuat).normalize();

    if (!this.initialized) {
      this.snapToJet(jet, jetPos, jetQuat);
    }

    if (effectiveMode === 'chase') {
      const desiredPos = _pos
        .copy(jetPos)
        .addScaledVector(_forward, -25)
        .addScaledVector(_up, 5.4);
      const desiredLook = _target
        .copy(jetPos)
        .addScaledVector(_forward, 48)
        .addScaledVector(_up, 1.2);
      const lerpAlpha = 1 - Math.exp(-delta * 8.5);
      this.smoothedPos.lerp(desiredPos, lerpAlpha);
      this.smoothedLook.lerp(desiredLook, lerpAlpha);
      this.camera.position.copy(this.smoothedPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.smoothedLook);
    } else if (effectiveMode === 'cockpit') {
      jet.group.updateWorldMatrix(true, false);
      jet.cockpitMount.getWorldPosition(this.camera.position);
      this.camera.up.copy(_up);
      _target.copy(this.camera.position).addScaledVector(_forward, 120);
      this.camera.lookAt(_target);
    } else if (effectiveMode === 'side-tracking') {
      const desiredPos = _pos
        .copy(jetPos)
        .addScaledVector(_right, 28)
        .addScaledVector(_up, 4.5)
        .addScaledVector(_forward, -6);
      this.smoothedPos.lerp(desiredPos, 1 - Math.exp(-delta * 9));
      this.camera.position.copy(this.smoothedPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(jetPos);
    } else if (effectiveMode === 'wing-mount') {
      jet.group.updateWorldMatrix(true, false);
      jet.wingMount.getWorldPosition(this.camera.position);
      this.camera.up.copy(_up);
      _target.copy(jetPos).addScaledVector(_forward, 26).addScaledVector(_right, -1.5);
      this.camera.lookAt(_target);
    } else if (effectiveMode === 'front-view') {
      const desiredPos = _pos
        .copy(jetPos)
        .addScaledVector(_forward, 26)
        .addScaledVector(_up, 3.8)
        .addScaledVector(_right, 5);
      this.smoothedPos.lerp(desiredPos, 1 - Math.exp(-delta * 10));
      this.camera.position.copy(this.smoothedPos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(jetPos);
    } else if (effectiveMode === 'fly-by') {
      const distToAnchor = this.camera.position.distanceTo(jetPos);
      if (!this.flyByInitialized || distToAnchor > 900) {
        this.flyByAnchor
          .copy(jetPos)
          .addScaledVector(_forward, 560)
          .addScaledVector(_right, 62)
          .add(new THREE.Vector3(0, 18, 0));
        this.flyByInitialized = true;
      }
      this.camera.position.copy(this.flyByAnchor);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(jetPos);
    } else if (effectiveMode === 'free-orbit') {
      const cx = Math.cos(this.orbitPitch) * Math.sin(this.orbitYaw) * this.orbitDistance;
      const cy = Math.sin(this.orbitPitch) * this.orbitDistance;
      const cz = Math.cos(this.orbitPitch) * Math.cos(this.orbitYaw) * this.orbitDistance;
      this.camera.position.set(jetPos.x + cx, jetPos.y + cy, jetPos.z + cz);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(jetPos);
    }

    // Trauma + subtle engine vibration shake
    if (options.shakeEnabled && !options.reducedMotion && this.trauma > 0.005) {
      const shake = this.trauma * this.trauma;
      const freq = this.time * 36;
      this.camera.position.x += 0.9 * shake * pseudoNoise(freq, 1);
      this.camera.position.y += 0.9 * shake * pseudoNoise(freq, 2);
      this.camera.rotation.z += 0.05 * shake * pseudoNoise(freq, 3);
    }

    // Afterburner FOV punch
    const targetPunch = !options.fixedBoostFov && afterburner ? 8.0 : 0.0;
    this.fovPunch = THREE.MathUtils.lerp(this.fovPunch, targetPunch, 1 - Math.exp(-delta * 5));
    const nextFov = this.baseFov + this.fovPunch;
    if (Math.abs(this.camera.fov - nextFov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }
}
