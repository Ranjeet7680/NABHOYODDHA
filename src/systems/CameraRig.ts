import * as THREE from 'three';
import { CameraController, type AircraftCameraHost, type CameraUpdateOptions } from '../game/CameraController';
import type { CameraModeId } from '../data/worldData';

/**
 * Facade preserving existing CameraRig API while delegating to spring-damped CameraController.
 */
export class CameraRig {
  readonly controller: CameraController;

  constructor(camera: THREE.PerspectiveCamera) {
    this.controller = new CameraController(camera);
  }

  get mode(): CameraModeId {
    return this.controller.mode;
  }

  get baseFov(): number {
    return this.controller.baseFov;
  }

  set baseFov(v: number) {
    this.controller.baseFov = v;
  }

  get orbitDistance(): number {
    return this.controller.orbitDistance;
  }

  set orbitDistance(v: number) {
    this.controller.orbitDistance = v;
  }

  setMode(mode: CameraModeId): void {
    this.controller.setMode(mode);
  }

  addOrbitDrag(dx: number, dy: number): void {
    this.controller.addOrbitDrag(dx, dy);
  }

  addOrbitZoom(deltaY: number): void {
    this.controller.addOrbitZoom(deltaY);
  }

  addTrauma(amount: number): void {
    this.controller.addTrauma(amount);
  }

  consumeCameraCut(): boolean {
    return this.controller.consumeCameraCut();
  }

  notifyTeleport(): void {
    this.controller.notifyTeleport();
  }

  snapToJet(jet: AircraftCameraHost, jetPos: THREE.Vector3, jetQuat: THREE.Quaternion): void {
    this.controller.snapToJet(jet, jetPos, jetQuat);
  }

  update(
    delta: number,
    jet: AircraftCameraHost,
    jetPos: THREE.Vector3,
    jetQuat: THREE.Quaternion,
    afterburner: boolean,
    options: Partial<CameraUpdateOptions> & {
      shakeEnabled: boolean;
      fixedBoostFov: boolean;
      reducedMotion: boolean;
    },
  ): void {
    this.controller.update(delta, jet, jetPos, jetQuat, {
      chaseDistance: options.chaseDistance ?? 16.8,
      chaseHeight: options.chaseHeight ?? 3.4,
      smoothing: options.smoothing ?? 8.5,
      horizonStabilization: options.horizonStabilization ?? true,
      shakeEnabled: options.shakeEnabled,
      shakeIntensity: options.shakeIntensity ?? 0.9,
      dynamicFovEnabled: options.dynamicFovEnabled ?? !options.fixedBoostFov,
      fovDamping: options.fovDamping ?? 6.5,
      reducedMotion: options.reducedMotion,
      throttle: options.throttle ?? 0.7,
      speedMs: options.speedMs ?? 150,
      speedKmh: options.speedKmh ?? 540,
      accelMs2: options.accelMs2 ?? 0,
      gLoad: options.gLoad ?? 1,
      aglM: options.aglM ?? 250,
      turbulence: options.turbulence ?? 0,
      stallWarning: options.stallWarning ?? false,
      afterburner,
      afterburnerLevel: options.afterburnerLevel ?? (afterburner ? 1 : 0),
      angularVel: options.angularVel ?? new THREE.Vector3(),
      jetVelocity: options.jetVelocity ?? new THREE.Vector3(0, 0, -150),
      obstacleQuery: options.obstacleQuery,
    });
  }
}
