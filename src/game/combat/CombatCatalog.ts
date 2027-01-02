/**
 * NABHOYODDHA — Aerial Combat Expansion
 * Fictional Sanskrit-inspired arcade weapons, bot difficulties, ranks, arenas, and squad rosters.
 */

export type WeaponSlot = 'primary' | 'secondary' | 'special' | 'defensive' | 'ultimate';

export type WeaponRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface AstraWeapon {
  id: string;
  name: string;
  sanskrit: string;
  slot: WeaponSlot;
  rarity: WeaponRarity;
  damage: number;
  cooldownSec: number;
  energyCost: number;
  color: string;
  speed: number;
  fireRateSec?: number;
  durationSec?: number;
  unlockRank: string;
  description: string;
  effectTag: string;
}

export const ASTRA_WEAPONS: AstraWeapon[] = [
  {
    id: 'vajra',
    name: 'Vajra',
    sanskrit: 'वज्र',
    slot: 'primary',
    rarity: 'common',
    damage: 16,
    cooldownSec: 0.22,
    energyCost: 3,
    color: '#55E6FF',
    speed: 620,
    fireRateSec: 0.22,
    unlockRank: 'Shishya',
    description: 'Standard precision energy bolt designed for balanced aerial skirmishes.',
    effectTag: 'Energy Bolt',
  },
  {
    id: 'vayuastra',
    name: 'Vayuastra',
    sanskrit: 'वायुअस्त्र',
    slot: 'primary',
    rarity: 'rare',
    damage: 10,
    cooldownSec: 0.11,
    energyCost: 2,
    color: '#7DD3FC',
    speed: 740,
    fireRateSec: 0.11,
    unlockRank: 'Sainika',
    description: 'High-velocity wind-charged rapid pulse emitter for fast dogfights.',
    effectTag: 'Rapid Fire',
  },
  {
    id: 'agneyastra',
    name: 'Agneyastra',
    sanskrit: 'आग्नेयास्त्र',
    slot: 'secondary',
    rarity: 'rare',
    damage: 34,
    cooldownSec: 3.2,
    energyCost: 18,
    color: '#FF7B29',
    speed: 480,
    unlockRank: 'Shishya',
    description: 'Blazing thermal energy sphere that erupts with fiery spark particles on impact.',
    effectTag: 'Solar Flame',
  },
  {
    id: 'garudastra',
    name: 'Garudastra',
    sanskrit: 'गरुड़ास्त्र',
    slot: 'secondary',
    rarity: 'epic',
    damage: 38,
    cooldownSec: 4.0,
    energyCost: 22,
    color: '#FFB341',
    speed: 520,
    unlockRank: 'Shishya',
    description: 'Guided arcade energy dart that curves smoothly toward the bracketed target.',
    effectTag: 'Guided Arc',
  },
  {
    id: 'nagastra',
    name: 'Nagastra',
    sanskrit: 'नागास्त्र',
    slot: 'secondary',
    rarity: 'epic',
    damage: 42,
    cooldownSec: 4.6,
    energyCost: 24,
    color: '#34D399',
    speed: 500,
    unlockRank: 'Yoddha',
    description: 'Weaving serpent-trail plasma projectile that slips across turning paths.',
    effectTag: 'Serpent Trail',
  },
  {
    id: 'suryastra',
    name: 'Suryastra',
    sanskrit: 'सूर्यास्त्र',
    slot: 'special',
    rarity: 'epic',
    damage: 52,
    cooldownSec: 8.5,
    energyCost: 34,
    color: '#FDE047',
    speed: 680,
    unlockRank: 'Yoddha',
    description: 'Radiant solar lance burst that lights up the clouds with a golden shockwave.',
    effectTag: 'Solar Pulse',
  },
  {
    id: 'chandrastra',
    name: 'Chandrastra',
    sanskrit: 'चन्द्रास्त्र',
    slot: 'special',
    rarity: 'rare',
    damage: 28,
    cooldownSec: 7.5,
    energyCost: 26,
    color: '#BAE6FD',
    speed: 560,
    durationSec: 3.5,
    unlockRank: 'Sainika',
    description: 'Luminous frost wave that briefly chills and slows rival aircraft mobility.',
    effectTag: 'Frost Visual',
  },
  {
    id: 'indrastra',
    name: 'Indrastra',
    sanskrit: 'इन्द्रास्त्र',
    slot: 'special',
    rarity: 'legendary',
    damage: 58,
    cooldownSec: 9.0,
    energyCost: 38,
    color: '#38BDF8',
    speed: 820,
    unlockRank: 'Shishya',
    description: 'High-altitude sky lightning arc jumping instantaneously to nearby targets.',
    effectTag: 'Storm Arc',
  },
  {
    id: 'kavacha',
    name: 'Kavacha',
    sanskrit: 'कवच',
    slot: 'defensive',
    rarity: 'rare',
    damage: 0,
    cooldownSec: 11.0,
    energyCost: 25,
    color: '#43E99A',
    speed: 0,
    durationSec: 4.5,
    unlockRank: 'Shishya',
    description: 'Projects a shimmering hexagonal energy shield absorbing incoming arcade hits.',
    effectTag: 'Energy Shield',
  },
  {
    id: 'mayastra',
    name: 'Mayastra',
    sanskrit: 'मायास्त्र',
    slot: 'defensive',
    rarity: 'epic',
    damage: 0,
    cooldownSec: 12.5,
    energyCost: 28,
    color: '#C084FC',
    speed: 0,
    durationSec: 4.0,
    unlockRank: 'Veera',
    description: 'Deploys glowing hologram flare decoys that momentarily disrupt rival locks.',
    effectTag: 'Decoy Pulse',
  },
  {
    id: 'rudrastra',
    name: 'Rudrastra',
    sanskrit: 'रुद्रास्त्र',
    slot: 'ultimate',
    rarity: 'legendary',
    damage: 95,
    cooldownSec: 22.0,
    energyCost: 60,
    color: '#F43F5E',
    speed: 640,
    unlockRank: 'Shishya',
    description: 'Tempest shockwave nova sweeping an expanding ring of crimson energy across the sky.',
    effectTag: 'Nova Wave',
  },
  {
    id: 'brahmashira',
    name: 'Brahmashira',
    sanskrit: 'ब्रह्मशिर',
    slot: 'ultimate',
    rarity: 'mythic',
    damage: 125,
    cooldownSec: 28.0,
    energyCost: 80,
    color: '#FACC15',
    speed: 780,
    unlockRank: 'Maharathi',
    description: 'Legendary golden starburst ability delivering a colossal cinematic shockwave.',
    effectTag: 'Starburst',
  },
];

