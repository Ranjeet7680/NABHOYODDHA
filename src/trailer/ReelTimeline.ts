import type { TrailerTextCue } from './SceneTimeline';

export const REEL_DURATION_SEC = 40.0;

export interface ReelTimeMapping {
  masterTimeSec: number;
  hudActive: boolean;
  fadeOpacityOverride?: number;
  overrideTextCues?: TrailerTextCue[];
}

/**
 * Maps a 40.00s 9:16 Instagram Reel timeline onto master trailer scenes & audio cuts:
 * - 00.0..06.0s -> S03 Takeoff (18.0..24.0s): THREE, TWO, ONE, TAKE OFF!
 * - 06.0..17.0s -> S04 Born to Fly (24.0..35.0s): Rotation climb, landscape & cloud break
 * - 17.0..27.0s -> S05 First Nabhoyoddha Drop (35.0..45.0s): Triple drop + Maya City fly-through
 * - 27.0..31.5s -> Rapid 4-shot gameplay highlight burst (audio 230.6..235.1s):
 *      27.0..28.1s: Checkpoint ring burst (69.5..70.6s)
 *      28.1..29.2s: Low ocean flight + flares (97.0..98.1s)
 *      29.2..30.3s: Supersonic Maya City bank (121.4..122.5s)
 *      30.3..31.5s: Golden sunset hero side profile (209.4..210.6s)
 * - 31.5..35.4s -> S17 Official Logo Reveal (225.0..228.9s)
 * - 35.4..40.0s -> S18 Tagline & End Card (235.0..243.6s compressed cleanly to 4.6s ending fade)
 */
export function mapReelTime(reelSec: number): ReelTimeMapping {
  const r = Math.max(0, Math.min(REEL_DURATION_SEC, reelSec));

  if (r < 27.0) {
    const masterTimeSec = 18.0 + r;
    const fadeIn = r < 0.35 ? 1 - r / 0.35 : 0;
    return {
      masterTimeSec,
      hudActive: false,
      fadeOpacityOverride: fadeIn > 0 ? fadeIn : undefined,
    };
  }

  if (r < 28.1) {
    return {
      masterTimeSec: 69.5 + (r - 27.0),
      hudActive: true,
      overrideTextCues: [
        { id: 'reel-master', startSec: 27.0, endSec: 28.1, kind: 'headline', primary: 'MASTER EVERY TURN', accent: 'amber' },
      ],
    };
  }

  if (r < 29.2) {
    return {
      masterTimeSec: 97.0 + (r - 28.1),
      hudActive: true,
      overrideTextCues: [
        { id: 'reel-sky', startSec: 28.1, endSec: 29.2, kind: 'headline', primary: 'OWN THE SKY', accent: 'cyan' },
      ],
    };
  }

  if (r < 30.3) {
    return {
      masterTimeSec: 121.4 + (r - 29.2),
      hudActive: true,
      overrideTextCues: [
        { id: 'reel-limits', startSec: 29.2, endSec: 30.3, kind: 'headline', primary: 'PUSH YOUR LIMITS', accent: 'crimson' },
      ],
    };
  }

  if (r < 31.5) {
    return {
      masterTimeSec: 209.4 + (r - 30.3),
      hudActive: false,
      overrideTextCues: [
        { id: 'reel-destiny', startSec: 30.3, endSec: 31.5, kind: 'legend-word', primary: 'THE SKY IS OURS', secondary: 'आसमान अपना है', accent: 'gold' },
      ],
    };
  }

  if (r < 35.4) {
    const u = (r - 31.5) / 3.9;
    return {
      masterTimeSec: 225.0 + u * 4.0,
      hudActive: false,
      fadeOpacityOverride: 0.84,
      overrideTextCues: [
        {
          id: 'reel-logo',
          startSec: 31.5,
          endSec: 35.4,
          kind: 'logo-reveal',
          primary: 'NABHOYODDHA',
          secondary: 'AERIAL COMBAT • NEXT-GEN FLIGHT',
          tertiary: 'नभोयोद्धा',
          accent: 'gold',
        },
      ],
    };
  }

  // 35.4..40.0s End Card + Fade to black
  const u = (r - 35.4) / 4.6;
  const masterTimeSec = 235.0 + u * 8.6135;
  const fade = r > 38.6 ? Math.min(1, 0.82 + ((r - 38.6) / 1.4) * 0.18) : 0.82;
  return {
    masterTimeSec,
    hudActive: false,
    fadeOpacityOverride: fade,
    overrideTextCues: [
      {
        id: 'reel-end',
        startSec: 35.4,
        endSec: 40.0,
        kind: 'endcard',
        primary: 'TAKE FLIGHT.',
        secondary: 'RULE THE SKIES.',
        accent: 'gold',
      },
    ],
  };
}
