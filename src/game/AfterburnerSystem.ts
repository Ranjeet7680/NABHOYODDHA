import * as THREE from 'three';

export interface AfterburnerState {
  active: boolean;
  ignitionLevel: number; // 0..1 smooth ramp
  energy: number; // 0..1
  cooldownActive: boolean;
  transonicIntensity: number; // 0..1 temporary cone near Mach 1
  sonicBoomTriggered: boolean;
}

export class AfterburnerSystem {
  energy = 1.0;
  cooldownActive = false;
  ignitionLevel = 0;
  transonicIntensity = 0;
  private transonicTimer = 0;
  private wasSupersonic = false;
  private sonicBoomJustFired = false;

  reset(): void {
    this.energy = 1.0;
    this.cooldownActive = false;
    this.ignitionLevel = 0;
    this.transonicIntensity = 0;
    this.transonicTimer = 0;
    this.wasSupersonic = false;
    this.sonicBoomJustFired = false;
  }

  update(
    dt: number,
    wantsAfterburner: boolean,
    throttle: number,
    mach: number,
    unlimitedEnergy: boolean,
  ): AfterburnerState {
    this.sonicBoomJustFired = false;

    if (this.cooldownActive && this.energy >= 0.28) {
      this.cooldownActive = false;
    }

    const canEngage =
      wantsAfterburner &&
      throttle > 0.3 &&
      (unlimitedEnergy || (!this.cooldownActive && this.energy > 0.01));

    if (canEngage && !unlimitedEnergy) {
      this.energy = Math.max(0, this.energy - 0.14 * dt);
      if (this.energy <= 0.005) {
        this.cooldownActive = true;
      }
    } else {
      const regenRate = unlimitedEnergy ? 0.5 : 0.11;
      this.energy = Math.min(1, this.energy + regenRate * dt);
    }

    const targetIgnition = canEngage ? 1.0 : 0.0;
    this.ignitionLevel = THREE.MathUtils.lerp(
      this.ignitionLevel,
      targetIgnition,
      1 - Math.exp(-dt * (canEngage ? 9.5 : 6.0)),
    );

    // Transonic vapor cone: brief condensation flare when crossing Mach 0.96..1.05
    const isSupersonic = mach >= 1.0;
    if (!this.wasSupersonic && isSupersonic) {
      this.transonicTimer = 1.35;
      this.sonicBoomJustFired = true;
    }
    this.wasSupersonic = isSupersonic;

    if (this.transonicTimer > 0) {
      this.transonicTimer = Math.max(0, this.transonicTimer - dt);
    }

    const inTransonicBand = mach >= 0.95 && mach <= 1.06;
    const bandStrength = inTransonicBand
      ? 1.0 - Math.abs(mach - 1.005) / 0.06
      : 0;
    const pulseStrength = this.transonicTimer > 0 ? Math.sin((this.transonicTimer / 1.35) * Math.PI) : 0;
    const targetTransonic = THREE.MathUtils.clamp(Math.max(bandStrength * 0.75, pulseStrength), 0, 1);

    this.transonicIntensity = THREE.MathUtils.lerp(
      this.transonicIntensity,
      targetTransonic,
      1 - Math.exp(-dt * 10),
    );

    return {
      active: canEngage,
      ignitionLevel: this.ignitionLevel,
      energy: unlimitedEnergy ? 1.0 : this.energy,
      cooldownActive: this.cooldownActive,
      transonicIntensity: this.transonicIntensity,
      sonicBoomTriggered: this.sonicBoomJustFired,
    };
  }
}
