import * as THREE from 'three';
import type { WeatherId } from '../data/worldData';

export interface WeatherParams {
  cloudDensity: number;
  visibilityM: number;
  rainAmount: number;
  snowAmount: number;
  windIntensity: number;
  turbulence: number;
  wetness: number;
  stormDarken: number;
  lightningEnabled: boolean;
}

const WEATHER_PRESETS: Record<WeatherId, WeatherParams> = {
  clear: {
    cloudDensity: 0.72,
    visibilityM: 42000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.18,
    turbulence: 0.04,
    wetness: 0.05,
    stormDarken: 0.0,
    lightningEnabled: false,
  },
  'scattered-clouds': {
    cloudDensity: 0.85,
    visibilityM: 39000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.22,
    turbulence: 0.08,
    wetness: 0.08,
    stormDarken: 0.04,
    lightningEnabled: false,
  },
  'partly-cloudy': {
    cloudDensity: 0.96,
    visibilityM: 36000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.28,
    turbulence: 0.1,
    wetness: 0.1,
    stormDarken: 0.08,
    lightningEnabled: false,
  },
  'broken-clouds': {
    cloudDensity: 1.15,
    visibilityM: 30000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.34,
    turbulence: 0.15,
    wetness: 0.16,
    stormDarken: 0.18,
    lightningEnabled: false,
  },
  overcast: {
    cloudDensity: 1.32,
    visibilityM: 25000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.4,
    turbulence: 0.2,
    wetness: 0.25,
    stormDarken: 0.36,
    lightningEnabled: false,
  },
  'light-rain': {
    cloudDensity: 1.25,
    visibilityM: 22000,
    rainAmount: 0.45,
    snowAmount: 0,
    windIntensity: 0.45,
    turbulence: 0.25,
    wetness: 0.75,
    stormDarken: 0.35,
    lightningEnabled: false,
  },
  rain: {
    cloudDensity: 1.3,
    visibilityM: 20000,
    rainAmount: 0.75,
    snowAmount: 0,
    windIntensity: 0.55,
    turbulence: 0.32,
    wetness: 0.9,
    stormDarken: 0.42,
    lightningEnabled: false,
  },
  'heavy-rain': {
    cloudDensity: 1.45,
    visibilityM: 15500,
    rainAmount: 1.0,
    snowAmount: 0,
    windIntensity: 0.75,
    turbulence: 0.48,
    wetness: 1.0,
    stormDarken: 0.52,
    lightningEnabled: false,
  },
  thunderstorm: {
    cloudDensity: 1.5,
    visibilityM: 14000,
    rainAmount: 1.0,
    snowAmount: 0,
    windIntensity: 0.9,
    turbulence: 0.68,
    wetness: 1.0,
    stormDarken: 0.62,
    lightningEnabled: true,
  },
  storm: {
    cloudDensity: 1.45,
    visibilityM: 15000,
    rainAmount: 0.95,
    snowAmount: 0,
    windIntensity: 0.85,
    turbulence: 0.6,
    wetness: 1.0,
    stormDarken: 0.58,
    lightningEnabled: true,
  },
  fog: {
    cloudDensity: 1.1,
    visibilityM: 9500,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 0.15,
    turbulence: 0.08,
    wetness: 0.45,
    stormDarken: 0.24,
    lightningEnabled: false,
  },
  'mountain-mist': {
    cloudDensity: 1.2,
    visibilityM: 13500,
    rainAmount: 0.08,
    snowAmount: 0,
    windIntensity: 0.24,
    turbulence: 0.16,
    wetness: 0.55,
    stormDarken: 0.2,
    lightningEnabled: false,
  },
  snow: {
    cloudDensity: 1.25,
    visibilityM: 19000,
    rainAmount: 0,
    snowAmount: 0.9,
    windIntensity: 0.42,
    turbulence: 0.24,
    wetness: 0.2,
    stormDarken: 0.28,
    lightningEnabled: false,
  },
  'strong-wind': {
    cloudDensity: 0.95,
    visibilityM: 32000,
    rainAmount: 0,
    snowAmount: 0,
    windIntensity: 1.0,
    turbulence: 0.72,
    wetness: 0.15,
    stormDarken: 0.15,
    lightningEnabled: false,
  },
};

export class WeatherSystem {
  targetCondition: WeatherId = 'clear';
  readonly current: WeatherParams = { ...WEATHER_PRESETS.clear };
  lightningFlash = 0;
  thunderJustTriggered = false;
  private lightningTimer = 5.5;

  setCondition(condition: WeatherId, immediate = false): void {
    this.targetCondition = condition;
    if (immediate) {
      Object.assign(this.current, WEATHER_PRESETS[condition] ?? WEATHER_PRESETS.clear);
      this.lightningFlash = 0;
    }
  }

  update(dt: number, transitionsEnabled = true, reducedMotion = false): void {
    const target = WEATHER_PRESETS[this.targetCondition] ?? WEATHER_PRESETS.clear;
    const rate = transitionsEnabled ? 1 - Math.exp(-Math.max(0.001, dt) * 0.65) : 1;

    this.current.cloudDensity = THREE.MathUtils.lerp(this.current.cloudDensity, target.cloudDensity, rate);
    this.current.visibilityM = THREE.MathUtils.lerp(this.current.visibilityM, target.visibilityM, rate);
    this.current.rainAmount = THREE.MathUtils.lerp(this.current.rainAmount, target.rainAmount, rate);
    this.current.snowAmount = THREE.MathUtils.lerp(this.current.snowAmount, target.snowAmount, rate);
    this.current.windIntensity = THREE.MathUtils.lerp(this.current.windIntensity, target.windIntensity, rate);
    this.current.turbulence = THREE.MathUtils.lerp(this.current.turbulence, target.turbulence, rate);
    this.current.wetness = THREE.MathUtils.lerp(this.current.wetness, target.wetness, rate);
    this.current.stormDarken = THREE.MathUtils.lerp(this.current.stormDarken, target.stormDarken, rate);
    this.current.lightningEnabled = target.lightningEnabled;

    this.thunderJustTriggered = false;
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
    }

    if (target.lightningEnabled && !reducedMotion && dt > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.thunderJustTriggered = true;
        this.lightningTimer = 4.2 + (Math.sin(performance.now() * 0.013) * 0.5 + 0.5) * 6.5;
      }
    }
  }
}
