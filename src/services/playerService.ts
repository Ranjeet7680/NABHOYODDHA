import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { createDefaultSettings, computeRankAndLevel } from '../data/gameCatalog';
import type { GameModeId } from '../data/worldData';
import type {
  FlightRecord,
  FullSettings,
  MissionProgress,
  PilotProfile,
  UnlockedAchievement,
} from '../types/game';
import { db } from './firebase';

const GUEST_STORAGE_KEY = 'nabhoyoddha_guest_bundle_v1';
const AUTH_CACHE_PREFIX = 'nabhoyoddha_cloud_cache_';

export interface PlayerDataBundle {
  profile: PilotProfile;
  settings: FullSettings;
  flights: FlightRecord[];
  achievements: Record<string, UnlockedAchievement>;
  progress: Partial<Record<GameModeId, MissionProgress>>;
  discoveredWaypoints: string[];
  completedLessons: string[];
}

export function generateGuestCallsign(): string {
  const prefixes = ['VAYU', 'GARUDA', 'TEJAS', 'SURYA', 'RUDRA', 'ASTRA', 'TRISHUL', 'HIMA'];
  const num = Math.floor(10 + Math.random() * 89);
  return `${prefixes[Math.floor(Math.random() * prefixes.length)]}-${num}`;
}

export function createDefaultGuestBundle(): PlayerDataBundle {
  const now = new Date().toISOString();
  return {
    profile: {
      uid: 'guest-local',
      isGuest: true,
      callsign: generateGuestCallsign(),
      email: null,
      emailVerified: false,
      providerId: 'guest',
      avatarId: 'garuda',
      rank: 'SHISHYA',
      level: 1,
      xp: 0,
      totalFlights: 0,
      totalDistanceKm: 0,
      totalFlightTimeSec: 0,
      completedMissions: 0,
      selectedAircraft: 'vayu-mk1',
      selectedLivery: 'titanium-silver',
      createdAt: now,
      updatedAt: now,
      lastLogin: now,
    },
    settings: createDefaultSettings(),
    flights: [],
    achievements: {},
    progress: {},
    discoveredWaypoints: ['01'],
    completedLessons: [],
  };
}

export function loadGuestBundle(): PlayerDataBundle {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerDataBundle;
      return {
        ...createDefaultGuestBundle(),
        ...parsed,
        settings: mergeSettings(createDefaultSettings(), parsed.settings),
      };
    }
  } catch {
    // ignore storage errors
  }
  const fresh = createDefaultGuestBundle();
  saveGuestBundle(fresh);
  return fresh;
}

export function saveGuestBundle(bundle: PlayerDataBundle): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore quota errors
  }
}

export function mergeSettings(base: FullSettings, incoming?: Partial<FullSettings>): FullSettings {
  if (!incoming) return base;
  return {
    general: { ...base.general, ...incoming.general },
    graphics: {
      ...base.graphics,
      ...incoming.graphics,
      textureResolutions: {
        ...base.graphics.textureResolutions,
        ...incoming.graphics?.textureResolutions,
      },
      colorCorrection: {
        ...base.graphics.colorCorrection,
        ...incoming.graphics?.colorCorrection,
      },
      customVisualPresets: incoming.graphics?.customVisualPresets ?? base.graphics.customVisualPresets,
    },
    audio: { ...base.audio, ...incoming.audio },
    gameplay: { ...base.gameplay, ...incoming.gameplay },
    controls: {
      ...base.controls,
      ...incoming.controls,
      bindings: { ...base.controls.bindings, ...incoming.controls?.bindings },
      hudPositions: { ...base.controls.hudPositions, ...incoming.controls?.hudPositions },
      customHudLayouts: incoming.controls?.customHudLayouts ?? base.controls.customHudLayouts,
    },
    camera: { ...base.camera, ...incoming.camera },
    hud: { ...base.hud, ...incoming.hud },
    weather: { ...base.weather, ...incoming.weather },
    accessibility: { ...base.accessibility, ...incoming.accessibility },
    privacy: { ...base.privacy, ...incoming.privacy },
  };
}

function playerRootRef(uid: string) {
  if (!db) throw new Error('Firestore not initialized');
  // Strictly isolated under games/nabhoyoddha/players/{uid}
  return doc(db, 'games', 'nabhoyoddha', 'players', uid);
}

