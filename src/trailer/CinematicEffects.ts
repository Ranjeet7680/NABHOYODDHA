import * as THREE from 'three';
import { getBeatPulseAtTime, TRAILER_DURATION_SEC } from './SceneTimeline';

export interface PostEffectsConfig {
  bloomStrength: number;
  godRays: boolean;
  anamorphic: boolean;
  ssr: boolean;
  motionBlurIntensity: number;
  chromaticAberration: boolean;
  warmth: number;
  contrast: number;
  saturation: number;
  vignette: number;
  speedVignette: number;
  blackFadeOpacity: number; // 0 = clear, 1 = pure black
}

/**
 * Coordinates PostPipeline grading, beat-synced bloom, speed-dependent motion blur,
 * and 3D atmospheric smoke + metallic spark particles for Scene 01 and Scenes 17-18.
 */
export class CinematicEffects {
  private readonly group = new THREE.Group();
  private readonly sparkPoints: THREE.Points;
  private readonly smokePoints: THREE.Points;
  private readonly sparkPositions: Float32Array;
  private readonly smokePositions: Float32Array;
  private readonly sparkMat: THREE.PointsMaterial;
  private readonly smokeMat: THREE.PointsMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private attachedScene: THREE.Scene | null = null;

  constructor() {
    const sparkCount = 260;
    this.sparkPositions = new Float32Array(sparkCount * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xffb341,
      size: 0.42,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;

    const smokeCount = 90;
    this.smokePositions = new Float32Array(smokeCount * 3);
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    this.smokeMat = new THREE.PointsMaterial({
      color: 0x64748b,
      size: 3.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;

    this.geometries.push(sparkGeo, smokeGeo);
    this.group.add(this.smokePoints, this.sparkPoints);
    this.group.visible = false;
  }

  attach(scene: THREE.Scene): void {
    if (this.attachedScene === scene) return;
    this.attachedScene?.remove(this.group);
    scene.add(this.group);
    this.attachedScene = scene;
  }

  update3DParticles(tMaster: number, cameraPos: THREE.Vector3, cameraQuat: THREE.Quaternion): void {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, tMaster));
    const inS01 = t >= 0.35 && t < 8.0;
    const inLogo = t >= 221.5 && t < 243.6135;

    if (!inS01 && !inLogo) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cameraQuat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cameraQuat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cameraQuat);
    this.group.position.copy(cameraPos).addScaledVector(fwd, 24);

    const sparkCount = this.sparkPositions.length / 3;
    for (let i = 0; i < sparkCount; i += 1) {
      const seed = i * 1.6180339;
      const spreadX = Math.sin(seed * 7.3 + t * 0.45) * 18;
      const spreadY = Math.cos(seed * 4.1 + t * 0.35) * 10;
      const spreadZ = Math.sin(seed * 11.7 + t * 0.6) * 8;
      this.sparkPositions[i * 3] = right.x * spreadX + up.x * spreadY + fwd.x * spreadZ;
      this.sparkPositions[i * 3 + 1] = right.y * spreadX + up.y * spreadY + fwd.y * spreadZ;
      this.sparkPositions[i * 3 + 2] = right.z * spreadX + up.z * spreadY + fwd.z * spreadZ;
    }
    (this.sparkPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    const smokeCount = this.smokePositions.length / 3;
    for (let i = 0; i < smokeCount; i += 1) {
      const seed = i * 2.17;
      const sx = Math.sin(seed * 3.7 + t * 0.16) * 20;
      const sy = Math.cos(seed * 2.9 + t * 0.12) * 8;
      const sz = Math.sin(seed * 5.3) * 6;
      this.smokePositions[i * 3] = right.x * sx + up.x * sy + fwd.x * sz;
      this.smokePositions[i * 3 + 1] = right.y * sx + up.y * sy + fwd.y * sz;
      this.smokePositions[i * 3 + 2] = right.z * sx + up.z * sy + fwd.z * sz;
    }
    (this.smokePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    if (inS01) {
      const burst = t < 3.6 ? Math.min(1, (t - 0.35) * 2.5) : Math.max(0, 1 - (t - 3.6) / 2.2);
      this.sparkMat.color.setHex(0x94d8ff);
      this.sparkMat.opacity = burst * 0.72;
      this.smokeMat.opacity = burst * 0.28;
    } else {
      const fadeOut = t > 241.0 ? Math.max(0, 1 - (t - 241.0) / 2.6135) : 1;
      this.sparkMat.color.setHex(0xffb341);
      this.sparkMat.opacity = 0.75 * fadeOut;
      this.smokeMat.opacity = 0.25 * fadeOut;
    }
  }

  evaluatePost(tMaster: number, speedMs: number, afterburnerLevel: number): PostEffectsConfig {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, tMaster));
    const beat = getBeatPulseAtTime(t);
    const speedKmh = speedMs * 3.6;

    let blackFadeOpacity = 0;
    if (t < 0.4) {
      blackFadeOpacity = 1;
    } else if (t < 5.8) {
      // Dark backdrop during studio & team typography before runway hangar sunrise reveal
      blackFadeOpacity = t < 4.2 ? 0.97 : THREE.MathUtils.lerp(0.97, 0, (t - 4.2) / 1.6);
    } else if (t >= 223.2 && t < 235.0) {
      // Dark navy backdrop for Scene 17 official logo reveal
      const inU = Math.min(1, (t - 223.2) / 0.6);
      blackFadeOpacity = 0.84 * inU;
    } else if (t >= 235.0) {
      // Scene 18 subtle silhouette backdrop -> smooth fade to complete black at 243.6135s
      if (t < 241.0) {
        blackFadeOpacity = 0.82;
      } else {
        blackFadeOpacity = THREE.MathUtils.lerp(0.82, 1.0, (t - 241.0) / (TRAILER_DURATION_SEC - 241.0));
      }
    }

    const isEmotional = t >= 142 && t < 163;
    const isTension = t >= 163 && t < 170.75;
    const isVelocity = (t >= 120 && t < 142) || (t >= 171 && t < 184);

    return {
      bloomStrength: 0.28 + beat * 0.14 + afterburnerLevel * 0.12,
      godRays: !isTension,
      anamorphic: true,
      ssr: true,
      motionBlurIntensity: isEmotional || isTension ? 0.08 : isVelocity ? 0.72 : 0.44,
      chromaticAberration: afterburnerLevel > 0.35 || isVelocity,
      warmth: isEmotional || (t >= 204 && t < 220) ? 0.14 : isTension ? -0.08 : 0.06,
      contrast: isVelocity || isTension ? 1.12 : 1.06,
      saturation: isEmotional ? 1.14 : isTension ? 0.92 : 1.08,
      vignette: t < 18 || t >= 220 ? 0.38 : 0.22,
      speedVignette: THREE.MathUtils.clamp((speedKmh - 850) / 900, 0, 1) * 0.65 + afterburnerLevel * 0.25,
      blackFadeOpacity,
    };
  }

  dispose(): void {
    this.attachedScene?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    this.sparkMat.dispose();
    this.smokeMat.dispose();
  }
}
