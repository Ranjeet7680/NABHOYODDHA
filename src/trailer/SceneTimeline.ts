import { Capacitor } from '@capacitor/core';

export const TRAILER_DURATION_SEC = 243.6135;
export const TRAILER_AUDIO_URL =
  typeof window !== 'undefined' && Capacitor.isNativePlatform()
    ? 'https://nabhoyoddha.vercel.app/assets/audio/NABHOYODDHA.mp3'
    : '/assets/audio/NABHOYODDHA.mp3';
export const TRAILER_HERO_AIRCRAFT_ID = 'vayu-mk1';

export interface TrailerSceneDef {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  startSec: number;
  endSec: number;
  showGameplayHud: boolean;
  audioCueNote: string;
}

export interface TrailerTextCue {
  id: string;
  startSec: number;
  endSec: number;
  kind:
    | 'studio'
    | 'presents'
    | 'status'
    | 'countdown'
    | 'drop-title'
    | 'headline'
    | 'triptych'
    | 'afterburner-ready'
    | 'legend-word'
    | 'logo-reveal'
    | 'endcard';
  primary: string;
  secondary?: string;
  tertiary?: string;
  accent?: 'silver' | 'gold' | 'cyan' | 'amber' | 'crimson';
}

export const TRAILER_SCENES: TrailerSceneDef[] = [
  { id: 's01', number: 1, title: 'The Awakening', subtitle: 'Studio Reveal & Sunrise Hangar', startSec: 0, endSec: 8, showGameplayHud: false, audioCueNote: '0.4s first impact, 7.0s swell' },
  { id: 's02', number: 2, title: 'Mission Is Live', subtitle: 'ATC Tower & Aircraft Systems', startSec: 8, endSec: 18, showGameplayHud: false, audioCueNote: 'Control Tower to Nabhoyoddha' },
  { id: 's03', number: 3, title: 'Takeoff', subtitle: '3-2-1 Afterburner Launch', startSec: 18, endSec: 24, showGameplayHud: false, audioCueNote: 'THREE, TWO, ONE, TAKE OFF!' },
  { id: 's04', number: 4, title: 'Born to Fly', subtitle: 'Cloud Break & Landscape Reveal', startSec: 24, endSec: 35, showGameplayHud: false, audioCueNote: 'Zameen se uthe hain... aasmaan jeetne ke liye!' },
  { id: 's05', number: 5, title: 'First Nabhoyoddha Drop', subtitle: 'Three-Chant Gameplay Reveal', startSec: 35, endSec: 45, showGameplayHud: false, audioCueNote: 'Chants at 35.1s, 38.4s, 41.7s' },
  { id: 's06', number: 6, title: 'Explore the World', subtitle: '96×96 km Nila Coast Showcase', startSec: 45, endSec: 55, showGameplayHud: false, audioCueNote: 'Beats at 45.1s, 48.4s, 51.7s' },
  { id: 's07', number: 7, title: 'Real Gameplay Reveal', subtitle: 'Live Flight HUD & Controls', startSec: 55, endSec: 68, showGameplayHud: true, audioCueNote: 'Seene mein toofan hai... (58.3s / 64.9s)' },
  { id: 's08', number: 8, title: 'Checkpoint Challenge', subtitle: 'High-Speed Ring Interception', startSec: 68, endSec: 76, showGameplayHud: true, audioCueNote: 'Na rukenge, na jhukenge! (69.9s / 73.2s)' },
  { id: 's09', number: 9, title: 'Powerful Chorus', subtitle: 'Vertical Climb & Coastal Dive', startSec: 76, endSec: 95, showGameplayHud: true, audioCueNote: 'Nabhoyoddha! Aasmaan apna hai!' },
  { id: 's10', number: 10, title: 'Gameplay Montage', subtitle: 'Beat-Synced Features & Flares', startSec: 95, endSec: 120, showGameplayHud: true, audioCueNote: 'Guitar beats 96.4s, 99.7s, 103.0s, 116.3s' },
  { id: 's11', number: 11, title: 'Rap & Extreme Speed', subtitle: 'Rapid 0.7–1.5s Velocity Cuts', startSec: 120, endSec: 142, showGameplayHud: true, audioCueNote: 'Engine ki dahaad sun... (124.5s / 133.6s / 140.5s)' },
  { id: 's12', number: 12, title: 'Emotional Sequence', subtitle: 'Golden Sunset Orbit & Silhouette', startSec: 142, endSec: 163, showGameplayHud: false, audioCueNote: 'Udne walon ko zameen ki zaroorat nahi!' },
  { id: 's13', number: 13, title: 'Afterburner Authorization', subtitle: 'Cleared for Maximum Thrust', startSec: 163, endSec: 171, showGameplayHud: false, audioCueNote: 'Cleared for afterburner -> Ud chal! (170.8s)' },
  { id: 's14', number: 14, title: 'Maximum Velocity', subtitle: 'Cloud Pierce & Side Tracking', startSec: 171, endSec: 184, showGameplayHud: true, audioCueNote: 'Peaks at 174.2s, 180.8s, 183.8s' },
  { id: 's15', number: 15, title: 'Final Heroic Chorus', subtitle: 'City, Climb & Final Approach', startSec: 184, endSec: 204, showGameplayHud: true, audioCueNote: 'Itihaas badalna hai! (194.0s / 199.0s)' },
  { id: 's16', number: 16, title: 'The Legend', subtitle: 'Three Heroic Chants & Completion', startSec: 204, endSec: 220, showGameplayHud: true, audioCueNote: 'Courage / Destiny / The Sky Is Ours' },
  { id: 's17', number: 17, title: 'Official Logo Reveal', subtitle: 'NABHOYODDHA Metallic 3D Crest', startSec: 220, endSec: 235, showGameplayHud: false, audioCueNote: 'Final chant & logo impact (232.1s)' },
  { id: 's18', number: 18, title: 'Tagline & End Card', subtitle: 'TAKE FLIGHT. RULE THE SKIES.', startSec: 235, endSec: TRAILER_DURATION_SEC, showGameplayHud: false, audioCueNote: '237.1s impact -> fade out at 243.6135s' },
];

