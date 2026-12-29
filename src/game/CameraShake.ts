import * as THREE from 'three';

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Smooth coherent 1D value noise with cubic Hermite interpolation (no frame-by-frame jitter).
 */
function smoothNoise(t: number, seed: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i + seed * 57.0);
  const b = hash1(i + 1 + seed * 57.0);
  return a + (b - a) * u;
}

function fbmNoise(t: number, seed: number): number {
  return (
    smoothNoise(t, seed) * 0.6 +
    smoothNoise(t * 2.13, seed + 13) * 0.28 +
    smoothNoise(t * 4.37, seed + 29) * 0.12
  );
}

export interface ShakeInputs {
  throttle: number;
  accelMs2: number;
  afterburner: boolean;
  gLoad: number;
  turbulence: number; // 0..1
  aglM: number;
  speedMs: number;
  stallWarning: boolean;
  enabled: boolean;
  reducedMotion: boolean;
  intensityMultiplier: number; // 0..1.5
}

export class CameraShake {
  private time = 0;
  private trauma = 0;
  private currentStrength = 0;

  readonly offset = new THREE.Vector3();
  rollOffsetRad = 0;
  pitchOffsetRad = 0;

  addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  reset(): void {
    this.trauma = 0;
    this.currentStrength = 0;
    this.offset.set(0, 0, 0);
    this.rollOffsetRad = 0;
    this.pitchOffsetRad = 0;
  }

  update(dt: number, inputs: ShakeInputs): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - 1.55 * dt);

    if (!inputs.enabled || inputs.reducedMotion || inputs.intensityMultiplier <= 0.01) {
      this.currentStrength = 0;
      this.offset.set(0, 0, 0);
      this.rollOffsetRad = 0;
      this.pitchOffsetRad = 0;
      return;
    }

    // Layered flight-state vibration contributors
    const rpmShake = Math.max(0, inputs.throttle - 0.72) * 0.18;
    const accelShake = THREE.MathUtils.clamp(Math.abs(inputs.accelMs2) / 90, 0, 0.22);
    const abShake = inputs.afterburner ? 0.24 : 0.0;
    const highGShake = THREE.MathUtils.clamp((Math.abs(inputs.gLoad) - 2.6) / 5.5, 0, 0.34);
    const turbShake = inputs.turbulence * 0.36;
    const groundProximity =
      inputs.aglM < 65 && inputs.speedMs > 120
        ? (1 - inputs.aglM / 65) * THREE.MathUtils.clamp(inputs.speedMs / 350, 0.3, 1.0) * 0.25
        : 0;
    const stallBuffet = inputs.stallWarning ? 0.28 : 0;
    const traumaSq = this.trauma * this.trauma * 0.85;

    const rawTarget = Math.min(
      1.15,
      rpmShake + accelShake + abShake + highGShake + turbShake + groundProximity + stallBuffet + traumaSq,
    );
    const targetStrength = rawTarget * inputs.intensityMultiplier;
    this.currentStrength = THREE.MathUtils.lerp(
      this.currentStrength,
      targetStrength,
      1 - Math.exp(-dt * 12),
    );

    if (this.currentStrength < 0.002) {
      this.offset.set(0, 0, 0);
      this.rollOffsetRad = 0;
      this.pitchOffsetRad = 0;
      return;
    }

    // Low-frequency rumble + mid-frequency buffet + crisp engine vibration
    const fBase = this.time * (9.5 + inputs.throttle * 6.0 + (inputs.afterburner ? 5.5 : 0));
    const nx = fbmNoise(fBase, 1);
    const ny = fbmNoise(fBase * 1.17, 2);
    const nz = fbmNoise(fBase * 0.88, 3);
    const nRoll = fbmNoise(fBase * 0.72, 4);

    const posScale = 0.42 * this.currentStrength;
    this.offset.set(nx * posScale, ny * posScale * 0.85, nz * posScale * 0.35);
    this.rollOffsetRad = nRoll * 0.022 * this.currentStrength;
    this.pitchOffsetRad = ny * 0.014 * this.currentStrength;
  }
}