export interface WeaponLoadout {
  primary: string;
  secondary: string;
  special: string;
  defensive: string;
  ultimate: string;
}

export const DEFAULT_LOADOUT: WeaponLoadout = {
  primary: 'vajra',
  secondary: 'garudastra',
  special: 'indrastra',
  defensive: 'kavacha',
  ultimate: 'rudrastra',
};

const LOADOUT_STORAGE_KEY = 'nabhoyoddha_astrashala_loadout_v1';

export function loadWeaponLoadout(): WeaponLoadout {
  try {
    const raw = localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LOADOUT };
    const parsed = JSON.parse(raw) as Partial<WeaponLoadout>;
    return {
      primary: parsed.primary ?? DEFAULT_LOADOUT.primary,
      secondary: parsed.secondary ?? DEFAULT_LOADOUT.secondary,
      special: parsed.special ?? DEFAULT_LOADOUT.special,
      defensive: parsed.defensive ?? DEFAULT_LOADOUT.defensive,
      ultimate: parsed.ultimate ?? DEFAULT_LOADOUT.ultimate,
    };
  } catch {
    return { ...DEFAULT_LOADOUT };
  }
}

export function saveWeaponLoadout(loadout: WeaponLoadout): void {
  try {
    localStorage.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(loadout));
  } catch {
    // ignore storage errors
  }
}

