import * as THREE from 'three';

const ORIGIN_CELL_M = 2048;
const ORIGIN_HYSTERESIS_M = 2400;

/**
 * Quantized Floating-Origin controller (WO-03) keeping GPU vertex/camera transforms
 * within ~[-2400, +2400] meters across the 96x96 km Nila Coast world to prevent
 * float32 vertex jitter and shadow edge shimmer in distant sectors.
 */
export class WorldOriginController {
  readonly offset = new THREE.Vector3();
  private readonly savedCamPos = new THREE.Vector3();
  private appliedToCamera = false;

  reset(): void {
    this.offset.set(0, 0, 0);
    this.appliedToCamera = false;
  }

  /**
   * Updates quantized 2,048m sector origin with hysteresis around aircraft world pos.
   * Returns true if origin cell shifted this frame.
   */
  update(jetWorldPos: THREE.Vector3): boolean {
    const dx = jetWorldPos.x - this.offset.x;
    const dz = jetWorldPos.z - this.offset.z;
    if (Math.abs(dx) <= ORIGIN_HYSTERESIS_M && Math.abs(dz) <= ORIGIN_HYSTERESIS_M) {
      return false;
    }
    const nextOx = Math.round(jetWorldPos.x / ORIGIN_CELL_M) * ORIGIN_CELL_M;
    const nextOz = Math.round(jetWorldPos.z / ORIGIN_CELL_M) * ORIGIN_CELL_M;
    if (nextOx === this.offset.x && nextOz === this.offset.z) return false;
    this.offset.set(nextOx, 0, nextOz);
    return true;
  }

  /** Temporarily shifts scene-space world group and camera into floating-origin local space before render. */
  beginRenderFrame(
    worldGroup: THREE.Group,
    camera: THREE.PerspectiveCamera,
    skyDome?: THREE.Object3D,
  ): void {
    worldGroup.position.set(-this.offset.x, 0, -this.offset.z);
    worldGroup.updateMatrixWorld();
    this.savedCamPos.copy(camera.position);
    camera.position.sub(this.offset);
    camera.updateMatrixWorld();
    if (skyDome) {
      skyDome.position.copy(camera.position);
      skyDome.updateMatrixWorld();
    }
    this.appliedToCamera = true;
  }

  /** Restores camera back to authoritative world-space coordinates after render completes. */
  endRenderFrame(camera: THREE.PerspectiveCamera): void {
    if (!this.appliedToCamera) return;
    camera.position.copy(this.savedCamPos);
    camera.updateMatrixWorld();
    this.appliedToCamera = false;
  }
}
