import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../services/firebase';
import type { StorySaveState, StorySettings } from './types';

const STORY_LOCAL_PREFIX = 'nabhoyoddha_story_s01_';
const STORY_SETTINGS_PREFIX = 'nabhoyoddha_story_settings_';

export function createDefaultStorySave(): StorySaveState {
  return {
    schemaVersion: 1,
    seasonId: 'season01',
    started: false,
    openingWatched: false,
    secretEndingUnlocked: false,
    currentChapterId: 'chapter-01',
    completedChapters: [],
    claimedRewards: [],
    collectedRecordings: [],
    watchedCinematics: [],
    decisions: {},
    storyXp: 0,
    playTimeSec: 0,
    lastCheckpoint: 'chapter-01:0',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultStorySettings(): StorySettings {
  return {
    difficulty: 'pilot',
    cinematicQuality: 'high',
    subtitleLanguage: 'hinglish',
    subtitleSize: 'medium',
    voiceLanguage: 'hinglish',
    voiceVolume: 0.75,
    scoreVolume: 0.6,
    sfxVolume: 0.85,
    radioEffects: true,
    autoCheckpoints: true,
    navigationAssist: true,
    reducedMotion: false,
    reducedFlashing: false,
    skipWatchedCinematics: false,
    cameraShake: true,
    controllerVibration: true,
  };
}

function ownerKey(uid: string | null | undefined, isGuest: boolean): string {
  return isGuest || !uid ? 'guest-local' : `user-${uid}`;
}

export function loadLocalStorySave(uid: string | null | undefined, isGuest: boolean): StorySaveState {
  try {
    const raw = localStorage.getItem(`${STORY_LOCAL_PREFIX}${ownerKey(uid, isGuest)}`);
    if (raw) {
      return { ...createDefaultStorySave(), ...(JSON.parse(raw) as Partial<StorySaveState>) };
    }
  } catch {
    // ignore storage read error
  }
  return createDefaultStorySave();
}

export function saveLocalStorySave(
  uid: string | null | undefined,
  isGuest: boolean,
  save: StorySaveState,
): void {
  try {
    localStorage.setItem(`${STORY_LOCAL_PREFIX}${ownerKey(uid, isGuest)}`, JSON.stringify(save));
  } catch {
    // ignore quota error
  }
}

export function loadLocalStorySettings(uid: string | null | undefined, isGuest: boolean): StorySettings {
  try {
    const raw = localStorage.getItem(`${STORY_SETTINGS_PREFIX}${ownerKey(uid, isGuest)}`);
    if (raw) {
      return { ...createDefaultStorySettings(), ...(JSON.parse(raw) as Partial<StorySettings>) };
    }
  } catch {
    // ignore
  }
  return createDefaultStorySettings();
}

export function saveLocalStorySettings(
  uid: string | null | undefined,
  isGuest: boolean,
  settings: StorySettings,
): void {
  try {
    localStorage.setItem(
      `${STORY_SETTINGS_PREFIX}${ownerKey(uid, isGuest)}`,
      JSON.stringify(settings),
    );
  } catch {
    // ignore
  }
}

/**
 * Syncs Season 01 story progression under owner-only player scope:
 * games/nabhoyoddha/players/{uid}/story/season01
 */
export async function syncStoryToCloud(uid: string, save: StorySaveState): Promise<boolean> {
  if (!db || !uid || uid === 'guest-local') return false;
  try {
    const ref = doc(db, 'games', 'nabhoyoddha', 'players', uid, 'story', 'season01');
    await setDoc(
      ref,
      {
        ...save,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function pullStoryFromCloud(uid: string): Promise<StorySaveState | null> {
  if (!db || !uid || uid === 'guest-local') return null;
  try {
    const ref = doc(db, 'games', 'nabhoyoddha', 'players', uid, 'story', 'season01');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ...createDefaultStorySave(),
      ...data,
      updatedAt:
        typeof data.updatedAt?.toDate === 'function'
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