export function getWeaponById(id: string): AstraWeapon {
  return ASTRA_WEAPONS.find((w) => w.id === id) ?? ASTRA_WEAPONS[0];
}

export type BotDifficultyId = 'shishya' | 'yoddha' | 'veera' | 'maharathi';

export interface BotDifficultySpec {
  id: BotDifficultyId;
  name: string;
  sanskrit: string;
  label: string;
  reactionDelaySec: number;
  accuracy: number;
  fireIntervalSec: number;
  maxHp: number;
  cruiseSpeed: number;
}

export const BOT_DIFFICULTIES: Record<BotDifficultyId, BotDifficultySpec> = {
  shishya: {
    id: 'shishya',
    name: 'Shishya',
    sanskrit: 'शिष्य',
    label: 'Beginner',
    reactionDelaySec: 1.15,
    accuracy: 0.42,
    fireIntervalSec: 2.2,
    maxHp: 90,
    cruiseSpeed: 112,
  },
  yoddha: {
    id: 'yoddha',
    name: 'Yoddha',
    sanskrit: 'योद्धा',
    label: 'Normal',
    reactionDelaySec: 0.72,
    accuracy: 0.62,
    fireIntervalSec: 1.5,
    maxHp: 110,
    cruiseSpeed: 128,
  },
  veera: {
    id: 'veera',
    name: 'Veera',
    sanskrit: 'वीर',
    label: 'Hard',
    reactionDelaySec: 0.44,
    accuracy: 0.78,
    fireIntervalSec: 1.05,
    maxHp: 125,
    cruiseSpeed: 142,
  },
  maharathi: {
    id: 'maharathi',
    name: 'Maharathi',
    sanskrit: 'महारथी',
    label: 'Expert',
    reactionDelaySec: 0.25,
    accuracy: 0.9,
    fireIntervalSec: 0.75,
    maxHp: 140,
    cruiseSpeed: 158,
  },
};

export interface RankTier {
  level: number;
  name: string;
  sanskrit: string;
  minRp: number;
}

export const SANSKRIT_RANKS: RankTier[] = [
  { level: 1, name: 'Shishya', sanskrit: 'शिष्य', minRp: 0 },
  { level: 2, name: 'Sainika', sanskrit: 'सैनिक', minRp: 400 },
  { level: 3, name: 'Yoddha', sanskrit: 'योद्धा', minRp: 900 },
  { level: 4, name: 'Veera', sanskrit: 'वीर', minRp: 1500 },
  { level: 5, name: 'Maharathi', sanskrit: 'महारथी', minRp: 2200 },
  { level: 6, name: 'Senapati', sanskrit: 'सेनापति', minRp: 3100 },
  { level: 7, name: 'Garudaveera', sanskrit: 'गरुड़वीर', minRp: 4200 },
  { level: 8, name: 'Akasha Samrat', sanskrit: 'आकाशसम्राट्', minRp: 5600 },
];

export function getRankByRp(rp: number): RankTier {
  let current = SANSKRIT_RANKS[0];
  for (const r of SANSKRIT_RANKS) {
    if (rp >= r.minRp) current = r;
  }
  return current;
}

export type CombatModeId =
  | 'tdm'
  | 'domination'
  | 'snd'
  | 'ffa'
  | 'hardpoint'
  | 'ctf'
  | 'gun-game'
  | 'last-squadron'
  | 'battle-royale'
  | 'base-assault'
  | 'vip-escort'
  | 'air-racing'
  | 'jivana'
  | 'boss-battle'
  | 'duel'
  | 'wingman-2v2'
  | 'squadron-4v4'
  | 'warfare-8v8'
  | 'raksha'
  | 'training'
  | 'testing';

export type LobbyCategoryId = 'multiplayer' | 'battle-royale' | 'special' | 'ranked' | 'training';

