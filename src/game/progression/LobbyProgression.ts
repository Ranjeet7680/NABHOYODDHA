import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import type { DailyMissionItem, LobbyProgressionState } from '../../types/game';

const LOBBY_STORAGE_KEY_PREFIX = 'nabhoyoddha_lobby_v3_';

export interface StoreCatalogItem {
  id: string;
  name: string;
  category: 'flare' | 'skin' | 'bundle' | 'pass';
  priceCoins?: number;
  priceDiamonds?: number;
  skinId?: string;
  tagline: string;
  badge?: string;
}

export interface LobbyEventDef {
  id: string;
  title: string;
  subtitle: string;
  windowLabel: string;
  rewardText: string;
  modeId: 'free-flight' | 'canyon-run' | 'time-trial' | 'stunt-mode' | 'formation-flight';
  timeOfDay: 'golden-hour' | 'sunset' | 'night' | 'early-morning';
  weather: 'clear' | 'partly-cloudy' | 'rain' | 'thunderstorm';
}

export interface ClanDirectoryEntry {
  id: string;
  name: string;
  tag: string;
  region: string;
  members: number;
  maxMembers: number;
  emblem: string;
  motto: string;
}

export const STORE_ITEMS: StoreCatalogItem[] = [
  {
    id: 'flare-amber-std',
    name: 'Amber Thermal Flares',
    category: 'flare',
    priceCoins: 0,
    tagline: 'Standard dual-cartridge decoy flare salvo.',
    badge: 'STANDARD',
  },
  {
    id: 'flare-cyan-plasma',
    name: 'Cyan Chaff-Plasma Salvo',
    category: 'flare',
    priceCoins: 6500,
    tagline: 'High-luminance cyan countermeasure trails for dawn and night runs.',
    badge: 'TACTICAL',
  },
  {
    id: 'flare-tricolour-aero',
    name: 'Tiranga Airshow Salvo',
    category: 'flare',
    priceDiamonds: 180,
    tagline: 'Saffron, white, and emerald countermeasure arcs over Vayu Field.',
    badge: 'INDIA',
  },
  {
    id: 'skin-bharat-unlock',
    name: 'VY-01 Bharat Edition Pack',
    category: 'skin',
    priceCoins: 14000,
    skinId: 'bharat-edition',
    tagline: 'Brushed titanium fuselage with Indian tricolour markings and Ashoka emblem.',
    badge: 'FEATURED',
  },
  {
    id: 'skin-golden-garuda',
    name: 'Rajamudra Golden Garuda',
    category: 'skin',
    priceDiamonds: 420,
    skinId: 'golden-garuda',
    tagline: 'Midnight navy stealth coat inlaid with metallic gold wing filigree.',
    badge: 'MYTHIC',
  },
  {
    id: 'pass-rise-of-garuda',
    name: 'Season 01: Rise of Garuda Pass',
    category: 'pass',
    priceDiamonds: 650,
    tagline: 'Unlocks bonus RP boost, Golden Garuda emblems & Tier 1–30 rewards.',
    badge: 'SEASON 01',
  },
];

export const LOBBY_EVENTS: LobbyEventDef[] = [
  {
    id: 'ev-dawn-patrol',
    title: 'Vayu Dawn Tactical Scramble',
    subtitle: 'Runway 14R Scramble -> Setu Bridge -> Coastal Canyon Sprint',
    windowLabel: 'LIVE SEASON EVENT',
    rewardText: '+2,500 Coins · +120 RP',
    modeId: 'canyon-run',
    timeOfDay: 'early-morning',
    weather: 'partly-cloudy',
  },
  {
    id: 'ev-sunset-intercept',
    title: 'Maya Harbor Golden Intercept',
    subtitle: 'Supersonic low-altitude sea-skim & formation maneuver drill',
    windowLabel: 'WEEKEND DROP',
    rewardText: '+40 Diamonds · +180 XP',
    modeId: 'formation-flight',
    timeOfDay: 'sunset',
    weather: 'clear',
  },
  {
    id: 'ev-garuda-airshow',
    title: 'Varna Bay Stunt Cup',
    subtitle: 'Knife-edge bank, 360° barrel roll, vertical loop & flare salute',
    windowLabel: 'TIMED CHALLENGE',
    rewardText: '+3,800 Coins · +60 Diamonds',
    modeId: 'stunt-mode',
    timeOfDay: 'golden-hour',
    weather: 'clear',
  },
];

export const CLAN_DIRECTORY: ClanDirectoryEntry[] = [
  {
    id: 'skyroot-vanguard',
    name: 'SKYROOT Vanguard',
    tag: 'SKYR',
    region: 'India · Nila Command',
    members: 42,
    maxMembers: 50,
    emblem: '🦅',
    motto: 'Precision Above All Horizons',
  },
  {
    id: 'garuda-wings',
    name: 'Garuda Assault Wing',
    tag: 'GRDA',
    region: 'Himalayan Sector',
    members: 37,
    maxMembers: 50,
    emblem: '⚡',
    motto: 'Strike Through the Storm',
  },
  {
    id: 'nila-interceptors',
    name: 'Nila Coast interceptors',
    tag: 'NILA',
    region: 'Maya Harbor',
    members: 29,
    maxMembers: 50,
    emblem: '🛡️',
    motto: 'Guardians of Setu Span',
  },
];

