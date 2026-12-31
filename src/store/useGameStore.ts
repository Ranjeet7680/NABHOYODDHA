import { create } from 'zustand';
import {
  ACHIEVEMENTS,
  computeRankAndLevel,
  createDefaultSettings,
} from '../data/gameCatalog';
import type { CustomFlightRoute, GameModeId } from '../data/worldData';
import { configureAnalytics, trackGameEvent } from '../services/analyticsService';
import {
  loginWithEmail,
  loginWithGoogle,
  logoutUser,
  mapAuthError,
  registerWithEmail,
  resolveRedirectSignIn,
  subscribeAuth,
} from '../services/authService';
import {
  cacheUserBundle,
  createDefaultGuestBundle,
  generateGuestCallsign,
  loadCachedUserBundle,
  loadGuestBundle,
  loadOrCreateCloudProfile,
  mergeSettings,
  resetOnlyNabhoyoddhaCloudData,
  saveGuestBundle,
  syncCloudAchievement,
  syncCloudFlight,
  syncCloudMissionProgress,
  syncCloudProfileAndMeta,
  syncCloudSettings,
  type PlayerDataBundle,
} from '../services/playerService';
import type {
  AircraftCustomizationConfig,
  SavedCustomLivery,
} from '../game/customization/types';
import {
  deleteSavedLiveryFromCloud,
  getAircraftConfigOrDefault,
  loadLocalAircraftConfigs,
  loadLocalSavedLiveries,
  pullCloudCustomizations,
  saveLocalAircraftConfig,
  saveLocalSavedLiveries,
} from '../game/customization/CustomizationStorage';
import { LiveryManager } from '../game/customization/LiveryManager';
import {
  computeRankTitleFromRp,
  createDefaultLobbyProgression,
  loadLobbyProgression,
  pullLobbyProgressionFromCloud,
  saveLobbyProgressionLocal,
  STORE_ITEMS,
  syncLobbyProgressionToCloud,
} from '../game/progression/LobbyProgression';
import type {
  FlightRecord,
  FullSettings,
  LiveryId,
  LobbyProgressionState,
  MissionProgress,
  PilotProfile,
  SquadModeId,
  UnlockedAchievement,
} from '../types/game';

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'guest';

export interface NotificationBanner {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'achievement' | 'warning' | 'success';
}

export interface LastFlightSummary {
  record: FlightRecord;
  crashReason?: string;
  lastCheckpoint?: string;
  recoveryTip?: string;
  newlyUnlockedIds: string[];
}

interface GameStoreState {
  booted: boolean;
  splashSeen: boolean;
  loadingDone: boolean;
  authReady: boolean;
  authMode: 'none' | 'guest' | 'firebase';
  authError: string | null;
  cloudSync: CloudSyncState;
  isOnline: boolean;

  profile: PilotProfile;
  settings: FullSettings;
  flights: FlightRecord[];
  achievements: Record<string, UnlockedAchievement>;
  progress: Partial<Record<GameModeId, MissionProgress>>;
  discoveredWaypoints: string[];
  completedLessons: string[];

  selectedMission: GameModeId;
  departureWaypoint: string;
  customRouteWaypoints: string[];
  savedCustomRoutes: CustomFlightRoute[];
  lobbyState: LobbyProgressionState;
  activeAircraftConfig: AircraftCustomizationConfig;
  aircraftConfigs: Record<string, AircraftCustomizationConfig>;
  savedCustomLiveries: SavedCustomLivery[];
  lastFlightSummary: LastFlightSummary | null;
  notifications: NotificationBanner[];