export interface CombatModeDef {
  id: CombatModeId;
  name: string;
  sanskrit: string;
  subtitle: string;
  playersLabel: string;
  gameplaySummary: string;
  category: LobbyCategoryId;
  priorityFeatured?: boolean;
  teamSize: number;
  defaultDurationSec: number;
  defaultVictoryScore: number;
}

export const COMBAT_MODES: Record<CombatModeId, CombatModeDef> = {
  tdm: {
    id: 'tdm',
    name: 'Team Deathmatch',
    sanskrit: 'आकाश युद्ध · TDM',
    subtitle: '4v4 Squadron Arena',
    playersLabel: '4v4',
    gameplaySummary: 'First team to 40 kills wins.',
    category: 'multiplayer',
    priorityFeatured: true,
    teamSize: 4,
    defaultDurationSec: 600,
    defaultVictoryScore: 40,
  },
  domination: {
    id: 'domination',
    name: 'Air Domination',
    sanskrit: 'व्योम वर्चस्व',
    subtitle: '6v6 Sky Zone Control',
    playersLabel: '6v6',
    gameplaySummary: 'Capture & hold A, B, C sky zones.',
    category: 'multiplayer',
    priorityFeatured: true,
    teamSize: 6,
    defaultDurationSec: 540,
    defaultVictoryScore: 200,
  },
  snd: {
    id: 'snd',
    name: 'Search & Destroy',
    sanskrit: 'अन्वेषण विनाश',
    subtitle: '5v5 Tactical Strike',
    playersLabel: '5v5',
    gameplaySummary: 'Destroy enemy airbase — no respawn.',
    category: 'multiplayer',
    teamSize: 5,
    defaultDurationSec: 300,
    defaultVictoryScore: 4,
  },
  ffa: {
    id: 'ffa',
    name: 'Free For All',
    sanskrit: 'सर्वयुद्धम्',
    subtitle: '8-Pilot Solo Skirmish',
    playersLabel: '8 Pilots',
    gameplaySummary: 'Every pilot fights against all others.',
    category: 'multiplayer',
    teamSize: 1,
    defaultDurationSec: 420,
    defaultVictoryScore: 25,
  },
  hardpoint: {
    id: 'hardpoint',
    name: 'Hardpoint',
    sanskrit: 'गतिशील क्षेत्र',
    subtitle: '4v4 Shifting Sky Zone',
    playersLabel: '4v4',
    gameplaySummary: 'Control moving tactical airspace zones.',
    category: 'multiplayer',
    teamSize: 4,
    defaultDurationSec: 480,
    defaultVictoryScore: 150,
  },
  ctf: {
    id: 'ctf',
    name: 'Capture The Flag',
    sanskrit: 'ध्वज हरण',
    subtitle: '5v5 Intel Retrieval',
    playersLabel: '5v5',
    gameplaySummary: 'Capture enemy intel core and return to base.',
    category: 'multiplayer',
    teamSize: 5,
    defaultDurationSec: 480,
    defaultVictoryScore: 5,
  },
  'gun-game': {
    id: 'gun-game',
    name: 'Gun Game',
    sanskrit: 'शस्त्र चक्र',
    subtitle: '8-Pilot Weapon Ladder',
    playersLabel: '8 Pilots',
    gameplaySummary: 'Weapon upgrades automatically after each kill.',
    category: 'multiplayer',
    teamSize: 1,
    defaultDurationSec: 420,
    defaultVictoryScore: 10,
  },
  'last-squadron': {
    id: 'last-squadron',
    name: 'Last Squadron Standing',
    sanskrit: 'अन्तिम स्क्वाड्रन',
    subtitle: '4v4 Single-Life Survival',
    playersLabel: '4v4',
    gameplaySummary: 'Single life per pilot — eliminate enemy squad.',
    category: 'multiplayer',
    teamSize: 4,
    defaultDurationSec: 360,
    defaultVictoryScore: 4,
  },
  'battle-royale': {
    id: 'battle-royale',
    name: 'Battle Royale',
    sanskrit: 'महासमर · 32 Jets',
    subtitle: '32-Jet Shrinking Storm Zone',
    playersLabel: '32 Jets',
    gameplaySummary: 'Last surviving jet / squad claims Chola Batora Dinner.',
    category: 'battle-royale',
    priorityFeatured: true,
    teamSize: 1,
    defaultDurationSec: 600,
    defaultVictoryScore: 31,
  },
  'base-assault': {
    id: 'base-assault',
    name: 'Base Assault',
    sanskrit: 'दुर्ग आक्रमण',
    subtitle: '8v8 Heavy Siege',
    playersLabel: '8v8',
    gameplaySummary: 'Destroy enemy radar, hangars & command center.',
    category: 'special',
    priorityFeatured: true,
    teamSize: 8,
    defaultDurationSec: 540,
    defaultVictoryScore: 6,
  },
  'vip-escort': {
    id: 'vip-escort',
    name: 'VIP Escort',
    sanskrit: 'राजदूत रक्षा',
    subtitle: '6v6 Command Convoy',
    playersLabel: '6v6',
    gameplaySummary: 'Protect or intercept presidential transport aircraft.',
    category: 'special',
    teamSize: 6,
    defaultDurationSec: 420,
    defaultVictoryScore: 10,
  },
  'air-racing': {
    id: 'air-racing',
    name: 'Air Racing',
    sanskrit: 'वेग स्पर्धा',
    subtitle: '8-Pilot Checkpoint Sprint',
    playersLabel: '8 Pilots',
    gameplaySummary: 'High-speed aerial checkpoint racing with slipstreams.',
    category: 'special',
    teamSize: 1,
    defaultDurationSec: 360,
    defaultVictoryScore: 10,
  },
  jivana: {
    id: 'jivana',
    name: 'Survival Waves',
    sanskrit: 'जीवन · Survival',
    subtitle: '1–4 Co-op Escalating Waves',
    playersLabel: '1–4 Co-op',
    gameplaySummary: 'Survive intensifying AI fighter & drone waves.',
    category: 'special',
    teamSize: 2,
    defaultDurationSec: 480,
    defaultVictoryScore: 20,
  },
  'boss-battle': {
    id: 'boss-battle',
    name: 'Boss Battle',
    sanskrit: 'कालासुर संहार',
    subtitle: '4-Player Flagship Raid',
    playersLabel: '4 Players',
    gameplaySummary: 'Squad up to defeat the massive Black Vortex Leviathan.',
    category: 'special',
    teamSize: 4,
    defaultDurationSec: 480,
    defaultVictoryScore: 1,
  },
  duel: {
    id: 'duel',
    name: '1v1 Dogfight',
    sanskrit: 'एक युद्ध · Bo5',
    subtitle: 'Best of 5 Pure Aerial Combat',
    playersLabel: '1v1',
    gameplaySummary: 'Pure 1v1 aerial dogfight — first to 3 round wins (Bo5).',
    category: 'ranked',
    priorityFeatured: true,
    teamSize: 1,
    defaultDurationSec: 360,
    defaultVictoryScore: 3,
  },
  'wingman-2v2': {
    id: 'wingman-2v2',
    name: '2v2 Wingman',
    sanskrit: 'द्वि-वीर रैंक',
    subtitle: 'Ranked Pair Skirmish',
    playersLabel: '2v2',
    gameplaySummary: 'Coordinated wingman pair dogfight for RP.',
    category: 'ranked',
    teamSize: 2,
    defaultDurationSec: 420,
    defaultVictoryScore: 15,
  },
  'squadron-4v4': {
    id: 'squadron-4v4',
    name: '4v4 Squadron',
    sanskrit: 'चतुर्वीर रैंक',
    subtitle: 'Ranked Tactical Squadron',
    playersLabel: '4v4',
    gameplaySummary: 'Competitive 4v4 squadron engagement for RP.',
    category: 'ranked',
    teamSize: 4,
    defaultDurationSec: 540,
    defaultVictoryScore: 30,
  },
  'warfare-8v8': {
    id: 'warfare-8v8',
    name: '8v8 Air Warfare',
    sanskrit: 'महायुद्ध रैंक',
    subtitle: 'Ranked Full-Scale Warfare',
    playersLabel: '8v8',
    gameplaySummary: 'Massive 8v8 ranked aerial battle.',
    category: 'ranked',
    teamSize: 8,
    defaultDurationSec: 600,
    defaultVictoryScore: 50,
  },
  raksha: {
    id: 'raksha',
    name: 'Raksha Defense',
    sanskrit: 'रक्षा',
    subtitle: 'Airbase Defense Challenge',
    playersLabel: '2v4',
    gameplaySummary: 'Defend friendly Surya hangars against raid waves.',
    category: 'special',
    teamSize: 2,
    defaultDurationSec: 360,
    defaultVictoryScore: 15,
  },
  training: {
    id: 'training',
    name: 'Target Practice',
    sanskrit: 'अभ्यासः',
    subtitle: 'Combat Gunnery Range',
    playersLabel: 'Training',
    gameplaySummary: 'Sharpen 30mm & Astra precision on live targets.',
    category: 'training',
    teamSize: 1,
    defaultDurationSec: 300,
    defaultVictoryScore: 12,
  },
  testing: {
    id: 'testing',
    name: 'AI Bot Practice',
    sanskrit: 'विमान परीक्षा',
    subtitle: 'Live AI Bot & Weapon Sim',
    playersLabel: 'Training',
    gameplaySummary: 'Test airframes and Astra loadouts against adaptive bots.',
    category: 'training',
    teamSize: 1,
    defaultDurationSec: 300,
    defaultVictoryScore: 10,
  },
};

