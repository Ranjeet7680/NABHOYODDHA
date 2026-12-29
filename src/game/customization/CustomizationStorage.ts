import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { createDefaultCustomizationConfig } from './AircraftPresets';
import type { AircraftCustomizationConfig, SavedCustomLivery } from './types';

const LOCAL_AIRCRAFT_PREFIX = 'nabhoyoddha_v3_custom_aircraft_';
const LOCAL_LIVERY_PREFIX = 'nabhoyoddha_v3_custom_liveries_';
const LOCAL_COUNTRY_PREFS_PREFIX = 'nabhoyoddha_v3_country_prefs_';

export interface CountryUserPrefs {
  favorites: string[];
  recents: string[];
  recentColors: string[];
  savedColors: string[];
}

function ownerKey(uid: string | null | undefined, isGuest: boolean): string {
  return isGuest || !uid ? 'guest-local' : `user-${uid}`;
}

export function loadLocalCountryPrefs(uid: string | null | undefined, isGuest: boolean): CountryUserPrefs {
  try {
    const raw = localStorage.getItem(`${LOCAL_COUNTRY_PREFS_PREFIX}${ownerKey(uid, isGuest)}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CountryUserPrefs>;
      return {
        favorites: parsed.favorites ?? ['IN', 'US', 'FR', 'RU', 'JP'],
        recents: parsed.recents ?? ['IN'],
        recentColors: parsed.recentColors ?? ['#88929b', '#ff9933', '#138808', '#13223d', '#eab308'],
        savedColors: parsed.savedColors ?? ['#88929b', '#ff9933', '#138808', '#55e6ff', '#ffb341'],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    favorites: ['IN', 'US', 'FR', 'RU', 'JP'],
    recents: ['IN'],
    recentColors: ['#88929b', '#ff9933', '#138808', '#13223d', '#eab308'],
    savedColors: ['#88929b', '#ff9933', '#138808', '#55e6ff', '#ffb341'],
  };
}

export function saveLocalCountryPrefs(
  uid: string | null | undefined,
  isGuest: boolean,
  prefs: CountryUserPrefs,
): void {
  try {
    localStorage.setItem(`${LOCAL_COUNTRY_PREFS_PREFIX}${ownerKey(uid, isGuest)}`, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadLocalAircraftConfigs(
  uid: string | null | undefined,
  isGuest: boolean,
): Record<string, AircraftCustomizationConfig> {
  try {
    const raw = localStorage.getItem(`${LOCAL_AIRCRAFT_PREFIX}${ownerKey(uid, isGuest)}`);
    if (raw) return JSON.parse(raw) as Record<string, AircraftCustomizationConfig>;
  } catch {
    // ignore
  }
  return {};
}

export function saveLocalAircraftConfig(
  uid: string | null | undefined,
  isGuest: boolean,
  config: AircraftCustomizationConfig,
): void {
  const all = loadLocalAircraftConfigs(uid, isGuest);
  all[config.aircraftId] = { ...config, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(`${LOCAL_AIRCRAFT_PREFIX}${ownerKey(uid, isGuest)}`, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function getAircraftConfigOrDefault(
  uid: string | null | undefined,
  isGuest: boolean,
  aircraftId: string,
  aircraftName: string,
  callsign: string,
): AircraftCustomizationConfig {
  const map = loadLocalAircraftConfigs(uid, isGuest);
  return map[aircraftId] ?? createDefaultCustomizationConfig(aircraftId, aircraftName, 'bharat-edition', callsign);
}

export function loadLocalSavedLiveries(
  uid: string | null | undefined,
  isGuest: boolean,
): SavedCustomLivery[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_LIVERY_PREFIX}${ownerKey(uid, isGuest)}`);
    if (raw) return JSON.parse(raw) as SavedCustomLivery[];
  } catch {
    // ignore
  }
  return [];
}