  // Guest-to-cloud migration prompt
  pendingGuestImport: PlayerDataBundle | null;
  pendingAuthMeta: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    providerId: string;
  } | null;

  // PWA install event
  deferredInstallPrompt: BeforeInstallPromptEvent | null;

  // Actions
  initApp: () => () => void;
  setSplashSeen: (seen: boolean) => void;
  setLoadingDone: (done: boolean) => void;
  setSelectedMission: (mode: GameModeId, departureWp?: string) => void;
  setCustomRouteWaypoints: (waypointIds: string[]) => void;
  saveCustomRoute: (route: CustomFlightRoute) => void;
  deleteCustomRoute: (routeId: string) => void;
  clearCustomRoute: () => void;
  setSquadMode: (squadMode: SquadModeId) => void;
  claimDailyMission: (missionId: string) => void;
  purchaseStoreItem: (itemId: string) => boolean;
  equipFlarePack: (flareId: string) => void;
  joinClan: (clan: { id: string; name: string; tag: string }) => void;
  enterGuestMode: () => void;
  signInEmail: (email: string, password: string, remember: boolean) => Promise<void>;
  registerEmail: (callsign: string, email: string, password: string, avatarId: string) => Promise<void>;
  signInGoogle: (remember?: boolean) => Promise<boolean>;
  signOutSession: () => Promise<void>;
  resolveGuestImport: (importGuest: boolean) => Promise<void>;
  updateProfile: (partial: Partial<PilotProfile>) => void;
  setLivery: (livery: LiveryId) => void;
  setSelectedAircraft: (aircraftId: string, aircraftName?: string) => void;
  saveAircraftCustomization: (config: AircraftCustomizationConfig, syncCloud?: boolean) => Promise<void>;
  saveCustomLiveryPreset: (name: string, config: AircraftCustomizationConfig) => Promise<SavedCustomLivery>;
  deleteCustomLiveryPreset: (liveryId: string) => Promise<void>;
  updateSettings: (partial: Partial<FullSettings>) => void;
  restoreSettingsCategory: (cat: keyof FullSettings) => void;
  restoreAllSettings: () => void;
  completeLesson: (lessonId: string, xpReward: number) => void;
  discoverWaypoint: (wpId: string) => void;
  recordFlight: (input: {
    flightId: string;
    missionId: GameModeId;
    missionName: string;
    durationSec: number;
    distanceKm: number;
    maxSpeedKmh: number;
    checkpointsCompleted: number;
    totalCheckpoints: number;
    stuntScore: number;
    penaltiesSec: number;
    result: 'completed' | 'failed' | 'aborted';
    assisted: boolean;
    stars: number;
    crashReason?: string;
    lastCheckpoint?: string;
    recoveryTip?: string;
    maxGLoad?: number;
    minAglOverSea?: number;
    enteredClouds?: boolean;
    nightFlight?: boolean;
    adverseWeather?: boolean;
    camerasUsedCount?: number;
  }) => void;
  unlockAchievement: (id: string) => boolean;
  pushNotification: (n: Omit<NotificationBanner, 'id'>) => void;
  dismissNotification: (id: string) => void;
  clearAuthError: () => void;
  resetAllProgress: () => Promise<void>;
  exportAllDataJson: () => string;
  setDeferredInstallPrompt: (e: BeforeInstallPromptEvent | null) => void;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let settingsDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const recordedFlightIds = new Set<string>();

function persistBundleLocal(state: GameStoreState) {
  const bundle: PlayerDataBundle = {
    profile: state.profile,
    settings: state.settings,
    flights: state.flights,
    achievements: state.achievements,
    progress: state.progress,
    discoveredWaypoints: state.discoveredWaypoints,
    completedLessons: state.completedLessons,
  };
  if (state.authMode === 'guest') {
    saveGuestBundle(bundle);
  } else if (state.authMode === 'firebase' && state.profile.uid) {
    cacheUserBundle(state.profile.uid, bundle);
  }
}

const GUEST_SESSION_KEY = 'nabhoyoddha_guest_active';
const initialGuest = loadGuestBundle();
const hasSavedGuestSession = typeof localStorage !== 'undefined' && localStorage.getItem(GUEST_SESSION_KEY) === '1';