export interface LobbyCategoryGroup {
  id: LobbyCategoryId;
  label: string;
  tagline: string;
  combatModes: CombatModeId[];
  flightModes?: ('free-flight' | 'canyon-run' | 'time-trial' | 'stunt-mode' | 'formation-flight' | 'graphics-evolution' | 'cinematic-mode')[];
}

export const LOBBY_MODE_CATEGORIES: LobbyCategoryGroup[] = [
  {
    id: 'multiplayer',
    label: 'MULTIPLAYER',
    tagline: 'Team Deathmatch, Air Domination, Search & Destroy, FFA & Hardpoint',
    combatModes: ['tdm', 'domination', 'snd', 'ffa', 'hardpoint', 'ctf', 'gun-game', 'last-squadron'],
  },
  {
    id: 'battle-royale',
    label: 'BATTLE ROYALE',
    tagline: '32 Jets · Shrinking Storm Circle · Solo / Duo / Squad',
    combatModes: ['battle-royale'],
  },
  {
    id: 'special',
    label: 'SPECIAL MODES',
    tagline: 'Base Assault, VIP Escort, Air Racing, Survival Waves & Boss Raid',
    combatModes: ['base-assault', 'vip-escort', 'air-racing', 'jivana', 'boss-battle', 'raksha'],
  },
  {
    id: 'ranked',
    label: 'RANKED',
    tagline: '1v1 Dogfight Bo5, 2v2 Wingman, 4v4 Squadron & 8v8 Air Warfare',
    combatModes: ['duel', 'wingman-2v2', 'squadron-4v4', 'warfare-8v8'],
  },
  {
    id: 'training',
    label: 'TRAINING & CAMPAIGN',
    tagline: 'Free Flight, Target Practice, Landing & Coastal Circuits',
    combatModes: ['training', 'testing'],
    flightModes: ['free-flight', 'canyon-run', 'time-trial', 'stunt-mode', 'formation-flight', 'graphics-evolution', 'cinematic-mode'],
  },
];

