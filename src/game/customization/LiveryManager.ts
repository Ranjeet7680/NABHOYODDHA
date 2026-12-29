import { SKIN_BY_ID } from './AircraftPresets';
import {
  getAircraftConfigOrDefault,
  loadLocalSavedLiveries,
  saveLocalAircraftConfig,
  saveLocalSavedLiveries,
  syncAircraftCustomizationToCloud,
  syncSavedLiveryToCloud,
} from './CustomizationStorage';
import type { AircraftCustomizationConfig, SavedCustomLivery } from './types';

export class LiveryManager {
  static applySkinPreset(
    current: AircraftCustomizationConfig,
    skinId: string,
  ): AircraftCustomizationConfig {
    const skin = SKIN_BY_ID[skinId];
    if (!skin) return current;
    return {
      ...current,
      skinId: skin.id,
      finish: skin.finish,
      metallic: skin.metallic,
      roughness: skin.roughness,
      clearcoat: skin.clearcoat,
      weathering: skin.weathering,
      canopyTintPreset: skin.canopyTintPreset,
      regions: { ...skin.regions },
      updatedAt: new Date().toISOString(),
    };
  }

  static exportJson(config: AircraftCustomizationConfig): string {
    return JSON.stringify(config, null, 2);
  }

  static importJson(
    raw: string,
    fallbackAircraftId: string,
    fallbackName: string,
    callsign: string,
  ): AircraftCustomizationConfig | null {
    try {
      const parsed = JSON.parse(raw) as Partial<AircraftCustomizationConfig>;
      if (!parsed || typeof parsed !== 'object' || !parsed.regions) return null;
      const base = getAircraftConfigOrDefault(null, true, fallbackAircraftId, fallbackName, callsign);
      return {
        ...base,
        ...parsed,
        schemaVersion: 1,
        aircraftId: fallbackAircraftId,
        aircraftName: fallbackName,
        regions: { ...base.regions, ...parsed.regions },
        updatedAt: new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  static async persistConfig(
    uid: string | null | undefined,
    isGuest: boolean,
    config: AircraftCustomizationConfig,
  ): Promise<{ cloudSynced: boolean }> {
    saveLocalAircraftConfig(uid, isGuest, config);
    if (!isGuest && uid) {
      const cloudSynced = await syncAircraftCustomizationToCloud(uid, config);
      return { cloudSynced };
    }
    return { cloudSynced: false };
  }

  static async saveCustomLivery(
    uid: string | null | undefined,
    isGuest: boolean,
    name: string,
    config: AircraftCustomizationConfig,
  ): Promise<SavedCustomLivery> {
    const list = loadLocalSavedLiveries(uid, isGuest);
    const entry: SavedCustomLivery = {
      liveryId: `liv-${Date.now().toString(36)}`,
      name: name.trim().slice(0, 32) || 'Custom Livery',
      favorite: false,
      config: structuredClone(config),
      updatedAt: new Date().toISOString(),
    };
    list.unshift(entry);
    saveLocalSavedLiveries(uid, isGuest, list);
    if (!isGuest && uid) {
      await syncSavedLiveryToCloud(uid, entry);
    }
    return entry;
  }
}
