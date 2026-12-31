import type { TimeOfDayId, WeatherId } from '../data/worldData';
import { TRAILER_DURATION_SEC } from './SceneTimeline';

export interface EnvironmentState {
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  sunElevOverrideDeg?: number;
  sunAzimuthOverrideDeg?: number;
  exposureOverride?: number;
  cloudDensityOverride?: number;
}

/**
 * Maps each of the 18 trailer scenes to authentic lighting palettes,
 * dynamic sun arcs, cloud densities, and weather conditions.
 */
export class EnvironmentController {
  evaluate(tMaster: number): EnvironmentState {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, tMaster));

    // S01: Dark sunrise hangar reveal
    if (t < 8) {
      return {
        timeOfDay: 'sunrise',
        weather: 'partly-cloudy',
        sunElevOverrideDeg: 4.5,
        sunAzimuthOverrideDeg: 74,
        exposureOverride: t < 4.5 ? 0.52 : 0.85 + ((t - 4.5) / 3.5) * 0.2,
        cloudDensityOverride: 0.45,
      };
    }

    // S02-S03: Sunrise -> Early Morning crisp military launch
    if (t < 24) {
      return {
        timeOfDay: t < 18 ? 'sunrise' : 'early-morning',
        weather: 'scattered-clouds',
        sunElevOverrideDeg: 7 + ((t - 8) / 16) * 5,
        sunAzimuthOverrideDeg: 76,
        exposureOverride: 1.04,
        cloudDensityOverride: 0.52,
      };
    }

    // S04: Born to Fly -> Golden sunrise climb + cloud break
    if (t < 35) {
      const u = (t - 24) / 11;
      return {
        timeOfDay: 'early-morning',
        weather: 'partly-cloudy',
        sunElevOverrideDeg: 11 + u * 8,
        sunAzimuthOverrideDeg: 82 + u * 12,
        exposureOverride: 1.06 + (u > 0.6 ? (u - 0.6) * 0.2 : 0),
        cloudDensityOverride: 0.68,
      };
    }

    // S05-S06: Morning -> Afternoon crisp showcase
    if (t < 55) {
      return {
        timeOfDay: t < 45 ? 'golden-hour' : 'morning',
        weather: 'scattered-clouds',
        exposureOverride: 1.04,
        cloudDensityOverride: 0.55,
      };
    }

    // S07-S08: Real Gameplay & Checkpoints -> bright tactical daylight
    if (t < 76) {
      return {
        timeOfDay: 'afternoon',
        weather: 'clear',
        exposureOverride: 1.02,
        cloudDensityOverride: 0.42,
      };
    }

    // S09-S10: Chorus + Montage -> Golden-hour aerial warmth & clouds
    if (t < 120) {
      return {
        timeOfDay: t < 95 ? 'golden-hour' : t < 110 ? 'afternoon' : 'golden-hour',
        weather: t >= 105 && t < 110 ? 'mountain-mist' : 'partly-cloudy',
        exposureOverride: 1.05,
        cloudDensityOverride: 0.62,
      };
    }

    // S11: Rap & Extreme Speed -> High-contrast cinematic light
    if (t < 142) {
      return {
        timeOfDay: t < 132 ? 'cinematic' : 'golden-hour',
        weather: 'broken-clouds',
        exposureOverride: 1.06,
        cloudDensityOverride: 0.66,
      };
    }

    // S12: Emotional Sunset -> Wide golden sunset fading into darker dusk prep at 161..163s
    if (t < 163) {
      const u = (t - 142) / 21;
      const darken = u > 0.86 ? (u - 0.86) / 0.14 : 0;
      return {
        timeOfDay: darken > 0.55 ? 'blue-hour' : 'sunset',
        weather: 'partly-cloudy',
        sunElevOverrideDeg: 5.5 - darken * 3.5,
        sunAzimuthOverrideDeg: 268,
        exposureOverride: 1.08 - darken * 0.28,
        cloudDensityOverride: 0.72,
      };
    }

    // S13: Afterburner Authorization -> Dark moody blue-hour/storm-sky into explosive flare at 170.8s
    if (t < 171) {
      return {
        timeOfDay: 'blue-hour',
        weather: 'broken-clouds',
        exposureOverride: t >= 170.75 ? 1.24 : 0.94,
        cloudDensityOverride: 0.74,
      };
    }

    // S14-S15: Maximum Velocity & Final Heroic Chorus -> High-drama cinematic golden light
    if (t < 204) {
      return {
        timeOfDay: t < 184 ? 'cinematic' : 'golden-hour',
        weather: 'scattered-clouds',
        exposureOverride: 1.08,
        cloudDensityOverride: 0.68,
      };
    }

    // S16: The Legend -> Golden sunset heroic shots
    if (t < 220) {
      return {
        timeOfDay: 'sunset',
        weather: 'partly-cloudy',
        sunElevOverrideDeg: 6.5,
        sunAzimuthOverrideDeg: 265,
        exposureOverride: 1.1,
        cloudDensityOverride: 0.58,
      };
    }

    // S17-S18: Dark navy backdrop for Official Logo Reveal & End Card
    return {
      timeOfDay: 'night',
      weather: 'clear',
      exposureOverride: t < 223.4 ? 0.96 : 0.65,
      cloudDensityOverride: 0.2,
    };
  }
}
