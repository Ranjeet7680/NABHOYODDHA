import * as THREE from 'three';

/**
 * Computes smooth speed- & afterburner-responsive vertical FOV while
 * preserving the player's configured base FOV preference.
 */
export class DynamicFOV {
  currentFov = 58;
  private boostImpulse = 0;

  reset(baseFov: number): void {
    this.currentFov = baseFov;
    this.boostImpulse = 0;
  }

  triggerBoostImpulse(amount = 2.2): void {
    this.boostImpulse = Math.min(4.5, this.boostImpulse + amount);
  }

  update(
    dt: number,
    baseFov: number,
    speedKmh: number,
    afterburner: boolean,
    dynamicEnabled: boolean,
    damping = 6.5,
  ): number {
    if (!dynamicEnabled) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, baseFov, 1 - Math.exp(-dt * 8));
      return this.currentFov;
    }

    // Reference anchor at default baseFov = 58° -> offsets match Section 04 targets:
    // Idle (~200): 55 (-3), Normal (500): 62 (+4), Fast (800): 68 (+10),
    // High-speed (1000): 74 (+16), Afterburner (1350): 80 (+22), Max Boost (1800): 85 (+27)
    let targetOffset = 0;
    if (speedKmh < 350) {
      const t = THREE.MathUtils.clamp((speedKmh - 200) / 150, 0, 1);
      targetOffset = THREE.MathUtils.lerp(-3, 2, t);
    } else if (speedKmh < 650) {
      const t = (speedKmh - 350) / 300;
      targetOffset = THREE.MathUtils.lerp(2, 6, t);
    } else if (speedKmh < 950) {
      const t = (speedKmh - 650) / 300;
      targetOffset = THREE.MathUtils.lerp(6, 14, t);
    } else if (speedKmh < 1350) {
      const t = (speedKmh - 950) / 400;
      targetOffset = THREE.MathUtils.lerp(14, 21, t);
    } else {
      const t = THREE.MathUtils.clamp((speedKmh - 1350) / 450, 0, 1);
      targetOffset = THREE.MathUtils.lerp(21, 26, t);
    }

    if (afterburner) {
      targetOffset += 2.2;
    }

    this.boostImpulse *= Math.exp(-dt * 3.2);
    const desiredFov = THREE.MathUtils.clamp(baseFov + targetOffset + this.boostImpulse, 44, 92);
    const alpha = 1 - Math.exp(-dt * Math.max(2, damping));
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, desiredFov, alpha);
    return this.currentFov;
  }
}