const CUSTOM_ROUTES_KEY = 'nabhoyoddha_custom_routes_v1';
function loadCustomRoutes(): CustomFlightRoute[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ROUTES_KEY);
    return raw ? (JSON.parse(raw) as CustomFlightRoute[]) : [];
  } catch {
    return [];
  }
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  booted: false,
  splashSeen: !initialGuest.settings.general.startupAnimation,
  loadingDone: false,
  authReady: false,
  authMode: hasSavedGuestSession ? 'guest' : 'none',
  authError: null,
  cloudSync: 'guest',
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,

  profile: initialGuest.profile,
  settings: initialGuest.settings,
  flights: initialGuest.flights,
  achievements: initialGuest.achievements,
  progress: initialGuest.progress,
  discoveredWaypoints: initialGuest.discoveredWaypoints,
  completedLessons: initialGuest.completedLessons,

  selectedMission: 'free-flight',
  departureWaypoint: '01',
  customRouteWaypoints: [],
  savedCustomRoutes: loadCustomRoutes(),
  lobbyState: loadLobbyProgression(initialGuest.profile.uid),
  activeAircraftConfig: getAircraftConfigOrDefault(
    initialGuest.profile.uid,
    true,
    initialGuest.profile.selectedAircraft,
    'VAYU MK-I NABHOYODDHA',
    initialGuest.profile.callsign,
  ),
  aircraftConfigs: loadLocalAircraftConfigs(initialGuest.profile.uid, true),
  savedCustomLiveries: loadLocalSavedLiveries(initialGuest.profile.uid, true),
  lastFlightSummary: null,
  notifications: [],

  pendingGuestImport: null,
  pendingAuthMeta: null,
  deferredInstallPrompt: null,

  initApp: () => {
    const onOnline = () => set({ isOnline: true });
    const onOffline = () => set({ isOnline: false, cloudSync: get().authMode === 'firebase' ? 'offline' : 'guest' });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      set({ deferredInstallPrompt: e as BeforeInstallPromptEvent });
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    void resolveRedirectSignIn((msg) => set({ authError: msg }));

    const unsubAuth = subscribeAuth(async (user) => {
      if (!user) {
        const guest = loadGuestBundle();
        const keepGuest = get().authMode === 'guest' || localStorage.getItem(GUEST_SESSION_KEY) === '1';
        set({
          authReady: true,
          booted: true,
          authMode: keepGuest ? 'guest' : 'none',
          cloudSync: 'guest',
          profile: guest.profile,
          settings: guest.settings,
          flights: guest.flights,
          achievements: guest.achievements,
          progress: guest.progress,
          discoveredWaypoints: guest.discoveredWaypoints,
          completedLessons: guest.completedLessons,
          lobbyState: loadLobbyProgression(guest.profile.uid),
          aircraftConfigs: loadLocalAircraftConfigs(guest.profile.uid, true),
          savedCustomLiveries: loadLocalSavedLiveries(guest.profile.uid, true),
          activeAircraftConfig: getAircraftConfigOrDefault(
            guest.profile.uid,
            true,
            guest.profile.selectedAircraft,
            'VAYU MK-I NABHOYODDHA',
            guest.profile.callsign,
          ),
        });
        return;
      }

      try {
        set({ cloudSync: 'syncing' });
        const { bundle, isNewProfile, offlineFallback } = await loadOrCreateCloudProfile({
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          providerId: user.providerData[0]?.providerId ?? 'password',
          callsign: user.displayName ?? undefined,
        });

        const guest = loadGuestBundle();
        const hasGuestProgress =
          guest.flights.length > 0 || guest.profile.xp > 0 || Object.keys(guest.achievements).length > 0;

        set({
          authReady: true,
          booted: true,
          authMode: 'firebase',
          cloudSync: offlineFallback ? 'offline' : 'synced',
          profile: bundle.profile,
          settings: bundle.settings,
          flights: bundle.flights,
          achievements: bundle.achievements,
          progress: bundle.progress,
          discoveredWaypoints: bundle.discoveredWaypoints,
          completedLessons: bundle.completedLessons,
          lobbyState: loadLobbyProgression(user.uid),
          pendingGuestImport: hasGuestProgress && !isNewProfile ? guest : hasGuestProgress && isNewProfile ? guest : null,
          pendingAuthMeta: {
            uid: user.uid,
            email: user.email,
            emailVerified: user.emailVerified,
            providerId: user.providerData[0]?.providerId ?? 'password',
          },
        });
        void configureAnalytics(bundle.settings.privacy.analyticsConsent);
        void pullCloudCustomizations(user.uid).then(({ aircraft, liveries }) => {
          const localA = loadLocalAircraftConfigs(user.uid, false);
          const mergedA = { ...localA, ...aircraft };
          for (const cfg of Object.values(mergedA)) {
            saveLocalAircraftConfig(user.uid, false, cfg);
          }
          const localL = loadLocalSavedLiveries(user.uid, false);
          const livMap = new Map(localL.map((l) => [l.liveryId, l]));
          for (const l of liveries) livMap.set(l.liveryId, l);
          const mergedL = Array.from(livMap.values());
          saveLocalSavedLiveries(user.uid, false, mergedL);
          const cur = get();
          set({
            aircraftConfigs: mergedA,
            savedCustomLiveries: mergedL,
            activeAircraftConfig:
              mergedA[cur.profile.selectedAircraft] ??
              getAircraftConfigOrDefault(
                user.uid,
                false,
                cur.profile.selectedAircraft,
                cur.profile.selectedAircraft,
                cur.profile.callsign,
              ),
          });
        });
        void pullLobbyProgressionFromCloud(user.uid, loadLobbyProgression(user.uid)).then((mergedLobby) => {
          set({ lobbyState: mergedLobby });
        });
      } catch (err) {
        const cached = loadCachedUserBundle(user.uid);
        set({
          authReady: true,
          booted: true,
          authMode: 'firebase',
          cloudSync: 'offline',
          authError: mapAuthError(err),
          ...(cached
            ? {
                profile: cached.profile,
                settings: cached.settings,
                flights: cached.flights,
                achievements: cached.achievements,
                progress: cached.progress,
                discoveredWaypoints: cached.discoveredWaypoints,
                completedLessons: cached.completedLessons,
              }
            : {}),
          pendingAuthMeta: {
            uid: user.uid,
            email: user.email,
            emailVerified: user.emailVerified,
            providerId: user.providerData[0]?.providerId ?? 'password',
          },
        });
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      unsubAuth();
    };
  },

  setSplashSeen: (seen) => set({ splashSeen: seen }),
  setLoadingDone: (done) => set({ loadingDone: done }),
  setSelectedMission: (mode, departureWp) =>
    set((s) => ({ selectedMission: mode, departureWaypoint: departureWp ?? s.departureWaypoint })),

  setCustomRouteWaypoints: (waypointIds) => set({ customRouteWaypoints: waypointIds }),

  saveCustomRoute: (route) =>
    set((s) => {
      const next = [route, ...s.savedCustomRoutes.filter((r) => r.id !== route.id)].slice(0, 12);
      try {
        localStorage.setItem(CUSTOM_ROUTES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return { savedCustomRoutes: next, customRouteWaypoints: route.waypointIds };
    }),

  deleteCustomRoute: (routeId) =>
    set((s) => {
      const next = s.savedCustomRoutes.filter((r) => r.id !== routeId);
      try {
        localStorage.setItem(CUSTOM_ROUTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { savedCustomRoutes: next };
    }),

  clearCustomRoute: () => set({ customRouteWaypoints: [] }),

  enterGuestMode: () => {
    localStorage.setItem(GUEST_SESSION_KEY, '1');
    const guest = loadGuestBundle();
    set({
      authMode: 'guest',
      cloudSync: 'guest',
      authError: null,
      profile: guest.profile,
      settings: guest.settings,
      flights: guest.flights,
      achievements: guest.achievements,
      progress: guest.progress,
      discoveredWaypoints: guest.discoveredWaypoints,
      completedLessons: guest.completedLessons,
    });
  },

  signInEmail: async (email, password, remember) => {
    set({ authError: null });
    try {
      await loginWithEmail(email, password, remember);
      trackGameEvent('login', { method: 'email' });
    } catch (err) {
      set({ authError: mapAuthError(err) });
      throw err;
    }
  },

  registerEmail: async (callsign, email, password, avatarId) => {
    set({ authError: null });
    try {
      const user = await registerWithEmail(email, password);
      const { bundle, offlineFallback } = await loadOrCreateCloudProfile({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        providerId: 'password',
        callsign,
        avatarId,
      });
      set({
        authMode: 'firebase',
        cloudSync: offlineFallback ? 'offline' : 'synced',
        profile: bundle.profile,
        settings: bundle.settings,
        flights: bundle.flights,
        achievements: bundle.achievements,
        progress: bundle.progress,
        discoveredWaypoints: bundle.discoveredWaypoints,
        completedLessons: bundle.completedLessons,
      });
      trackGameEvent('sign_up', { method: 'email' });
    } catch (err) {
      set({ authError: mapAuthError(err) });
      throw err;
    }
  },

  signInGoogle: async (remember = true) => {
    set({ authError: null });
    try {
      const user = await loginWithGoogle(remember);
      if (user) {
        trackGameEvent('login', { method: 'google' });
        return true;
      }
      return false;
    } catch (err) {
      set({ authError: mapAuthError(err) });
      throw err;
    }
  },

  signOutSession: async () => {
    localStorage.removeItem(GUEST_SESSION_KEY);
    await logoutUser();
    const guest = loadGuestBundle();
    set({
      authMode: 'none',
      cloudSync: 'guest',
      authError: null,
      pendingGuestImport: null,
      profile: guest.profile,
      settings: guest.settings,
      flights: guest.flights,
      achievements: guest.achievements,
      progress: guest.progress,
    });
  },

  resolveGuestImport: async (importGuest) => {
    const { pendingGuestImport, profile, flights, achievements, progress, discoveredWaypoints, completedLessons, authMode } = get();
    if (!pendingGuestImport || authMode !== 'firebase') {
      set({ pendingGuestImport: null });
      return;
    }

    if (importGuest) {
      const mergedXp = profile.xp + pendingGuestImport.profile.xp;
      const { rank, level } = computeRankAndLevel(mergedXp);
      const mergedProfile: PilotProfile = {
        ...profile,
        xp: mergedXp,
        rank,
        level,
        totalFlights: profile.totalFlights + pendingGuestImport.profile.totalFlights,
        totalDistanceKm: Number((profile.totalDistanceKm + pendingGuestImport.profile.totalDistanceKm).toFixed(1)),
        totalFlightTimeSec: profile.totalFlightTimeSec + pendingGuestImport.profile.totalFlightTimeSec,
        completedMissions: profile.completedMissions + pendingGuestImport.profile.completedMissions,
      };
      const existingIds = new Set(flights.map((f) => f.id));
      const mergedFlights = [
        ...flights,
        ...pendingGuestImport.flights.filter((f) => !existingIds.has(f.id)),
      ].slice(0, 60);
      const mergedAchievements = { ...pendingGuestImport.achievements, ...achievements };
      const mergedWaypoints = Array.from(new Set([...discoveredWaypoints, ...pendingGuestImport.discoveredWaypoints]));
      const mergedLessons = Array.from(new Set([...completedLessons, ...pendingGuestImport.completedLessons]));

      set({
        profile: mergedProfile,
        flights: mergedFlights,
        achievements: mergedAchievements,
        progress: { ...pendingGuestImport.progress, ...progress },
        discoveredWaypoints: mergedWaypoints,
        completedLessons: mergedLessons,
        pendingGuestImport: null,
      });

      persistBundleLocal(get());
      await syncCloudProfileAndMeta(profile.uid, mergedProfile, mergedWaypoints, mergedLessons);
      for (const f of pendingGuestImport.flights) {
        if (!existingIds.has(f.id)) await syncCloudFlight(profile.uid, f);
      }
      for (const a of Object.values(pendingGuestImport.achievements)) {
        if (!achievements[a.id]) await syncCloudAchievement(profile.uid, a);
      }
    } else {
      set({ pendingGuestImport: null });
    }

    // Clear guest local progress once resolved so prompt doesn't repeat endlessly
    const freshGuest = createDefaultGuestBundle();
    freshGuest.profile.callsign = generateGuestCallsign();
    saveGuestBundle(freshGuest);
  },

  updateProfile: (partial) => {
    set((s) => {
      const nextXp = partial.xp ?? s.profile.xp;
      const { rank, level } = computeRankAndLevel(nextXp);
      const next: PilotProfile = {
        ...s.profile,
        ...partial,
        rank,
        level,
        updatedAt: new Date().toISOString(),
      };
      return { profile: next };
    });
    const st = get();
    persistBundleLocal(st);
    if (st.authMode === 'firebase' && st.settings.general.cloudSync) {
      void syncCloudProfileAndMeta(st.profile.uid, st.profile, st.discoveredWaypoints, st.completedLessons);
    }
  },

  setLivery: (livery) => {
    get().updateProfile({ selectedLivery: livery });
  },

  setSelectedAircraft: (aircraftId, aircraftName = aircraftId) => {
    const st = get();
    const isGuest = st.authMode !== 'firebase';
    const nextCfg =
      st.aircraftConfigs[aircraftId] ??
      getAircraftConfigOrDefault(st.profile.uid, isGuest, aircraftId, aircraftName, st.profile.callsign);
    st.updateProfile({ selectedAircraft: aircraftId, selectedLivery: nextCfg.skinId });
    set({ activeAircraftConfig: nextCfg });
  },

  saveAircraftCustomization: async (config, syncCloud = true) => {
    const st = get();
    const isGuest = st.authMode !== 'firebase';
    saveLocalAircraftConfig(st.profile.uid, isGuest, config);
    const updatedMap = { ...st.aircraftConfigs, [config.aircraftId]: config };
    set({
      aircraftConfigs: updatedMap,
      activeAircraftConfig: config,
    });
    if (config.aircraftId === st.profile.selectedAircraft) {
      st.updateProfile({ selectedLivery: config.skinId });
    }
    if (syncCloud && !isGuest) {
      set({ cloudSync: 'syncing' });
      const ok = await LiveryManager.persistConfig(st.profile.uid, false, config);
      set({ cloudSync: ok.cloudSynced ? 'synced' : 'offline' });
    }
  },

  saveCustomLiveryPreset: async (name, config) => {
    const st = get();
    const isGuest = st.authMode !== 'firebase';
    const entry = await LiveryManager.saveCustomLivery(st.profile.uid, isGuest, name, config);
    set({ savedCustomLiveries: [entry, ...st.savedCustomLiveries] });
    return entry;
  },

  deleteCustomLiveryPreset: async (liveryId) => {
    const st = get();
    const isGuest = st.authMode !== 'firebase';
    const next = st.savedCustomLiveries.filter((l) => l.liveryId !== liveryId);
    saveLocalSavedLiveries(st.profile.uid, isGuest, next);
    set({ savedCustomLiveries: next });
    if (!isGuest) {
      await deleteSavedLiveryFromCloud(st.profile.uid, liveryId);
    }
  },

  updateSettings: (partial) => {
    set((s) => ({ settings: mergeSettings(s.settings, partial) }));
    const st = get();
    persistBundleLocal(st);
    if (partial.privacy?.analyticsConsent !== undefined) {
      void configureAnalytics(partial.privacy.analyticsConsent);
    }
    if (st.authMode === 'firebase' && st.settings.general.cloudSync) {
      if (settingsDebounceTimer) clearTimeout(settingsDebounceTimer);
      set({ cloudSync: 'syncing' });
      settingsDebounceTimer = setTimeout(() => {
        const cur = get();
        void syncCloudSettings(cur.profile.uid, cur.settings)
          .then(() => set({ cloudSync: 'synced' }))
          .catch(() => set({ cloudSync: 'offline' }));
      }, 650);
    }
  },

  restoreSettingsCategory: (cat) => {
    const defaults = createDefaultSettings();
    get().updateSettings({ [cat]: defaults[cat] } as Partial<FullSettings>);
  },

  restoreAllSettings: () => {
    const defaults = createDefaultSettings();
    set({ settings: defaults });
    persistBundleLocal(get());
    const st = get();
    if (st.authMode === 'firebase') {
      void syncCloudSettings(st.profile.uid, defaults);
    }
  },

  completeLesson: (lessonId, xpReward) => {
    const st = get();
    if (st.completedLessons.includes(lessonId)) return;
    const nextLessons = [...st.completedLessons, lessonId];
    set({ completedLessons: nextLessons });
    st.updateProfile({ xp: st.profile.xp + xpReward });
    if (nextLessons.length >= 8) {
      st.unlockAchievement('academy-grad');
    }
    st.pushNotification({
      title: 'Lesson Complete',
      message: `+${xpReward} XP awarded for Training Lesson`,
      type: 'success',
    });
  },

  discoverWaypoint: (wpId) => {
    const st = get();
    if (!st.discoveredWaypoints.includes(wpId)) {
      const nextWps = [...st.discoveredWaypoints, wpId];
      set({ discoveredWaypoints: nextWps });
      persistBundleLocal(get());
      if (wpId === '02') st.unlockAchievement('bridge-runner');
      if (wpId === '03') st.unlockAchievement('maya-skyline');
      if (wpId === '06') st.unlockAchievement('beacon-watch');
      if (wpId === '09') st.unlockAchievement('jal-mist');
      if (wpId === '11') st.unlockAchievement('mountain-rider');
      if (wpId === '12') st.unlockAchievement('surya-edge');
      if (nextWps.length >= 12) st.unlockAchievement('sky-explorer');
    }
  },

  unlockAchievement: (id) => {
    const st = get();
    if (st.achievements[id]?.xpAwarded) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    const entry: UnlockedAchievement = {
      id,
      unlockedAt: new Date().toISOString(),
      progress: def.target,
      xpAwarded: true,
    };
    const nextAchs = { ...st.achievements, [id]: entry };
    const nextXp = st.profile.xp + def.xpReward;
    const { rank, level } = computeRankAndLevel(nextXp);
    set({
      achievements: nextAchs,
      profile: { ...st.profile, xp: nextXp, rank, level },
    });
    persistBundleLocal(get());
    get().pushNotification({
      title: `Achievement Unlocked: ${def.title}`,
      message: `+${def.xpReward} XP · ${def.description}`,
      type: 'achievement',
    });
    if (st.authMode === 'firebase' && st.settings.general.cloudSync) {
      void syncCloudAchievement(st.profile.uid, entry);
      void syncCloudProfileAndMeta(st.profile.uid, get().profile, st.discoveredWaypoints, st.completedLessons);
    }
    trackGameEvent('unlock_achievement', { achievement_id: id });
    return true;
  },

  recordFlight: (input) => {
    if (recordedFlightIds.has(input.flightId)) return;
    recordedFlightIds.add(input.flightId);

    const st = get();
    const prevProg = st.progress[input.missionId];
    const totalTimeWithPen = input.durationSec + input.penaltiesSec;
    const isCompetitiveBest =
      input.result === 'completed' &&
      !input.assisted &&
      (prevProg?.bestTimeSec === null || prevProg?.bestTimeSec === undefined || totalTimeWithPen < prevProg.bestTimeSec);

    const xpEarned =
      input.result === 'completed'
        ? Math.round(80 + input.distanceKm * 3 + input.stars * 45 + input.checkpointsCompleted * 15)
        : Math.round(20 + input.distanceKm * 1.5);

    const record: FlightRecord = {
      id: input.flightId,
      timestamp: new Date().toISOString(),
      missionId: input.missionId,
      missionName: input.missionName,
      aircraftId: st.profile.selectedAircraft,
      liveryId: st.profile.selectedLivery,
      durationSec: Number(input.durationSec.toFixed(1)),
      distanceKm: Number(input.distanceKm.toFixed(1)),
      maxSpeedKmh: Math.round(input.maxSpeedKmh),
      checkpointsCompleted: input.checkpointsCompleted,
      totalCheckpoints: input.totalCheckpoints,
      stuntScore: input.stuntScore,
      penaltiesSec: input.penaltiesSec,
      result: input.result,
      personalBest: isCompetitiveBest,
      assisted: input.assisted,
      xpEarned,
      stars: input.stars,
    };

    const nextProg: MissionProgress = {
      missionId: input.missionId,
      attempts: (prevProg?.attempts ?? 0) + 1,
      completions: (prevProg?.completions ?? 0) + (input.result === 'completed' ? 1 : 0),
      bestTimeSec: isCompetitiveBest ? Number(totalTimeWithPen.toFixed(1)) : (prevProg?.bestTimeSec ?? null),
      bestStars: Math.max(prevProg?.bestStars ?? 0, input.stars),
      cleanRuns: (prevProg?.cleanRuns ?? 0) + (input.result === 'completed' && input.penaltiesSec === 0 ? 1 : 0),
      lastPlayedAt: record.timestamp,
    };

    const nextTotalFlights = st.profile.totalFlights + 1;
    const nextDist = Number((st.profile.totalDistanceKm + input.distanceKm).toFixed(1));
    const nextTime = Math.round(st.profile.totalFlightTimeSec + input.durationSec);
    const nextCompleted = st.profile.completedMissions + (input.result === 'completed' ? 1 : 0);
    const nextXp = st.profile.xp + xpEarned;
    const { rank, level } = computeRankAndLevel(nextXp);

    const beforeAchKeys = new Set(Object.keys(st.achievements));

    set({
      flights: [record, ...st.flights].slice(0, 60),
      progress: { ...st.progress, [input.missionId]: nextProg },
      profile: {
        ...st.profile,
        xp: nextXp,
        rank,
        level,
        totalFlights: nextTotalFlights,
        totalDistanceKm: nextDist,
        totalFlightTimeSec: nextTime,
        completedMissions: nextCompleted,
        updatedAt: record.timestamp,
      },
    });

    // Evaluate achievements
    const after = get();
    if (input.result === 'completed') after.unlockAchievement('first-flight');
    if (input.missionId === 'free-flight' && input.result === 'completed') after.unlockAchievement('first-circuit');
    if (input.missionId === 'canyon-run' && input.result === 'completed') after.unlockAchievement('canyon-master');
    if (input.missionId === 'time-trial' && input.result === 'completed') {
      after.unlockAchievement('island-explorer');
      if (input.penaltiesSec === 0) after.unlockAchievement('precision-pilot');
    }
    if (input.missionId === 'formation-flight' && input.result === 'completed') after.unlockAchievement('formation-expert');
    if (input.missionId === 'graphics-evolution' && input.result === 'completed') after.unlockAchievement('graphics-witness');
    if (input.missionId === 'stunt-mode') {
      if (input.stars >= 1) after.unlockAchievement('barrel-roll');
      if (input.stars >= 2) after.unlockAchievement('vertical-loop');
      if (input.stars >= 3) after.unlockAchievement('stunt-master');
    }
    if (input.maxSpeedKmh >= 1225) after.unlockAchievement('speed-king');
    if ((input.maxGLoad ?? 0) >= 5.5) after.unlockAchievement('high-g-ace');
    if ((input.minAglOverSea ?? 999) < 60) after.unlockAchievement('ocean-explorer');
    if (input.enteredClouds) after.unlockAchievement('cloud-breaker');
    if (input.nightFlight && input.result === 'completed') after.unlockAchievement('night-pilot');
    if (input.adverseWeather && input.result === 'completed') after.unlockAchievement('weather-warrior');
    if ((input.camerasUsedCount ?? 0) >= 8) after.unlockAchievement('cinematic-director');
    if (nextDist >= 100) after.unlockAchievement('club-100');
    if (nextDist >= 500) after.unlockAchievement('club-500');
    if (nextDist >= 1000) after.unlockAchievement('club-1000');
    if (nextTotalFlights >= 10) after.unlockAchievement('veteran-10');
    if (after.profile.xp >= 2800 || nextCompleted >= 20) after.unlockAchievement('master-nabhoyoddha');

    const newlyUnlockedIds = Object.keys(get().achievements).filter((id) => !beforeAchKeys.has(id));

    // Update Battle-Royale lobby currencies, RP, season pass XP, and daily missions
    const curLobby = get().lobbyState;
    const coinsEarned = input.result === 'completed' ? Math.round(850 + input.distanceKm * 18) : 250;
    const diamondsEarned = newlyUnlockedIds.length * 15 + (input.result === 'completed' ? 10 : 0);
    const rpEarned = input.result === 'completed' ? 120 + input.stars * 25 : 35;
    const nextRp = curLobby.rankPoints + rpEarned;
    const { title: nextRankTitle } = computeRankTitleFromRp(nextRp);
    const nextSeasonXp = curLobby.seasonXp + xpEarned;
    const tierGain = Math.floor(nextSeasonXp / 500);
    const updatedDailies = curLobby.dailyMissions.map((m) => {
      if (m.id === 'daily-flight' && m.progress < m.target) {
        return { ...m, progress: 1 };
      }
      if (
        m.id === 'daily-supersonic' &&
        (input.maxSpeedKmh >= 1000 || nextDist >= 15) &&
        m.progress < m.target
      ) {
        return { ...m, progress: 1 };
      }
      return m;
    });
    const nextLobby: LobbyProgressionState = {
      ...curLobby,
      coins: curLobby.coins + coinsEarned,
      diamonds: curLobby.diamonds + diamondsEarned,
      rankPoints: nextRp,
      rankTitle: nextRankTitle,
      seasonTier: Math.min(30, curLobby.seasonTier + tierGain),
      seasonXp: nextSeasonXp % 500,
      dailyMissions: updatedDailies,
    };
    const isFb = get().authMode === 'firebase';
    saveLobbyProgressionLocal(get().profile.uid, nextLobby);
    if (isFb) void syncLobbyProgressionToCloud(get().profile.uid, nextLobby);

    set({
      lobbyState: nextLobby,
      lastFlightSummary: {
        record,
        crashReason: input.crashReason,
        lastCheckpoint: input.lastCheckpoint,
        recoveryTip: input.recoveryTip,
        newlyUnlockedIds,
      },
    });

    const latest = get();
    persistBundleLocal(latest);
    if (latest.authMode === 'firebase' && latest.settings.general.cloudSync) {
      void syncCloudFlight(latest.profile.uid, record);
      void syncCloudMissionProgress(latest.profile.uid, nextProg);
      void syncCloudProfileAndMeta(
        latest.profile.uid,
        latest.profile,
        latest.discoveredWaypoints,
        latest.completedLessons,
      );
    }
    trackGameEvent('flight_recorded', { mission: input.missionId, result: input.result });
  },

  pushNotification: (n) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ notifications: [{ ...n, id }, ...s.notifications].slice(0, 5) }));
    setTimeout(() => get().dismissNotification(id), 5500);
  },

  dismissNotification: (id) =>
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),

  clearAuthError: () => set({ authError: null }),

  resetAllProgress: async () => {
    const st = get();
    if (st.authMode === 'firebase') {
      await resetOnlyNabhoyoddhaCloudData(st.profile.uid);
      const { bundle } = await loadOrCreateCloudProfile({
        uid: st.profile.uid,
        email: st.profile.email,
        emailVerified: st.profile.emailVerified,
        providerId: st.profile.providerId,
        callsign: st.profile.callsign,
        avatarId: st.profile.avatarId,
      });
      const freshLobby = createDefaultLobbyProgression();
      saveLobbyProgressionLocal(st.profile.uid, freshLobby);
      set({
        profile: bundle.profile,
        settings: bundle.settings,
        flights: [],
        achievements: {},
        progress: {},
        discoveredWaypoints: ['01'],
        completedLessons: [],
        lobbyState: freshLobby,
      });
    } else {
      const fresh = createDefaultGuestBundle();
      saveGuestBundle(fresh);
      const freshLobby = createDefaultLobbyProgression();
      saveLobbyProgressionLocal(fresh.profile.uid, freshLobby);
      set({
        profile: fresh.profile,
        settings: fresh.settings,
        flights: [],
        achievements: {},
        progress: {},
        discoveredWaypoints: ['01'],
        completedLessons: [],
        lobbyState: freshLobby,
      });
    }
  },

  exportAllDataJson: () => {
    const st = get();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        game: 'NABHOYODDHA',
        profile: st.profile,
        settings: st.settings,
        flights: st.flights,
        achievements: st.achievements,
        progress: st.progress,
        discoveredWaypoints: st.discoveredWaypoints,
        completedLessons: st.completedLessons,
      },
      null,
      2,
    );
  },

  setSquadMode: (squadMode) => {
    const st = get();
    const next = { ...st.lobbyState, squadMode };
    set({ lobbyState: next });
    if (st.authMode === 'firebase') void syncLobbyProgressionToCloud(st.profile.uid, next);
    else saveLobbyProgressionLocal(st.profile.uid, next);
  },

  claimDailyMission: (missionId) => {
    const st = get();
    const m = st.lobbyState.dailyMissions.find((x) => x.id === missionId);
    if (!m || m.claimed || m.progress < m.target) return;
    const nextMissions = st.lobbyState.dailyMissions.map((x) =>
      x.id === missionId ? { ...x, claimed: true } : x,
    );
    const nextXp = st.profile.xp + m.xpReward;
    const { rank, level } = computeRankAndLevel(nextXp);
    const nextLobby: LobbyProgressionState = {
      ...st.lobbyState,
      coins: st.lobbyState.coins + m.coinsReward,
      diamonds: st.lobbyState.diamonds + m.diamondsReward,
      dailyMissions: nextMissions,
    };
    set({
      lobbyState: nextLobby,
      profile: { ...st.profile, xp: nextXp, rank, level },
    });
    persistBundleLocal(get());
    if (st.authMode === 'firebase') {
      void syncLobbyProgressionToCloud(st.profile.uid, nextLobby);
      void syncCloudProfileAndMeta(st.profile.uid, get().profile, st.discoveredWaypoints, st.completedLessons);
    } else {
      saveLobbyProgressionLocal(st.profile.uid, nextLobby);
    }
    get().pushNotification({
      title: 'Daily Mission Claimed',
      message: `+${m.xpReward} XP · +${m.coinsReward} Coins · +${m.diamondsReward} Diamonds`,
      type: 'success',
    });
  },

  purchaseStoreItem: (itemId) => {
    const st = get();
    const item = STORE_ITEMS.find((i) => i.id === itemId);
    if (!item) return false;
    if (st.lobbyState.unlockedItemIds.includes(itemId)) return true;
    const costC = item.priceCoins ?? 0;
    const costD = item.priceDiamonds ?? 0;
    if (st.lobbyState.coins < costC || st.lobbyState.diamonds < costD) {
      st.pushNotification({
        title: 'Insufficient Balance',
        message: 'Complete sorties & daily missions to earn more Coins or Diamonds.',
        type: 'warning',
      });
      return false;
    }
    const nextLobby: LobbyProgressionState = {
      ...st.lobbyState,
      coins: st.lobbyState.coins - costC,
      diamonds: st.lobbyState.diamonds - costD,
      unlockedItemIds: [...st.lobbyState.unlockedItemIds, itemId],
      equippedFlareId: item.category === 'flare' ? item.id : st.lobbyState.equippedFlareId,
      seasonPassPremium: item.category === 'pass' ? true : st.lobbyState.seasonPassPremium,
    };
    set({ lobbyState: nextLobby });
    if (st.authMode === 'firebase') void syncLobbyProgressionToCloud(st.profile.uid, nextLobby);
    else saveLobbyProgressionLocal(st.profile.uid, nextLobby);
    st.pushNotification({
      title: `Unlocked: ${item.name}`,
      message: item.category === 'flare' ? 'Flare salvo equipped!' : 'Added to your Inventory.',
      type: 'success',
    });
    return true;
  },

  equipFlarePack: (flareId) => {
    const st = get();
    if (!st.lobbyState.unlockedItemIds.includes(flareId)) return;
    const next = { ...st.lobbyState, equippedFlareId: flareId };
    set({ lobbyState: next });
    if (st.authMode === 'firebase') void syncLobbyProgressionToCloud(st.profile.uid, next);
    else saveLobbyProgressionLocal(st.profile.uid, next);
  },

  joinClan: (clan) => {
    const st = get();
    const next = {
      ...st.lobbyState,
      clanId: clan.id,
      clanName: clan.name,
      clanTag: clan.tag,
    };
    set({ lobbyState: next });
    if (st.authMode === 'firebase') void syncLobbyProgressionToCloud(st.profile.uid, next);
    else saveLobbyProgressionLocal(st.profile.uid, next);
    st.pushNotification({
      title: `Squadron Joined: [${clan.tag}]`,
      message: `${clan.name} active on your pilot banner.`,
      type: 'success',
    });
  },

  setDeferredInstallPrompt: (e) => set({ deferredInstallPrompt: e }),
}));