/**
 * Refined beat / transient markers derived from RMS envelope analysis of NABHOYODDHA.mp3.
 */
export const AUDIO_BEAT_MARKERS: number[] = [
  0.4, 7.0, 10.9, 13.6, 16.1, 19.4, 21.0, 22.0, 24.7, 28.7, 35.1, 38.4, 41.7,
  45.1, 48.4, 51.7, 56.6, 58.3, 63.3, 64.9, 69.9, 73.2, 74.0, 79.8, 88.1, 94.7,
  96.4, 99.7, 103.0, 108.5, 113.0, 116.3, 120.2, 124.5, 128.0, 133.6, 134.5, 140.5,
  144.4, 154.3, 157.6, 166.0, 169.2, 170.8, 174.2, 180.8, 183.8, 192.4, 194.0,
  199.0, 205.6, 208.9, 212.2, 220.0, 226.6, 229.9, 232.1, 237.1, 239.9,
];

export const TRAILER_TEXT_CUES: TrailerTextCue[] = [
  { id: 'studio', startSec: 0.4, endSec: 3.45, kind: 'studio', primary: 'SKYROOT', secondary: 'GAMING TECHNOLOGY', accent: 'silver' },
  { id: 'presents', startSec: 3.55, endSec: 6.1, kind: 'presents', primary: 'NEXORA TEAM', secondary: 'PRESENTS', accent: 'cyan' },
  { id: 'status', startSec: 12.2, endSec: 17.7, kind: 'status', primary: 'MISSION STATUS: ACTIVE', secondary: 'SYSTEMS ONLINE', accent: 'cyan' },
  { id: 'cd-3', startSec: 18.0, endSec: 19.35, kind: 'countdown', primary: 'THREE!', accent: 'amber' },
  { id: 'cd-2', startSec: 19.35, endSec: 20.95, kind: 'countdown', primary: 'TWO!', accent: 'amber' },
  { id: 'cd-1', startSec: 20.95, endSec: 22.0, kind: 'countdown', primary: 'ONE!', accent: 'amber' },
  { id: 'cd-go', startSec: 22.0, endSec: 23.85, kind: 'countdown', primary: 'TAKE OFF!', accent: 'gold' },
  { id: 'nabho-drop', startSec: 41.7, endSec: 44.95, kind: 'drop-title', primary: 'NABHOYODDHA', secondary: 'नभोयोद्धा', accent: 'gold' },
  { id: 'explore', startSec: 46.2, endSec: 54.4, kind: 'headline', primary: 'EXPLORE THE SKIES', secondary: '96 × 96 KM OPEN COASTAL WORLD', accent: 'cyan' },
  { id: 'feel', startSec: 61.2, endSec: 67.2, kind: 'headline', primary: 'FEEL THE SPEED', secondary: 'REAL-TIME FLIGHT PHYSICS & HUD', accent: 'cyan' },
  { id: 'master', startSec: 69.2, endSec: 75.5, kind: 'headline', primary: 'MASTER EVERY TURN', secondary: 'PRECISION CHECKPOINT INTERCEPT', accent: 'amber' },
  { id: 'own-sky', startSec: 82.0, endSec: 91.5, kind: 'headline', primary: 'OWN THE SKY', secondary: 'आसमान अपना है', accent: 'gold' },
  { id: 'triptych-1', startSec: 96.4, endSec: 103.0, kind: 'triptych', primary: 'YOUR AIRCRAFT', accent: 'silver' },
  { id: 'triptych-2', startSec: 103.0, endSec: 110.5, kind: 'triptych', primary: 'YOUR MISSION', accent: 'cyan' },
  { id: 'triptych-3', startSec: 110.5, endSec: 119.5, kind: 'triptych', primary: 'YOUR SKY', accent: 'gold' },
  { id: 'push', startSec: 124.5, endSec: 140.5, kind: 'headline', primary: 'PUSH YOUR LIMITS', secondary: 'MACH SUPERSONIC ENGAGEMENT', accent: 'crimson' },
  { id: 'beyond', startSec: 152.5, endSec: 162.4, kind: 'headline', primary: 'BEYOND THE HORIZON', secondary: 'उड़ने वालों को ज़मीन की ज़रूरत नहीं', accent: 'gold' },
  { id: 'ab-ready', startSec: 164.0, endSec: 170.75, kind: 'afterburner-ready', primary: 'AFTERBURNER READY', secondary: 'THROTTLE MAX · CLEAR FOR IGNITION', accent: 'crimson' },
  { id: 'unleash', startSec: 173.5, endSec: 183.4, kind: 'headline', primary: 'UNLEASH THE POWER', secondary: 'MAXIMUM VELOCITY', accent: 'amber' },
  { id: 'leg-1', startSec: 204.6, endSec: 208.8, kind: 'legend-word', primary: 'COURAGE', secondary: 'हौसला अपना', accent: 'silver' },
  { id: 'leg-2', startSec: 208.8, endSec: 212.2, kind: 'legend-word', primary: 'DESTINY', secondary: 'फ़ैसला अपना', accent: 'amber' },
  { id: 'leg-3', startSec: 212.2, endSec: 219.6, kind: 'legend-word', primary: 'THE SKY IS OURS', secondary: 'आसमान अपना', accent: 'gold' },
  { id: 'logo-reveal', startSec: 223.4, endSec: 235.0, kind: 'logo-reveal', primary: 'NABHOYODDHA', secondary: 'AERIAL COMBAT • NEXT-GEN FLIGHT', tertiary: 'नभोयोद्धा', accent: 'gold' },
  { id: 'endcard', startSec: 235.0, endSec: TRAILER_DURATION_SEC, kind: 'endcard', primary: 'TAKE FLIGHT.', secondary: 'RULE THE SKIES.', accent: 'gold' },
];

export function getSceneAtTime(t: number): TrailerSceneDef {
  const clamped = Math.max(0, Math.min(TRAILER_DURATION_SEC, t));
  for (let i = 0; i < TRAILER_SCENES.length; i += 1) {
    const s = TRAILER_SCENES[i];
    if (clamped >= s.startSec && clamped < s.endSec) return s;
  }
  return TRAILER_SCENES[TRAILER_SCENES.length - 1];
}

export function getActiveTextCues(t: number): TrailerTextCue[] {
  return TRAILER_TEXT_CUES.filter((c) => t >= c.startSec && t <= c.endSec);
}

/**
 * Returns 0..1 pulse peaking right on nearby beat transients for rhythmic visual accents.
 */
export function getBeatPulseAtTime(t: number): number {
  let best = 0;
  for (let i = 0; i < AUDIO_BEAT_MARKERS.length; i += 1) {
    const dt = t - AUDIO_BEAT_MARKERS[i];
    if (dt >= -0.04 && dt <= 0.34) {
      const p = dt < 0 ? 1 + dt / 0.04 : Math.exp(-dt * 9.5);
      if (p > best) best = p;
    }
  }
  return best;
}
