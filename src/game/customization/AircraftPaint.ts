import * as THREE from 'three';
import { CANOPY_TINT_HEX } from './AircraftPresets';
import type { AircraftCustomizationConfig } from './types';

export interface AircraftMaterialSet {
  mainBody: THREE.MeshPhysicalMaterial;
  upperFuselage: THREE.MeshPhysicalMaterial;
  lowerFuselage: THREE.MeshStandardMaterial;
  leftWing: THREE.MeshPhysicalMaterial;
  rightWing: THREE.MeshPhysicalMaterial;
  nose: THREE.MeshStandardMaterial;
  verticalTail: THREE.MeshStandardMaterial;
  horizontalStab: THREE.MeshStandardMaterial;
  wingTips: THREE.MeshStandardMaterial;
  engineHousing: THREE.MeshStandardMaterial;
  engineNozzles: THREE.MeshStandardMaterial;
  canopy: THREE.MeshPhysicalMaterial;
}

/**
 * Applies per-region color, PBR material finish, weathering, and calibrated anti-glare
 * limits across every aircraft material slot in real time.
 */
export class AircraftPaint {
  static applyToMaterials(
    mats: Partial<AircraftMaterialSet>,
    config: AircraftCustomizationConfig,
  ): void {
    const r = config.regions;
    const baseMetal = config.metallic;
    const baseRough = THREE.MathUtils.clamp(
      config.roughness + config.weathering * 0.14 + config.dirt * 0.12 - config.scratches * 0.04,
      0.16,
      0.92,
    );
    const clearcoat = config.clearcoat;
    const envIntensity = THREE.MathUtils.clamp(0.45 + config.reflectionIntensity * 0.55, 0.2, 1.5);

    const tintSafe = (hex: string) => {
      const col = new THREE.Color(hex || '#88929b');
      // Prevent bright ceramic/white washes from blowing out under high-noon directional sun
      const lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
      if (lum > 0.78) col.multiplyScalar(0.78 / lum);
      if (config.dirt > 0.01) {
        col.lerp(new THREE.Color('#4d463e'), config.dirt * 0.28);
      }
      return col;
    };

    if (mats.mainBody) {
      mats.mainBody.color.copy(tintSafe(r.mainBody));
      mats.mainBody.metalness = baseMetal;
      mats.mainBody.roughness = baseRough;
      mats.mainBody.clearcoat = clearcoat;
      mats.mainBody.envMapIntensity = envIntensity;
    }
    if (mats.upperFuselage) {
      mats.upperFuselage.color.copy(tintSafe(r.upperFuselage));
      mats.upperFuselage.metalness = baseMetal;
      mats.upperFuselage.roughness = baseRough;
      mats.upperFuselage.clearcoat = clearcoat;
      mats.upperFuselage.envMapIntensity = envIntensity;
    }
    if (mats.lowerFuselage) {
      mats.lowerFuselage.color.copy(tintSafe(r.lowerFuselage));
      mats.lowerFuselage.metalness = baseMetal * 0.9;
      mats.lowerFuselage.roughness = Math.min(0.95, baseRough + 0.08);
      mats.lowerFuselage.envMapIntensity = envIntensity * 0.8;
    }
    if (mats.leftWing) {
      mats.leftWing.color.copy(tintSafe(r.leftWing));
      mats.leftWing.metalness = baseMetal;
      mats.leftWing.roughness = baseRough;
      mats.leftWing.clearcoat = clearcoat;
      mats.leftWing.envMapIntensity = envIntensity;
    }
    if (mats.rightWing) {
      mats.rightWing.color.copy(tintSafe(r.rightWing));
      mats.rightWing.metalness = baseMetal;
      mats.rightWing.roughness = baseRough;
      mats.rightWing.clearcoat = clearcoat;
      mats.rightWing.envMapIntensity = envIntensity;
    }
    if (mats.nose) {
      mats.nose.color.copy(tintSafe(r.nose));
      mats.nose.metalness = Math.max(0.15, baseMetal * 0.72);
      mats.nose.roughness = THREE.MathUtils.clamp(baseRough - 0.04, 0.2, 0.88);
      mats.nose.envMapIntensity = envIntensity;
    }
    if (mats.verticalTail) {
      mats.verticalTail.color.copy(tintSafe(r.verticalTail));
      mats.verticalTail.metalness = baseMetal;
      mats.verticalTail.roughness = baseRough;
      mats.verticalTail.envMapIntensity = envIntensity;
    }
    if (mats.horizontalStab) {
      mats.horizontalStab.color.copy(tintSafe(r.horizontalStab));
      mats.horizontalStab.metalness = baseMetal;
      mats.horizontalStab.roughness = baseRough;
      mats.horizontalStab.envMapIntensity = envIntensity;
    }
    if (mats.wingTips) {
      mats.wingTips.color.copy(tintSafe(r.wingTips));
      mats.wingTips.metalness = baseMetal * 0.75;
      mats.wingTips.roughness = baseRough;
      mats.wingTips.envMapIntensity = envIntensity;
    }
    if (mats.engineHousing) {
      mats.engineHousing.color.copy(tintSafe(r.engineHousing));
      mats.engineHousing.metalness = Math.max(0.75, baseMetal);
      mats.engineHousing.roughness = THREE.MathUtils.clamp(baseRough + 0.06, 0.25, 0.75);
      mats.engineHousing.envMapIntensity = envIntensity * 1.1;
    }
    if (mats.engineNozzles) {
      mats.engineNozzles.color.copy(new THREE.Color(r.engineNozzles || '#1b2029'));
      mats.engineNozzles.metalness = 0.92;
      mats.engineNozzles.roughness = 0.28;
    }
    if (mats.canopy) {
      const canopyHex = r.canopyTint || CANOPY_TINT_HEX[config.canopyTintPreset] || '#1a2f46';
      mats.canopy.color.set(canopyHex);
      mats.canopy.metalness = config.canopyTintPreset === 'Gold' ? 0.34 : 0.14;
      mats.canopy.roughness = 0.06;
      mats.canopy.clearcoat = 1.0;
      mats.canopy.opacity = config.canopyTintPreset === 'Clear' ? 0.42 : 0.64;
      mats.canopy.envMapIntensity = Math.max(1.2, envIntensity * 1.45);
    }
  }
}
