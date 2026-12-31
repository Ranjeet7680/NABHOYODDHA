import * as THREE from 'three';

/**
 * Computes smooth speed- & afterburner-responsive vertical FOV while
 * preserving the player's configured base FOV preference.
 */
export class DynamicFOV {
  currentFov = 65;
  private boostImpulse = 0;

  reset(baseFov: number): void {
    this.currentFov = baseFov;
    this.boostImpulse = 0;
  }

  triggerBoostImpulse(amount = 2.0): void {
    this.boostImpulse = Math.min(3.5, this.boostImpulse + amount);
  }

  update(
    dt: number,
    baseFov: number,
    speedKmh: number,
    afterburner: boolean,
    dynamicEnabled: boolean,
    damping = 7.5,
  ): number {
    if (!dynamicEnabled) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, baseFov, 1 - Math.exp(-dt * 8));
      return this.currentFov;
    }

    // Default baseFov = 65° -> smooth speed scaling, with afterburner smoothly expanding up to ~80° over ~0.4s
    let targetOffset = 0;
    if (speedKmh < 350) {
      const t = THREE.MathUtils.clamp((speedKmh - 180) / 170, 0, 1);
      targetOffset = THREE.MathUtils.lerp(-2.5, 0.5, t);
    } else if (speedKmh < 750) {
      const t = (speedKmh - 350) / 400;
      targetOffset = THREE.MathUtils.lerp(0.5, 4.5, t);
    } else if (speedKmh < 1200) {
      const t = (speedKmh - 750) / 450;
      targetOffset = THREE.MathUtils.lerp(4.5, 9.5, t);
    } else {
      const t = THREE.MathUtils.clamp((speedKmh - 1200) / 600, 0, 1);
      targetOffset = THREE.MathUtils.lerp(9.5, 13.5, t);
    }

    if (afterburner) {
      targetOffset = Math.max(targetOffset + 4.5, 15.0);
    }

    this.boostImpulse *= Math.exp(-dt * 3.8);
    const desiredFov = THREE.MathUtils.clamp(baseFov + targetOffset + this.boostImpulse, 48, 96);
    // ~0.4s smooth transition (alpha ~ 1 - exp(-7.5 * 0.4) = 95%)
    const alpha = 1 - Math.exp(-dt * Math.max(3, damping));
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, desiredFov, alpha);
    return this.currentFov;
  }
}