export type ArenaMapId = 'nila-coast' | 'hima-shikhara' | 'maru-bhoomi' | 'megha-loka' | 'vajra-nagari' | 'agni-dweep';

export interface ArenaMapSpec {
  id: ArenaMapId;
  name: string;
  sanskrit: string;
  subtitle: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  groundColor: number;
  waterColor: number;
  sunColor: number;
  hasWater: boolean;
}

export const ARENA_MAPS: ArenaMapSpec[] = [
  {
    id: 'nila-coast',
    name: 'Nila Coast',
    sanskrit: 'नील तट',
    subtitle: 'Sapphire ocean, islands & coastal airbase',
    skyTop: 0x0e2a55,
    skyMid: 0x2c6496,
    skyHorizon: 0xf4c38c,
    fogColor: 0x89a9c8,
    groundColor: 0x2b5038,
    waterColor: 0x0d4f7c,
    sunColor: 0xffd59c,
    hasWater: true,
  },
  {
    id: 'hima-shikhara',
    name: 'Hima Shikhara',
    sanskrit: 'हिम शिखर',
    subtitle: 'Snow-capped Himalayan peaks & valleys',
    skyTop: 0x0b1f44,
    skyMid: 0x3b6ca8,
    skyHorizon: 0xd9e8f5,
    fogColor: 0x9cb9d6,
    groundColor: 0x627385,
    waterColor: 0x1a4c6e,
    sunColor: 0xfff5e0,
    hasWater: false,
  },
  {
    id: 'maru-bhoomi',
    name: 'Maru Bhoomi',
    sanskrit: 'मरु भूमि',
    subtitle: 'Sandstone dunes & arid training canyons',
    skyTop: 0x1e3f66,
    skyMid: 0x7aa0c4,
    skyHorizon: 0xf2c58a,
    fogColor: 0xc99c6e,
    groundColor: 0x9e7448,
    waterColor: 0x2e5b73,
    sunColor: 0xffe4a8,
    hasWater: false,
  },
  {
    id: 'megha-loka',
    name: 'Megha Loka',
    sanskrit: 'मेघ लोक',
    subtitle: 'High-altitude cloud-sea arena',
    skyTop: 0x071a3a,
    skyMid: 0x1f538d,
    skyHorizon: 0xffcca3,
    fogColor: 0x9ab0ca,
    groundColor: 0x354d63,
    waterColor: 0x19416a,
    sunColor: 0xffdfad,
    hasWater: true,
  },
  {
    id: 'vajra-nagari',
    name: 'Vajra Nagari',
    sanskrit: 'वज्र नगरी',
    subtitle: 'Abandoned urban simulation arena',
    skyTop: 0x0c192c,
    skyMid: 0x2c425e,
    skyHorizon: 0xd17e58,
    fogColor: 0x4b5568,
    groundColor: 0x2c333e,
    waterColor: 0x182b3f,
    sunColor: 0xffb36c,
    hasWater: false,
  },
  {
    id: 'agni-dweep',
    name: 'Agni Dweep',
    sanskrit: 'अग्नि द्वीपः',
    subtitle: 'Volcanic island caldera & basalt spires',
    skyTop: 0x1a0b0e,
    skyMid: 0x5c1d18,
    skyHorizon: 0xf97316,
    fogColor: 0x451a17,
    groundColor: 0x292524,
    waterColor: 0x0f2938,
    sunColor: 0xff8a3d,
    hasWater: true,
  },
];

export const GARUDA_BOT_NAMES = [
  { name: 'Arjun-02', callsign: 'GARUDA-2', role: 'Interceptor' },
  { name: 'Meera-03', callsign: 'GARUDA-3', role: 'Vanguard' },
  { name: 'Kabir-04', callsign: 'GARUDA-4', role: 'Wingman' },
];

export const VAJRA_BOT_NAMES = [
  { name: 'Rudra-01', callsign: 'VAJRA-1', role: 'Ace Lead' },
  { name: 'Kali-02', callsign: 'VAJRA-2', role: 'Striker' },
  { name: 'Vikram-03', callsign: 'VAJRA-3', role: 'Flanker' },
  { name: 'Surya-04', callsign: 'VAJRA-4', role: 'Sentinel' },
];