export function loadCachedUserBundle(uid: string): PlayerDataBundle | null {
  try {
    const raw = localStorage.getItem(`${AUTH_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as PlayerDataBundle;
  } catch {
    return null;
  }
}

export function cacheUserBundle(uid: string, bundle: PlayerDataBundle): void {
  try {
    localStorage.setItem(`${AUTH_CACHE_PREFIX}${uid}`, JSON.stringify(bundle));
  } catch {
    // ignore
  }
}

function buildLocalCloudFallbackBundle(
  params: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    providerId: string;
    callsign?: string;
    avatarId?: string;
  },
  now: string,
): PlayerDataBundle {
  const localBundle = createDefaultGuestBundle();
  localBundle.profile = {
    ...localBundle.profile,
    uid: params.uid,
    isGuest: false,
    email: params.email,
    emailVerified: params.emailVerified,
    providerId: params.providerId,
    callsign: (params.callsign || params.email?.split('@')[0] || generateGuestCallsign()).slice(0, 20).toUpperCase(),
    avatarId: params.avatarId || 'garuda',
    createdAt: now,
    updatedAt: now,
    lastLogin: now,
  };
  return localBundle;
}

export async function loadOrCreateCloudProfile(params: {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  providerId: string;
  callsign?: string;
  avatarId?: string;
}): Promise<{ bundle: PlayerDataBundle; isNewProfile: boolean; offlineFallback?: boolean }> {
  const now = new Date().toISOString();
  const baseDefaults = createDefaultSettings();

  if (!db) {
    const cached = loadCachedUserBundle(params.uid);
    if (cached) return { bundle: cached, isNewProfile: false, offlineFallback: true };
    return { bundle: buildLocalCloudFallbackBundle(params, now), isNewProfile: true, offlineFallback: true };
  }

  try {
    const root = playerRootRef(params.uid);
    const snap = await getDoc(root);

    if (!snap.exists()) {
      const initialProfile: PilotProfile = {
        uid: params.uid,
        isGuest: false,
        callsign: (params.callsign || params.email?.split('@')[0] || generateGuestCallsign()).slice(0, 20).toUpperCase(),
        email: params.email,
        emailVerified: params.emailVerified,
        providerId: params.providerId,
        avatarId: params.avatarId || 'garuda',
        rank: 'SHISHYA',
        level: 1,
        xp: 0,
        totalFlights: 0,
        totalDistanceKm: 0,
        totalFlightTimeSec: 0,
        completedMissions: 0,
        selectedAircraft: 'vayu-mk1',
        selectedLivery: 'titanium-silver',
        createdAt: now,
        updatedAt: now,
        lastLogin: now,
      };

      await setDoc(root, {
        uid: initialProfile.uid,
        isGuest: false,
        callsign: initialProfile.callsign,
        email: initialProfile.email,
        emailVerified: initialProfile.emailVerified,
        providerId: initialProfile.providerId,
        avatarId: initialProfile.avatarId,
        rank: initialProfile.rank,
        level: initialProfile.level,
        xp: 0,
        totalFlights: 0,
        totalDistance: 0,
        totalFlightTime: 0,
        completedMissions: 0,
        selectedAircraft: initialProfile.selectedAircraft,
        selectedLivery: initialProfile.selectedLivery,
        discoveredWaypoints: ['01'],
        completedLessons: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      });
      await Promise.all([
        setDoc(doc(root, 'settings', 'general'), { general: baseDefaults.general, audio: baseDefaults.audio, hud: baseDefaults.hud, accessibility: baseDefaults.accessibility, privacy: baseDefaults.privacy }),
        setDoc(doc(root, 'settings', 'graphics'), { graphics: baseDefaults.graphics, weather: baseDefaults.weather, camera: baseDefaults.camera }),
        setDoc(doc(root, 'settings', 'controls'), { controls: baseDefaults.controls, gameplay: baseDefaults.gameplay }),
      ]);

      const bundle: PlayerDataBundle = {
        profile: initialProfile,
        settings: baseDefaults,
        flights: [],
        achievements: {},
        progress: {},
        discoveredWaypoints: ['01'],
        completedLessons: [],
      };
      cacheUserBundle(params.uid, bundle);
      return { bundle, isNewProfile: true };
    }

    const data = snap.data();
    const [genSnap, gfxSnap, ctrlSnap, flightsSnap, achSnap, progSnap] = await Promise.all([
      getDoc(doc(root, 'settings', 'general')),
      getDoc(doc(root, 'settings', 'graphics')),
      getDoc(doc(root, 'settings', 'controls')),
      getDocs(query(collection(root, 'flights'), orderBy('timestamp', 'desc'), limit(50))),
      getDocs(collection(root, 'achievements')),
      getDocs(collection(root, 'progress')),
    ]);

    const mergedSettings = mergeSettings(baseDefaults, {
      ...(genSnap.exists() ? genSnap.data() : {}),
      ...(gfxSnap.exists() ? gfxSnap.data() : {}),
      ...(ctrlSnap.exists() ? ctrlSnap.data() : {}),
    });

    const flights: FlightRecord[] = [];
    flightsSnap.forEach((d) => flights.push(d.data() as FlightRecord));

    const achievements: Record<string, UnlockedAchievement> = {};
    achSnap.forEach((d) => {
      achievements[d.id] = d.data() as UnlockedAchievement;
    });

    const progress: Partial<Record<GameModeId, MissionProgress>> = {};
    progSnap.forEach((d) => {
      progress[d.id as GameModeId] = d.data() as MissionProgress;
    });

    const xp = Number(data.xp ?? 0);
    const { rank, level } = computeRankAndLevel(xp);

    const profile: PilotProfile = {
      uid: params.uid,
      isGuest: false,
      callsign: String(data.callsign ?? 'VAYU-01'),
      email: params.email,
      emailVerified: params.emailVerified,
      providerId: params.providerId,
      avatarId: String(data.avatarId ?? 'garuda'),
      rank,
      level,
      xp,
      totalFlights: Number(data.totalFlights ?? 0),
      totalDistanceKm: Number(data.totalDistance ?? data.totalDistanceKm ?? 0),
      totalFlightTimeSec: Number(data.totalFlightTime ?? data.totalFlightTimeSec ?? 0),
      completedMissions: Number(data.completedMissions ?? 0),
      selectedAircraft: String(data.selectedAircraft ?? 'vayu-mk1'),
      selectedLivery: (data.selectedLivery as PilotProfile['selectedLivery']) ?? 'titanium-silver',
      createdAt: typeof data.createdAt?.toDate === 'function' ? data.createdAt.toDate().toISOString() : now,
      updatedAt: now,
      lastLogin: now,
    };

    void setDoc(root, { lastLogin: serverTimestamp(), emailVerified: params.emailVerified }, { merge: true }).catch(() => {});

    const bundle: PlayerDataBundle = {
      profile,
      settings: mergedSettings,
      flights,
      achievements,
      progress,
      discoveredWaypoints: Array.isArray(data.discoveredWaypoints) ? data.discoveredWaypoints : ['01'],
      completedLessons: Array.isArray(data.completedLessons) ? data.completedLessons : [],
    };
    cacheUserBundle(params.uid, bundle);
    return { bundle, isNewProfile: false };
  } catch (err) {
    const cached = loadCachedUserBundle(params.uid);
    if (cached) {
      return {
        bundle: {
          ...cached,
          profile: {
            ...cached.profile,
            email: params.email ?? cached.profile.email,
            emailVerified: params.emailVerified,
            lastLogin: now,
          },
        },
        isNewProfile: false,
        offlineFallback: true,
      };
    }
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'unavailable' || code === 'failed-precondition' || code === 'permission-denied') {
      const fallback = buildLocalCloudFallbackBundle(params, now);
      cacheUserBundle(params.uid, fallback);
      return { bundle: fallback, isNewProfile: false, offlineFallback: true };
    }
    throw err;
  }
}

export async function syncCloudProfileAndMeta(
  uid: string,
  profile: PilotProfile,
  discoveredWaypoints: string[],
  completedLessons: string[],
): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  await setDoc(
    root,
    {
      uid,
      callsign: profile.callsign,
      avatarId: profile.avatarId,
      rank: profile.rank,
      level: profile.level,
      xp: profile.xp,
      totalFlights: profile.totalFlights,
      totalDistance: profile.totalDistanceKm,
      totalFlightTime: profile.totalFlightTimeSec,
      completedMissions: profile.completedMissions,
      selectedAircraft: profile.selectedAircraft,
      selectedLivery: profile.selectedLivery,
      discoveredWaypoints,
      completedLessons,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function syncCloudSettings(uid: string, settings: FullSettings): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  await Promise.all([
    setDoc(doc(root, 'settings', 'general'), {
      general: settings.general,
      audio: settings.audio,
      hud: settings.hud,
      accessibility: settings.accessibility,
      privacy: settings.privacy,
    }),
    setDoc(doc(root, 'settings', 'graphics'), {
      graphics: settings.graphics,
      weather: settings.weather,
      camera: settings.camera,
    }),
    setDoc(doc(root, 'settings', 'controls'), {
      controls: settings.controls,
      gameplay: settings.gameplay,
    }),
  ]);
}

export async function syncCloudFlight(uid: string, flight: FlightRecord): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  await setDoc(doc(root, 'flights', flight.id), flight);
}

export async function syncCloudAchievement(uid: string, ach: UnlockedAchievement): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  await setDoc(doc(root, 'achievements', ach.id), ach, { merge: true });
}

export async function syncCloudMissionProgress(uid: string, prog: MissionProgress): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  await setDoc(doc(root, 'progress', prog.missionId), prog, { merge: true });
}

export async function resetOnlyNabhoyoddhaCloudData(uid: string): Promise<void> {
  if (!db) return;
  const root = playerRootRef(uid);
  const [settingsSnap, progsSnap] = await Promise.all([
    getDocs(collection(root, 'settings')),
    getDocs(collection(root, 'progress')),
  ]);
  await Promise.allSettled([
    ...settingsSnap.docs.map((d) => deleteDoc(d.ref)),
    ...progsSnap.docs.map((d) => deleteDoc(d.ref)),
    setDoc(
      root,
      {
        uid,
        rank: 'SHISHYA',
        level: 1,
        xp: 0,
        totalFlights: 0,
        totalDistance: 0,
        totalFlightTime: 0,
        completedMissions: 0,
        selectedAircraft: 'vayu-mk1',
        selectedLivery: 'titanium-silver',
        discoveredWaypoints: ['01'],
        completedLessons: [],
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ),
  ]);
  localStorage.removeItem(`${AUTH_CACHE_PREFIX}${uid}`);
}
