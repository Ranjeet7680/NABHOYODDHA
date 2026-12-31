import * as THREE from 'three';

export type ShadowTier = 'off' | 'low' | 'medium' | 'high';

/**
 * Dual-frustum texel-snapped directional shadow cascade manager + ground contact disc fallback (WO-04).
 * Provides crisp aircraft wheel contact shadows in cascade 0 and wide skyline/mountain shadows in cascade 1
 * without requiring ShaderChunk re-patching across custom materials.
 */
export class ShadowManager {
  readonly farLight: THREE.DirectionalLight;
  readonly contactDisc: THREE.Mesh;
  private readonly contactMat: THREE.MeshBasicMaterial;
  private readonly _snapOrigin = new THREE.Vector3();
  private farEnabled = false;

  constructor(
    scene: THREE.Scene,
    private readonly primaryLight: THREE.DirectionalLight,
  ) {
    this.farLight = new THREE.DirectionalLight(0xfff3d6, 0.0);
    this.farLight.castShadow = false;
    this.farLight.shadow.mapSize.set(1024, 1024);
    this.farLight.shadow.camera.near = 100;
    this.farLight.shadow.camera.far = 5200;
    this.farLight.shadow.camera.left = -1650;
    this.farLight.shadow.camera.right = 1650;
    this.farLight.shadow.camera.top = 1650;
    this.farLight.shadow.camera.bottom = -1650;
    this.farLight.shadow.bias = -0.0007;
    this.farLight.shadow.normalBias = 0.25;
    scene.add(this.farLight, this.farLight.target);

    const discGeo = new THREE.CircleGeometry(9.5, 24);
    discGeo.rotateX(-Math.PI / 2);
    this.contactMat = new THREE.MeshBasicMaterial({
      color: 0x050912,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.contactDisc = new THREE.Mesh(discGeo, this.contactMat);
    this.contactDisc.visible = false;
    this.contactDisc.frustumCulled = false;
  }

  configure(tier: ShadowTier, isMobile: boolean): void {
    const eff: ShadowTier = isMobile && tier === 'high' ? 'medium' : tier;
    if (eff === 'off' || (isMobile && eff === 'low')) {
      this.primaryLight.castShadow = false;
      this.farLight.castShadow = false;
      this.farEnabled = false;
      return;
    }

    this.primaryLight.castShadow = true;
    const nearSize = eff === 'high' ? 2048 : eff === 'medium' ? 1024 : 512;
    const halfSpan = eff === 'high' ? 180 : eff === 'medium' ? 380 : 620;
    this.primaryLight.shadow.camera.left = -halfSpan;
    this.primaryLight.shadow.camera.right = halfSpan;
    this.primaryLight.shadow.camera.top = halfSpan;
    this.primaryLight.shadow.camera.bottom = -halfSpan;
    this.primaryLight.shadow.camera.near = 20;
    this.primaryLight.shadow.camera.far = 2800;
    this.primaryLight.shadow.bias = eff === 'high' ? -0.00025 : -0.00045;
    this.primaryLight.shadow.normalBias = eff === 'high' ? 0.04 : 0.1;
    this.primaryLight.shadow.camera.updateProjectionMatrix();

    if (this.primaryLight.shadow.mapSize.x !== nearSize) {
      this.primaryLight.shadow.mapSize.set(nearSize, nearSize);
      this.primaryLight.shadow.map?.dispose();
      this.primaryLight.shadow.map = null;
    }

    // Second cascade for skyline / canyon shadows on desktop high/medium
    this.farEnabled = !isMobile && eff === 'high';
    this.farLight.castShadow = this.farEnabled;
    if (this.farEnabled) {
      this.farLight.shadow.camera.updateProjectionMatrix();
    }
  }

  update(
    jetRenderPos: THREE.Vector3,
    sunDir: THREE.Vector3,
    totalSunIntensity: number,
    sunColor: THREE.Color,
    groundY: number,
    aglM: number,
  ): void {
    // Texel-snap shadow frustum center to eliminate shadow shimmer during flight
    const snapStep = this.farEnabled ? 1.5 : 3.5;
    this._snapOrigin.set(
      Math.round(jetRenderPos.x / snapStep) * snapStep,
      Math.round(jetRenderPos.y / snapStep) * snapStep,
      Math.round(jetRenderPos.z / snapStep) * snapStep,
    );

    if (this.farEnabled) {
      this.primaryLight.intensity = totalSunIntensity * 0.84;
      this.farLight.intensity = totalSunIntensity * 0.16;
      this.farLight.color.copy(sunColor);
      const farStep = 14;
      const fx = Math.round(jetRenderPos.x / farStep) * farStep;
      const fz = Math.round(jetRenderPos.z / farStep) * farStep;
      this.farLight.target.position.set(fx, groundY, fz);
      this.farLight.position.set(fx, groundY, fz).addScaledVector(sunDir, 2400);
    } else {
      this.primaryLight.intensity = totalSunIntensity;
      this.farLight.intensity = 0;
    }

    this.primaryLight.target.position.copy(this._snapOrigin);
    this.primaryLight.position.copy(this._snapOrigin).addScaledVector(sunDir, 1400);

    // Subtle ground-contact shadow blob when close to runway/terrain (helps mobile & low presets)
    if (aglM < 55) {
      this.contactDisc.visible = true;
      this.contactDisc.position.set(jetRenderPos.x, Math.max(0.15, groundY + 0.18), jetRenderPos.z);
      const scale = 0.85 + (aglM / 55) * 0.9;
      this.contactDisc.scale.set(scale, 1, scale * 1.35);
      this.contactMat.opacity = THREE.MathUtils.clamp((1 - aglM / 55) * 0.42, 0.04, 0.42) *
        (this.primaryLight.castShadow ? 0.55 : 1.0);
    } else {
      this.contactDisc.visible = false;
    }
  }

  dispose(): void {
    this.contactDisc.geometry.dispose();
    this.contactMat.dispose();
    this.farLight.shadow.map?.dispose();
  }
}