export function computeRankTitleFromRp(rp: number): { title: string; nextFloor: number } {
  if (rp >= 4800) return { title: 'MARSHAL OF NILA', nextFloor: 6000 };
  if (rp >= 3800) return { title: 'WING COMMANDER III', nextFloor: 4800 };
  if (rp >= 2800) return { title: 'SQUADRON LEADER II', nextFloor: 3800 };
  if (rp >= 2100) return { title: 'FLIGHT LIEUTENANT I', nextFloor: 2800 };
  if (rp >= 1400) return { title: 'FLYING OFFICER II', nextFloor: 2100 };
  if (rp >= 700) return { title: 'CADET OFFICER I', nextFloor: 1400 };
  return { title: 'CADET II', nextFloor: 700 };
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultDailyMissions(): DailyMissionItem[] {
  return [
    {
      id: 'daily-login',
      label: 'Log in to the Game',
      xpReward: 50,
      coinsReward: 600,
      diamondsReward: 10,
      progress: 1,
      target: 1,
      claimed: false,
    },
    {
      id: 'daily-flight',
      label: 'Complete 1 Flight',
      xpReward: 100,
      coinsReward: 1500,
      diamondsReward: 20,
      progress: 0,
      target: 1,
      claimed: false,
    },
    {
      id: 'daily-supersonic',
      label: 'Reach 1,000+ km/h or Fly 15 km',
      xpReward: 150,
      coinsReward: 2200,
      diamondsReward: 35,
      progress: 0,
      target: 1,
      claimed: false,
    },
  ];
}

export function createDefaultLobbyProgression(): LobbyProgressionState {
  return {
    schemaVersion: 1,
    coins: 28400,
    diamonds: 420,
    rankPoints: 2460,
    rankTitle: 'FLIGHT LIEUTENANT I',
    seasonPassPremium: false,
    seasonTier: 12,
    seasonXp: 420,
    squadMode: 'solo',
    dailyDateKey: getTodayKey(),
    dailyMissions: createDefaultDailyMissions(),
    unlockedItemIds: ['flare-amber-std', 'skin-bharat-unlock'],
    equippedFlareId: 'flare-amber-std',
    clanId: 'skyroot-vanguard',
    clanName: 'SKYROOT Vanguard',
    clanTag: 'SKYR',
    clanRole: 'Squadron Pilot',
    mailUnreadCount: 2,
    squadFriendsOnline: 4,
  };
}

export function loadLobbyProgression(uid: string): LobbyProgressionState {
  try {
    const raw = localStorage.getItem(`${LOBBY_STORAGE_KEY_PREFIX}${uid || 'guest-local'}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LobbyProgressionState>;
      const base = createDefaultLobbyProgression();
      const today = getTodayKey();
      const sameDay = parsed.dailyDateKey === today && Array.isArray(parsed.dailyMissions);
      const merged: LobbyProgressionState = {
        ...base,
        ...parsed,
        dailyDateKey: today,
        dailyMissions: sameDay ? parsed.dailyMissions! : createDefaultDailyMissions(),
        unlockedItemIds: Array.from(
          new Set([...(base.unlockedItemIds ?? []), ...(parsed.unlockedItemIds ?? [])]),
        ),
      };
      merged.rankTitle = computeRankTitleFromRp(merged.rankPoints).title;
      return merged;
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultLobbyProgression();
}

export function saveLobbyProgressionLocal(uid: string, state: LobbyProgressionState): void {
  try {
    localStorage.setItem(`${LOBBY_STORAGE_KEY_PREFIX}${uid || 'guest-local'}`, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export async function syncLobbyProgressionToCloud(
  uid: string,
  state: LobbyProgressionState,
): Promise<void> {
  saveLobbyProgressionLocal(uid, state);
  if (!uid || uid === 'guest-local' || !db) return;
  try {
    await setDoc(
      doc(db, 'games', 'nabhoyoddha', 'players', uid, 'meta', 'lobby'),
      { ...state, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch {
    // keep offline fallback intact
  }
}

export async function pullLobbyProgressionFromCloud(
  uid: string,
  localState: LobbyProgressionState,
): Promise<LobbyProgressionState> {
  if (!uid || uid === 'guest-local' || !db) return localState;
  try {
    const snap = await getDoc(doc(db, 'games', 'nabhoyoddha', 'players', uid, 'meta', 'lobby'));
    if (!snap.exists()) return localState;
    const remote = snap.data() as Partial<LobbyProgressionState>;
    const merged: LobbyProgressionState = {
      ...localState,
      ...remote,
      coins: Math.max(localState.coins, remote.coins ?? 0),
      diamonds: Math.max(localState.diamonds, remote.diamonds ?? 0),
      rankPoints: Math.max(localState.rankPoints, remote.rankPoints ?? 0),
      unlockedItemIds: Array.from(
        new Set([...localState.unlockedItemIds, ...(remote.unlockedItemIds ?? [])]),
      ),
    };
    merged.rankTitle = computeRankTitleFromRp(merged.rankPoints).title;
    saveLobbyProgressionLocal(uid, merged);
    return merged;
  } catch {
    return localState;
  }
}