export function saveLocalSavedLiveries(
  uid: string | null | undefined,
  isGuest: boolean,
  list: SavedCustomLivery[],
): void {
  try {
    localStorage.setItem(`${LOCAL_LIVERY_PREFIX}${ownerKey(uid, isGuest)}`, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/**
 * Syncs a single aircraft customization document to:
 * games/nabhoyoddha/players/{uid}/aircraft/{aircraftId}
 */
export async function syncAircraftCustomizationToCloud(
  uid: string,
  config: AircraftCustomizationConfig,
): Promise<boolean> {
  if (!db || !uid || uid === 'guest-local') return false;
  try {
    const ref = doc(db, 'games', 'nabhoyoddha', 'players', uid, 'aircraft', config.aircraftId);
    await setDoc(
      ref,
      {
        schemaVersion: 1,
        aircraftId: config.aircraftId,
        aircraftName: config.aircraftName,
        countryCode: config.countryCode,
        countryName: config.countryName,
        pilotName: config.pilotName,
        tailNumber: config.tailNumber,
        squadron: config.squadron,
        customText: config.customText,
        sanskritName: config.sanskritName,
        showMarkings: config.showMarkings,
        fontFamily: config.fontFamily,
        fontSize: config.fontSize,
        fontColor: config.fontColor,
        fontOutline: config.fontOutline,
        letterSpacing: config.letterSpacing,
        textRotation: config.textRotation,
        primaryColor: config.regions.mainBody,
        secondaryColor: config.regions.upperFuselage,
        accentColor: config.regions.nose,
        regions: config.regions,
        material: config.finish,
        finish: config.finish,
        metallic: config.metallic,
        roughness: config.roughness,
        clearcoat: config.clearcoat,
        reflectionIntensity: config.reflectionIntensity,
        skinId: config.skinId,
        flagEnabled: config.flagEnabled,
        flagPosition: config.flagPosition,
        flagVariant: config.flagVariant,
        flagScale: config.flagScale,
        flagOffsetX: config.flagOffsetX,
        flagOffsetY: config.flagOffsetY,
        flagRotationDeg: config.flagRotationDeg,
        flagOpacity: config.flagOpacity,
        flagBorder: config.flagBorder,
        flagSymmetry: config.flagSymmetry,
        canopyTint: config.canopyTintPreset,
        weathering: config.weathering,
        dirt: config.dirt,
        scratches: config.scratches,
        favorite: config.favorite,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function syncSavedLiveryToCloud(
  uid: string,
  livery: SavedCustomLivery,
): Promise<boolean> {
  if (!db || !uid || uid === 'guest-local') return false;
  try {
    const ref = doc(db, 'games', 'nabhoyoddha', 'players', uid, 'liveries', livery.liveryId);
    await setDoc(
      ref,
      {
        schemaVersion: 1,
        liveryId: livery.liveryId,
        name: livery.name,
        favorite: livery.favorite,
        config: livery.config,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch {
    return false;
  }
}

export async function deleteSavedLiveryFromCloud(uid: string, liveryId: string): Promise<void> {
  if (!db || !uid || uid === 'guest-local') return;
  try {
    await deleteDoc(doc(db, 'games', 'nabhoyoddha', 'players', uid, 'liveries', liveryId));
  } catch {
    // ignore offline delete errors
  }
}

export async function pullCloudCustomizations(uid: string): Promise<{
  aircraft: Record<string, AircraftCustomizationConfig>;
  liveries: SavedCustomLivery[];
}> {
  if (!db || !uid || uid === 'guest-local') {
    return { aircraft: {}, liveries: [] };
  }
  try {
    const [airSnap, livSnap] = await Promise.all([
      getDocs(collection(db, 'games', 'nabhoyoddha', 'players', uid, 'aircraft')),
      getDocs(collection(db, 'games', 'nabhoyoddha', 'players', uid, 'liveries')),
    ]);
    const aircraft: Record<string, AircraftCustomizationConfig> = {};
    airSnap.forEach((d) => {
      const data = d.data();
      if (data?.aircraftId && data?.regions) {
        aircraft[data.aircraftId] = {
          ...createDefaultCustomizationConfig(data.aircraftId, data.aircraftName || data.aircraftId),
          ...data,
          updatedAt:
            typeof data.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        } as AircraftCustomizationConfig;
      }
    });
    const liveries: SavedCustomLivery[] = [];
    livSnap.forEach((d) => {
      const data = d.data() as SavedCustomLivery;
      if (data?.liveryId && data?.config) liveries.push(data);
    });
    return { aircraft, liveries };
  } catch {
    return { aircraft: {}, liveries: [] };
  }
}
