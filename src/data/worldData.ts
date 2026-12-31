export type RouteId = 'first-circuit' | 'ridge-climb' | 'island-relay';

export type GameModeId =
  | 'free-flight'
  | 'canyon-run'
  | 'time-trial'
  | 'stunt-mode'
  | 'formation-flight'
  | 'graphics-evolution'
  | 'cinematic-mode';

export type CameraModeId =
  | 'chase'
  | 'close-chase'
  | 'cockpit'
  | 'wing-mount'
  | 'front-view'
  | 'fly-by'
  | 'free-orbit'
  | 'cinematic-auto'
  | 'side-tracking';

export type TimeOfDayId =
  | 'pre-dawn'
  | 'sunrise'
  | 'early-morning'
  | 'morning'
  | 'noon'
  | 'afternoon'
  | 'golden-hour'
  | 'sunset'
  | 'blue-hour'
  | 'night'
  | 'midnight'
  | 'storm-sky'
  | 'cinematic';

export type WeatherId =
  | 'clear'
  | 'scattered-clouds'
  | 'partly-cloudy'
  | 'broken-clouds'
  | 'overcast'
  | 'light-rain'
  | 'rain'
  | 'heavy-rain'
  | 'thunderstorm'
  | 'storm'
  | 'fog'
  | 'snow'
  | 'strong-wind'
  | 'mountain-mist';

export type QualityPresetId =
  | 'automatic'
  | 'battery-saver'
  | 'smooth'
  | 'balanced'
  | 'hd'
  | 'hdr'
  | 'ultra-hd'
  | 'extreme'
  | 'low'
  | 'medium'
  | 'high'
  | 'ultra'
  | 'cinematic';

export type BiomeId =
  | 'hima-pradesh'
  | 'aranya-pradesh'
  | 'maru-bhoomi'
  | 'nila-coast'
  | 'tara-dweep'
  | 'vajra-nagari';

export type MarkerCategory =
  | 'city'
  | 'airport'
  | 'airbase'
  | 'harbor'
  | 'carrier'
  | 'mountain'
  | 'forest'
  | 'bridge'
  | 'waterfall'
  | 'mission'
  | 'tdm-arena';

export type CityStyleId =
  | 'maya-city'
  | 'indraprastha'
  | 'vajrapura'
  | 'garuda-nagar'
  | 'ratnapura'
  | 'chandrapura';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  sanskrit: string;
  color: string;
  description: string;
}

export interface RoadSegmentDef {
  id: string;
  name: string;
  kind: 'highway' | 'city' | 'rural' | 'mountain' | 'railway';
  points: [number, number][]; // world meters [x, z]
}

export interface CustomFlightRoute {
  id: string;
  name: string;
  color: string;
  waypointIds: string[];
  departureId: string;
  arrivalId: string;
  distanceKm: number;
  createdAt: number;
}

export interface WaypointDef {
  id: string;
  num: number;
  name: string;
  sanskritName?: string;
  hindiName?: string;
  category?: MarkerCategory;
  biome?: BiomeId;
  cityStyle?: CityStyleId;
  grid: string;
  xKm: number;
  zKm: number;
  x: number; // meters
  z: number; // meters
  gateAgl: number; // gate center height above terrain/sea level (meters)
  gateRadius: number;
  feature: string;
  weatherPreset?: WeatherId;
  availableMissions?: string[];
}

export interface RouteDef {
  id: RouteId;
  name: string;
  color: string;
  distanceKm: number;
  waypointIds: string[];
  description: string;
}

export interface GameModeDef {
  id: GameModeId;
  num: string;
  name: string;
  subtitle: string;
  routeId: RouteId;
  description: string;
}

export interface CameraDef {
  id: CameraModeId;
  num: string;
  name: string;
  description: string;
}

export interface GraphicsUpgradeDef {
  id: number;
  startSec: number;
  endSec: number;
  name: string;
  description: string;
}

export const WORLD_SIZE_KM = 48;
export const WORLD_SIZE_M = 48_000;
export const EXPANDED_WORLD_SIZE_KM = 96;
export const EXPANDED_WORLD_SIZE_M = 96_000;
export const WORLD_OFFSET_KM = 24;
export const WORLD_OFFSET_M = 24_000;
export const GRID_CELL_KM = 8;

export const BIOMES: BiomeDef[] = [
  { id: 'hima-pradesh', name: 'Hima Pradesh', sanskrit: 'हिम प्रदेशः', color: '#e2ecf7', description: 'Snow-covered peaks, glaciers, and alpine valleys.' },
  { id: 'aranya-pradesh', name: 'Aranya Pradesh', sanskrit: 'अरण्य प्रदेशः', color: '#2d6a3e', description: 'Dense emerald forests, winding rivers, and waterfalls.' },
  { id: 'maru-bhoomi', name: 'Maru Bhoomi', sanskrit: 'मरुभूमिः', color: '#d4a36a', description: 'Golden desert dunes, rocky canyons, and sandstone mesas.' },
  { id: 'nila-coast', name: 'Nila Coast', sanskrit: 'नील तटः', color: '#22a6b3', description: 'Tropical coastline, beaches, cliffs, and turquoise bays.' },
  { id: 'tara-dweep', name: 'Tara Dweep', sanskrit: 'तारा द्वीपः', color: '#38bdf8', description: 'Island archipelago with coral lagoons and reefs.' },
  { id: 'vajra-nagari', name: 'Vajra Nagari', sanskrit: 'वज्र नगरी', color: '#64748b', description: 'Modern urban simulation metropolis and air corridor.' },
];

/**
 * 36 Named Points of Interest across the 96x96 km Nila Coast Open World.
 * Waypoints 01-12 preserve the exact Pilot Handbook coordinates in the central 48x48 km heartland.
 * Waypoints 13-36 expand outward across the 96x96 km open-world envelope (-24 km to +72 km).
 */
export const WAYPOINTS: WaypointDef[] = [
  { id: '01', num: 1, name: 'Vayu Field', sanskritName: 'वायु विमानपत्तनम्', hindiName: 'वायु एयरबेस', category: 'airbase', biome: 'nila-coast', grid: 'B5', xKm: 11.20, zKm: 35.68, x: 11200, z: 35680, gateAgl: 260, gateRadius: 190, feature: 'Primary twin-runway airbase & ATC hub', weatherPreset: 'clear', availableMissions: ['First Circuit', 'Free Flight'] },
  { id: '02', num: 2, name: 'Setu Bridge', sanskritName: 'सेतुः', hindiName: 'सेतु ब्रिज', category: 'bridge', biome: 'nila-coast', grid: 'C5', xKm: 19.68, zKm: 35.68, x: 19680, z: 35680, gateAgl: 240, gateRadius: 185, feature: 'Twin-tower suspension bridge over Nila river mouth', weatherPreset: 'partly-cloudy', availableMissions: ['First Circuit'] },
  { id: '03', num: 3, name: 'Maya City', sanskritName: 'माया नगरम्', hindiName: 'माया सिटी', category: 'city', biome: 'vajra-nagari', cityStyle: 'maya-city', grid: 'D4', xKm: 28.40, zKm: 29.12, x: 28400, z: 29120, gateAgl: 320, gateRadius: 195, feature: 'Modern coastal metropolis, skyscrapers & flyovers', weatherPreset: 'clear', availableMissions: ['First Circuit', 'Island Relay'] },
  { id: '04', num: 4, name: 'Varna Bay', sanskritName: 'वर्ण सागरः', hindiName: 'वर्ण खाड़ी', category: 'harbor', biome: 'nila-coast', grid: 'E4', xKm: 37.28, zKm: 27.68, x: 37280, z: 27680, gateAgl: 260, gateRadius: 210, feature: 'Deep-water container harbor & aerobatic display box', weatherPreset: 'scattered-clouds', availableMissions: ['Stunt Mode', 'Island Relay'] },
  { id: '05', num: 5, name: 'Tara Isles', sanskritName: 'तारा द्वीपः', hindiName: 'तारा द्वीप', category: 'carrier', biome: 'tara-dweep', grid: 'F5', xKm: 43.60, zKm: 36.40, x: 43600, z: 36400, gateAgl: 250, gateRadius: 200, feature: 'Archipelago lagoon & INS Vikrant-class carrier', weatherPreset: 'partly-cloudy', availableMissions: ['Formation Flight', 'Island Relay'] },
  { id: '06', num: 6, name: 'Deep Beacon', sanskritName: 'गहन दीपस्तम्भः', hindiName: 'डीप बीकन', category: 'harbor', biome: 'tara-dweep', grid: 'D6', xKm: 28.40, zKm: 44.40, x: 28400, z: 44400, gateAgl: 250, gateRadius: 195, feature: 'Southern offshore lighthouse & naval relay station', weatherPreset: 'strong-wind', availableMissions: ['Island Relay'] },
  { id: '07', num: 7, name: 'Aranya Wood', sanskritName: 'अरण्य वनम्', hindiName: 'अरण्य जंगल', category: 'forest', biome: 'aranya-pradesh', grid: 'B3', xKm: 12.16, zKm: 20.88, x: 12160, z: 20880, gateAgl: 260, gateRadius: 185, feature: 'Dense emerald rainforest canopy & timber trails', weatherPreset: 'mountain-mist', availableMissions: ['Canyon Run', 'Ridge Climb'] },
  { id: '08', num: 8, name: 'Rudra Bend', sanskritName: 'रुद्र नदीमोडः', hindiName: 'रुद्र मोड़', category: 'bridge', biome: 'aranya-pradesh', grid: 'C3', xKm: 19.60, zKm: 18.88, x: 19600, z: 18880, gateAgl: 250, gateRadius: 185, feature: 'Dramatic river gorge & canyon arch crossing', weatherPreset: 'mountain-mist', availableMissions: ['Canyon Run', 'Ridge Climb'] },
  { id: '09', num: 9, name: 'Jal Falls', sanskritName: 'जल प्रपातः', hindiName: 'जल प्रपात', category: 'waterfall', biome: 'aranya-pradesh', grid: 'D3', xKm: 27.44, zKm: 21.04, x: 27440, z: 21040, gateAgl: 270, gateRadius: 185, feature: 'Cascading highland waterfall & mist basin', weatherPreset: 'light-rain', availableMissions: ['Canyon Run', 'Ridge Climb'] },
  { id: '10', num: 10, name: 'Shaila Pass', sanskritName: 'शैल मार्गः', hindiName: 'शैल दर्रा', category: 'mountain', biome: 'hima-pradesh', grid: 'D2', xKm: 28.64, zKm: 10.48, x: 28640, z: 10480, gateAgl: 290, gateRadius: 195, feature: 'High-altitude alpine saddle & mountain tunnel', weatherPreset: 'mountain-mist', availableMissions: ['Canyon Run', 'Ridge Climb'] },
  { id: '11', num: 11, name: 'Hima Peak', sanskritName: 'हिम पर्वतः', hindiName: 'हिम शिखर', category: 'mountain', biome: 'hima-pradesh', grid: 'B1', xKm: 12.16, zKm: 4.32, x: 12160, z: 4320, gateAgl: 320, gateRadius: 210, feature: 'Glacial 1,950 m summit & snow ridge', weatherPreset: 'snow', availableMissions: ['Ridge Climb', 'Cinematic Mode'] },
  { id: '12', num: 12, name: 'Surya Cliffs', sanskritName: 'सूर्य शैलतटः', hindiName: 'सूर्य चट्टानें', category: 'mountain', biome: 'nila-coast', grid: 'E2', xKm: 37.12, zKm: 12.80, x: 37120, z: 12800, gateAgl: 270, gateRadius: 195, feature: 'Golden coastal escarpment overlooking eastern sound', weatherPreset: 'clear', availableMissions: ['Island Relay', 'Time Trial'] },

  // Expanded 96x96 km Regions (13 - 36)
  { id: '13', num: 13, name: 'Indraprastha', sanskritName: 'इन्द्रप्रस्थ नगरम्', hindiName: 'इन्द्रप्रस्थ', category: 'city', biome: 'aranya-pradesh', cityStyle: 'indraprastha', grid: 'C2', xKm: 19.20, zKm: -4.50, x: 19200, z: -4500, gateAgl: 310, gateRadius: 200, feature: 'Capital city with cultural domes, plazas & gardens', weatherPreset: 'clear', availableMissions: ['Capital Patrol'] },
  { id: '14', num: 14, name: 'Vajrapura', sanskritName: 'वज्रपुर नगरम्', hindiName: 'वज्रपुर', category: 'city', biome: 'vajra-nagari', cityStyle: 'vajrapura', grid: 'A4', xKm: -6.80, zKm: 27.40, x: -6800, z: 27400, gateAgl: 290, gateRadius: 195, feature: 'Industrial hub, rail yards & energy reactors', weatherPreset: 'overcast', availableMissions: ['Industrial Recon'] },
  { id: '15', num: 15, name: 'Garuda Nagar', sanskritName: 'गरुड़ नगरम्', hindiName: 'गरुड़ नगर', category: 'airport', biome: 'nila-coast', cityStyle: 'garuda-nagar', grid: 'B6', xKm: 2.50, zKm: 43.20, x: 2500, z: 43200, gateAgl: 270, gateRadius: 200, feature: 'Aviation academy, museum & international terminals', weatherPreset: 'clear', availableMissions: ['Academy Checkride'] },
  { id: '16', num: 16, name: 'Ratnapura', sanskritName: 'रत्नपुरम्', hindiName: 'रत्नपुर', category: 'city', biome: 'nila-coast', cityStyle: 'ratnapura', grid: 'E5', xKm: 34.80, zKm: 34.20, x: 34800, z: 34200, gateAgl: 240, gateRadius: 190, feature: 'Coastal resorts, fishing harbor & waterfront boulevard', weatherPreset: 'scattered-clouds', availableMissions: ['Coastal Sweep'] },
  { id: '17', num: 17, name: 'Chandrapura', sanskritName: 'चन्द्रपुरम्', hindiName: 'चन्द्रपुर', category: 'city', biome: 'aranya-pradesh', cityStyle: 'chandrapura', grid: 'C4', xKm: 13.50, zKm: 27.80, x: 13500, z: 27800, gateAgl: 260, gateRadius: 190, feature: 'Lakeside city with arched bridges & scenic parks', weatherPreset: 'partly-cloudy', availableMissions: ['Lake Circuit'] },
  { id: '18', num: 18, name: 'Maru Canyon', sanskritName: 'मरु कन्दरा', hindiName: 'मरु घाटी', category: 'mission', biome: 'maru-bhoomi', grid: 'A2', xKm: -12.40, zKm: 8.60, x: -12400, z: 8600, gateAgl: 250, gateRadius: 190, feature: 'Sandstone red-rock canyon & low-level slalom', weatherPreset: 'clear', availableMissions: ['Desert Canyon Run'] },
  { id: '19', num: 19, name: 'Surya Dunes', sanskritName: 'सूर्य मरुभूमिः', hindiName: 'सूर्य टीले', category: 'mission', biome: 'maru-bhoomi', grid: 'A1', xKm: -16.50, zKm: -8.20, x: -16500, z: -8200, gateAgl: 260, gateRadius: 195, feature: 'Sweeping golden desert dunes & solar array', weatherPreset: 'clear', availableMissions: ['Solar Overwatch'] },
  { id: '20', num: 20, name: 'Kailash Ridge', sanskritName: 'कैलास शिखरम्', hindiName: 'कैलास पर्वत', category: 'mountain', biome: 'hima-pradesh', grid: 'B0', xKm: 4.80, zKm: -16.40, x: 4800, z: -16400, gateAgl: 350, gateRadius: 215, feature: 'Northern glacial wall & high-altitude icefield', weatherPreset: 'snow', availableMissions: ['High Altitude Intercept'] },
  { id: '21', num: 21, name: 'Megha Valley', sanskritName: 'मेघ उपत्यका', hindiName: 'मेघ घाटी', category: 'mountain', biome: 'hima-pradesh', grid: 'D1', xKm: 32.40, zKm: -11.20, x: 32400, z: -11200, gateAgl: 310, gateRadius: 200, feature: 'Cloud-filled alpine valley & radar station', weatherPreset: 'broken-clouds', availableMissions: ['Cloud Break'] },
  { id: '22', num: 22, name: 'Nanda Glacier', sanskritName: 'नन्दा हिमानी', hindiName: 'नन्दा ग्लेशियर', category: 'mountain', biome: 'hima-pradesh', grid: 'E1', xKm: 46.20, zKm: -6.80, x: 46200, z: -6800, gateAgl: 340, gateRadius: 210, feature: 'Frozen eastern peaks & avalanche chutes', weatherPreset: 'snow', availableMissions: ['Glacier Recon'] },
  { id: '23', num: 23, name: 'Vana Sanctuary', sanskritName: 'वन अभयारण्यम्', hindiName: 'वन अभयारण्य', category: 'forest', biome: 'aranya-pradesh', grid: 'A3', xKm: -9.80, zKm: 18.40, x: -9800, z: 18400, gateAgl: 260, gateRadius: 185, feature: 'Ancient cedar forest & misty river fork', weatherPreset: 'mountain-mist', availableMissions: ['Canopy Skim'] },
  { id: '24', num: 24, name: 'Kaveri Falls', sanskritName: 'कावेरी प्रपातः', hindiName: 'कावेरी झरना', category: 'waterfall', biome: 'aranya-pradesh', grid: 'C1', xKm: 22.80, zKm: 2.10, x: 22800, z: 2100, gateAgl: 280, gateRadius: 190, feature: 'Twin-tier cliff waterfall feeding Nila river', weatherPreset: 'light-rain', availableMissions: ['Waterfall Dive'] },
  { id: '25', num: 25, name: 'Vikram Airbase', sanskritName: 'विक्रम वायुसेवा', hindiName: 'विक्रम एयरबेस', category: 'airbase', biome: 'maru-bhoomi', grid: 'A5', xKm: -14.20, zKm: 36.80, x: -14200, z: 36800, gateAgl: 260, gateRadius: 200, feature: 'Western desert test range & hardened hangars', weatherPreset: 'clear', availableMissions: ['Desert Scramble'] },
  { id: '26', num: 26, name: 'Nava Bandar', sanskritName: 'नव बन्दरगाहः', hindiName: 'नव बंदरगाह', category: 'harbor', biome: 'nila-coast', grid: 'F3', xKm: 49.50, zKm: 19.60, x: 49500, z: 19600, gateAgl: 250, gateRadius: 195, feature: 'Eastern container terminal & coastal railhead', weatherPreset: 'partly-cloudy', availableMissions: ['Harbor Defense'] },
  { id: '27', num: 27, name: 'Sagar Carrier', sanskritName: 'सागर विमानवाहकः', hindiName: 'सागर वाहकपोत', category: 'carrier', biome: 'tara-dweep', grid: 'G5', xKm: 58.40, zKm: 38.20, x: 58400, z: 38200, gateAgl: 240, gateRadius: 205, feature: 'Fleet flagship carrier battle group in open sea', weatherPreset: 'strong-wind', availableMissions: ['Carrier Ops'] },
  { id: '28', num: 28, name: 'Neel Coral Lagoon', sanskritName: 'नील प्रवाल द्वीपः', hindiName: 'नील लैगून', category: 'mission', biome: 'tara-dweep', grid: 'F6', xKm: 47.20, zKm: 51.40, x: 47200, z: 51400, gateAgl: 240, gateRadius: 195, feature: 'Turquoise coral atoll & seaplane anchorage', weatherPreset: 'clear', availableMissions: ['Lagoon Slalom'] },
  { id: '29', num: 29, name: 'Dakshin Atoll', sanskritName: 'दक्षिण द्वीपः', hindiName: 'दक्षिण एटॉल', category: 'airport', biome: 'tara-dweep', grid: 'C7', xKm: 16.40, zKm: 57.60, x: 16400, z: 57600, gateAgl: 250, gateRadius: 195, feature: 'Southern island airstrip & weather buoy', weatherPreset: 'thunderstorm', availableMissions: ['Storm Approach'] },
  { id: '30', num: 30, name: 'Prabhat Bridge', sanskritName: 'प्रभात सेतुः', hindiName: 'प्रभात सेतु', category: 'bridge', biome: 'nila-coast', grid: 'D5', xKm: 29.80, zKm: 34.90, x: 29800, z: 34900, gateAgl: 240, gateRadius: 185, feature: 'Cable-stayed harbor bridge linking Maya & Ratnapura', weatherPreset: 'clear', availableMissions: ['Bridge Thread'] },
  { id: '31', num: 31, name: 'Shakti Energy Grid', sanskritName: 'शक्ति ऊर्जा केन्द्रम्', hindiName: 'शक्ति केंद्र', category: 'mission', biome: 'vajra-nagari', grid: 'A6', xKm: -4.20, zKm: 52.40, x: -4200, z: 52400, gateAgl: 270, gateRadius: 195, feature: 'Offshore wind & tidal power array', weatherPreset: 'strong-wind', availableMissions: ['Grid Inspection'] },
  { id: '32', num: 32, name: 'Ashoka Monument', sanskritName: 'अशोक स्तम्भः', hindiName: 'अशोक स्मारक', category: 'mission', biome: 'aranya-pradesh', grid: 'C0', xKm: 17.80, zKm: -13.20, x: 17800, z: -13200, gateAgl: 290, gateRadius: 190, feature: 'Grand heritage plaza & ceremonial flypast corridor', weatherPreset: 'clear', availableMissions: ['Ceremonial Flypast'] },

  // 4 TDM 4v4 Combat Arenas (33 - 36)
  { id: '33', num: 33, name: 'Arena 01: Akasha Yuddha', sanskritName: 'आकाश युद्धम्', hindiName: 'आकाश युद्ध एरिना', category: 'tdm-arena', biome: 'tara-dweep', grid: 'G4', xKm: 56.00, zKm: 26.00, x: 56000, z: 26000, gateAgl: 340, gateRadius: 240, feature: 'TDM 4v4 · Ocean islands & aircraft carrier arena', weatherPreset: 'partly-cloudy', availableMissions: ['TDM 4v4: Akasha Yuddha'] },
  { id: '34', num: 34, name: 'Arena 02: Vajra Nagari', sanskritName: 'वज्र नगरी युद्धम्', hindiName: 'वज्र नगरी एरिना', category: 'tdm-arena', biome: 'vajra-nagari', grid: 'E0', xKm: 52.40, zKm: 6.40, x: 52400, z: 6400, gateAgl: 350, gateRadius: 240, feature: 'TDM 4v4 · Unoccupied urban simulation skyscrapers', weatherPreset: 'clear', availableMissions: ['TDM 4v4: Vajra Nagari'] },
  { id: '35', num: 35, name: 'Arena 03: Megha Yuddha', sanskritName: 'मेघ युद्धम्', hindiName: 'मेघ युद्ध एरिना', category: 'tdm-arena', biome: 'hima-pradesh', grid: 'D0', xKm: 36.80, zKm: -17.50, x: 36800, z: -17500, gateAgl: 380, gateRadius: 240, feature: 'TDM 4v4 · Mountain valleys & volumetric clouds', weatherPreset: 'broken-clouds', availableMissions: ['TDM 4v4: Megha Yuddha'] },
  { id: '36', num: 36, name: 'Arena 04: Agni Dweep', sanskritName: 'अग्नि द्वीपः', hindiName: 'अग्नि द्वीप एरिना', category: 'tdm-arena', biome: 'tara-dweep', grid: 'G6', xKm: 62.50, zKm: 55.00, x: 62500, z: 55000, gateAgl: 340, gateRadius: 240, feature: 'TDM 4v4 · Volcanic island caldera & basalt spires', weatherPreset: 'storm', availableMissions: ['TDM 4v4: Agni Dweep'] },

  // Strategic Indian-Inspired Open-World Sectors (37 - 45)
  { id: '37', num: 37, name: 'Surya Airbase', sanskritName: 'सूर्य वायुसेवा', hindiName: 'सूर्य एयरबेस', category: 'airbase', biome: 'nila-coast', grid: 'B5', xKm: 10.40, zKm: 34.40, x: 10400, z: 34400, gateAgl: 260, gateRadius: 210, feature: 'Expanded military command airbase, twin runways, hangars & radar tower', weatherPreset: 'clear', availableMissions: ['Operation Agni Prahar', 'Free Flight'] },
  { id: '38', num: 38, name: 'Kaalgarh Island', sanskritName: 'कालगढ़ द्वीपः', hindiName: 'कालगढ़ द्वीप', category: 'mission', biome: 'tara-dweep', grid: 'G6', xKm: 61.20, zKm: 51.80, x: 61200, z: 51800, gateAgl: 320, gateRadius: 260, feature: 'Volcanic Black Vortex fortress with energy shield crystals & central reactor core', weatherPreset: 'thunderstorm', availableMissions: ['Operation Agni Prahar'] },
  { id: '39', num: 39, name: 'Garuda Island', sanskritName: 'गरुड़ द्वीपः', hindiName: 'गरुड़ द्वीप', category: 'airport', biome: 'tara-dweep', grid: 'F7', xKm: 41.20, zKm: 56.40, x: 41200, z: 56400, gateAgl: 240, gateRadius: 195, feature: 'Tropical jungle island with hidden coral airstrip', weatherPreset: 'partly-cloudy', availableMissions: ['Island Recon'] },
  { id: '40', num: 40, name: 'Agni Desert', sanskritName: 'अग्नि मरुः', hindiName: 'अग्नि मरुस्थल', category: 'mission', biome: 'maru-bhoomi', grid: 'A0', xKm: -17.20, zKm: 21.80, x: -17200, z: 21800, gateAgl: 260, gateRadius: 195, feature: 'Sweeping sand dunes, sandstone outcrops & desert oasis settlements', weatherPreset: 'clear', availableMissions: ['Desert Strike'] },
  { id: '41', num: 41, name: 'Nagar Valley', sanskritName: 'नगर उपत्यका', hindiName: 'नगर घाटी', category: 'waterfall', biome: 'aranya-pradesh', grid: 'C2', xKm: 23.60, zKm: 14.20, x: 23600, z: 14200, gateAgl: 270, gateRadius: 190, feature: 'Emerald valley, winding mountain roads & twin cascades', weatherPreset: 'mountain-mist', availableMissions: ['Valley Patrol'] },
  { id: '42', num: 42, name: 'Vayu Dam', sanskritName: 'वायु सेतुबन्धः', hindiName: 'वायु बांध', category: 'bridge', biome: 'hima-pradesh', grid: 'C1', xKm: 20.80, zKm: 7.40, x: 20800, z: 7400, gateAgl: 290, gateRadius: 195, feature: 'Massive hydroelectric arch dam & alpine turquoise reservoir', weatherPreset: 'clear', availableMissions: ['Dam Inspection'] },
  { id: '43', num: 43, name: 'Shakti Industrial Zone', sanskritName: 'शक्ति औद्योगिक क्षेत्रम्', hindiName: 'शक्ति उद्योग क्षेत्र', category: 'city', biome: 'vajra-nagari', grid: 'A4', xKm: -2.60, zKm: 31.20, x: -2600, z: 31200, gateAgl: 280, gateRadius: 195, feature: 'Thermal cooling towers, factories, solar arrays & cargo rail yards', weatherPreset: 'overcast', availableMissions: ['Industrial Patrol'] },
  { id: '44', num: 44, name: 'Chandra Bay', sanskritName: 'चन्द्र खाड़ी', hindiName: 'चन्द्र बे', category: 'city', biome: 'nila-coast', grid: 'E4', xKm: 33.40, zKm: 31.80, x: 33400, z: 31800, gateAgl: 250, gateRadius: 190, feature: 'Luxury beachfront skyline, promenade & coastal expressway', weatherPreset: 'clear', availableMissions: ['Coastal Escort'] },
  { id: '45', num: 45, name: 'Akasha Peak', sanskritName: 'आकाश शिखरम्', hindiName: 'आकाश शिखर', category: 'mountain', biome: 'hima-pradesh', grid: 'B0', xKm: 14.80, zKm: -9.80, x: 14800, z: -9800, gateAgl: 380, gateRadius: 215, feature: 'High-altitude astronomical & radar observation station above cloud deck', weatherPreset: 'broken-clouds', availableMissions: ['Operation Vajra Storm'] },
];

export const WORLD_ROADS: RoadSegmentDef[] = [
  {
    id: 'nh-1',
    name: 'NH-01 Coastal Expressway',
    kind: 'highway',
    points: [
      [-14200, 36800],
      [2500, 43200],
      [11200, 35680],
      [19680, 35680],
      [28400, 29120],
      [34800, 34200],
      [49500, 19600],
    ],
  },
  {
    id: 'nh-2',
    name: 'NH-02 Capital Corridor',
    kind: 'highway',
    points: [
      [28400, 29120],
      [27440, 21040],
      [19600, 18880],
      [19200, -4500],
      [17800, -13200],
    ],
  },
  {
    id: 'nh-3',
    name: 'Vajrapura Industrial Link',
    kind: 'city',
    points: [
      [-6800, 27400],
      [11200, 35680],
      [13500, 27800],
      [28400, 29120],
    ],
  },
  {
    id: 'mtn-1',
    name: 'Hima Alpine Highway',
    kind: 'mountain',
    points: [
      [-12400, 8600],
      [12160, 4320],
      [28640, 10480],
      [37120, 12800],
      [46200, -6800],
    ],
  },
  {
    id: 'rail-1',
    name: 'Nila Express Railway',
    kind: 'railway',
    points: [
      [-6800, 27400],
      [2500, 43200],
      [13500, 27800],
      [28400, 29120],
      [19200, -4500],
    ],
  },
];

export const WAYPOINT_BY_ID: Record<string, WaypointDef> = Object.fromEntries(
  WAYPOINTS.map((w) => [w.id, w]),
);

export const ROUTES: RouteDef[] = [
  {
    id: 'first-circuit',
    name: 'First Circuit',
    color: '#f5b642',
    distanceKm: 37.8,
    waypointIds: ['01', '02', '03', '01'],
    description: 'Vayu Field to Setu Bridge, Maya City skyline, and home ring.',
  },
  {
    id: 'ridge-climb',
    name: 'Ridge Climb',
    color: '#2dd4ef',
    distanceKm: 58.9,
    waypointIds: ['01', '07', '08', '09', '10', '11'],
    description: 'Aranya Wood through Rudra Bend, Jal Falls, Shaila Pass to Hima Peak.',
  },
  {
    id: 'island-relay',
    name: 'Island Relay',
    color: '#fb7185',
    distanceKm: 80.6,
    waypointIds: ['03', '12', '04', '05', '06', '01'],
    description: 'Maya City north to Surya Cliffs, Varna Bay, Tara Isles, Deep Beacon and home.',
  },
];

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'free-flight',
    num: '01',
    name: 'Free Flight',
    subtitle: 'FIRST CIRCUIT',
    routeId: 'first-circuit',
    description: 'Explore at your own pace. Follow the amber circuit or toggle route markers.',
  },
  {
    id: 'canyon-run',
    num: '02',
    name: 'Canyon Run',
    subtitle: 'RIDGE CLIMB',
    routeId: 'ridge-climb',
    description: 'Follow the cyan Ridge Climb route. Cross all five gates cleanly without collision.',
  },
  {
    id: 'time-trial',
    num: '03',
    name: 'Time Trial',
    subtitle: 'ISLAND RELAY',
    routeId: 'island-relay',
    description: 'Race the clock across 80.6 km. Missed gates add +5 seconds penalty.',
  },
  {
    id: 'stunt-mode',
    num: '04',
    name: 'Stunt Mode',
    subtitle: 'DISPLAY BOX',
    routeId: 'island-relay',
    description: 'At Varna Bay, complete a full Roll, Loop, and Level Pass for 3 stars.',
  },
  {
    id: 'formation-flight',
    num: '05',
    name: 'Formation Flight',
    subtitle: 'WING TEAM',
    routeId: 'island-relay',
    description: 'Join Lead & Wing at Tara Isles, hold the cyan slot for 30s, then fly home.',
  },
  {
    id: 'graphics-evolution',
    num: '06',
    name: 'Graphics Evolution',
    subtitle: 'VISUAL TOUR',
    routeId: 'first-circuit',
    description: 'Uninterrupted 55s flight unlocking 11 progressive visual upgrades every 5 seconds.',
  },
  {
    id: 'cinematic-mode',
    num: '07',
    name: 'Cinematic Mode',
    subtitle: 'CAMERA GUIDE',
    routeId: 'ridge-climb',
    description: 'Autopilot flies the coast while you direct cameras, weather, and 9:16 framing.',
  },
];

export const CAMERA_MODES: CameraDef[] = [
  { id: 'chase', num: '01', name: 'Dynamic Chase', description: 'Spring-damped chase camera keeping jet and horizon balanced.' },
  { id: 'close-chase', num: '02', name: 'Close Chase', description: 'Tight high-speed pursuit angle amplifying ground rush.' },
  { id: 'cockpit', num: '03', name: 'Cockpit', description: 'Inside the canopy with HUD glass and pitch ladder.' },
  { id: 'wing-mount', num: '04', name: 'Wing Camera', description: 'Watch wingtip condensation trails and control surfaces.' },
  { id: 'front-view', num: '05', name: 'Front Tracking', description: 'Look back at the nose with receding coastal skyline.' },
  { id: 'fly-by', num: '06', name: 'Cinematic Fly-by', description: 'Stationary trackside camera as the Vayu screams past.' },
  { id: 'free-orbit', num: '07', name: 'Free Orbit', description: 'Drag mouse or finger to orbit freely around the aircraft.' },
  { id: 'cinematic-auto', num: '08', name: 'Auto Director', description: 'Automatically directs dynamic chase, side, wing, and fly-by shots.' },
];

export const GRAPHICS_UPGRADES: GraphicsUpgradeDef[] = [
  { id: 1, startSec: 0, endSec: 5, name: 'PBR Fighter Jet', description: 'Basic fuselage evolves into realistic titanium PBR panels, canopy & insignia.' },
  { id: 2, startSec: 5, endSec: 10, name: 'Mountain Terrain', description: 'Flat terrain transforms into ridged valleys, cliffs and snow peaks.' },
  { id: 3, startSec: 10, endSec: 15, name: 'Natural Forests', description: 'Multi-species instanced forests, palms & rocks populate slopes.' },
  { id: 4, startSec: 15, endSec: 20, name: 'Afterburner & Trails', description: 'Multilayer shock-diamond afterburners & turbulent exhaust particles.' },
  { id: 5, startSec: 20, endSec: 25, name: 'Coastal City', description: 'Maya City towers, flyovers, traffic, harbor cranes and Setu Bridge spans.' },
  { id: 6, startSec: 25, endSec: 30, name: 'Dynamic Reflections', description: 'HDR environment reflections, wet surfaces and metallic speculars.' },
  { id: 7, startSec: 30, endSec: 35, name: 'Ocean & Coastal Foam', description: 'Gerstner wave spectrum, dynamic normals and shoreline surf foam.' },
  { id: 8, startSec: 35, endSec: 40, name: 'Vapor & Motion Blur', description: 'Wingtip condensation ribbons, high-speed airflow and velocity blur.' },
  { id: 9, startSec: 40, endSec: 45, name: 'Volumetric Clouds', description: 'Layered atmospheric clouds with soft edges and cloud entry immersion.' },
  { id: 10, startSec: 45, endSec: 50, name: 'God Rays & Sky', description: 'Rayleigh/Mie atmospheric scattering and crepuscular sun shafts.' },
  { id: 11, startSec: 50, endSec: 55, name: 'Cinematic Ultra', description: 'ACES grading, dynamic camera, anamorphic lens and full Ultra fidelity.' },
];

export const TIME_OF_DAY_OPTIONS: { id: TimeOfDayId; label: string }[] = [
  { id: 'pre-dawn', label: '04:30 Pre-dawn' },
  { id: 'sunrise', label: '05:45 Sunrise' },
  { id: 'early-morning', label: '07:30 Early Morning' },
  { id: 'morning', label: '10:00 Morning' },
  { id: 'noon', label: '12:00 Noon' },
  { id: 'afternoon', label: '15:00 Afternoon' },
  { id: 'golden-hour', label: '17:30 Golden Hour' },
  { id: 'sunset', label: '18:30 Sunset' },
  { id: 'blue-hour', label: '19:00 Blue Hour' },
  { id: 'night', label: '21:00 Night' },
  { id: 'midnight', label: '00:00 Midnight' },
  { id: 'storm-sky', label: 'Storm Sky' },
  { id: 'cinematic', label: 'Cinematic' },
];

export const WEATHER_OPTIONS: { id: WeatherId; label: string }[] = [
  { id: 'clear', label: 'Clear Blue Sky' },
  { id: 'scattered-clouds', label: 'Scattered Clouds' },
  { id: 'partly-cloudy', label: 'Partly Cloudy' },
  { id: 'broken-clouds', label: 'Broken Clouds' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'light-rain', label: 'Light Rain' },
  { id: 'heavy-rain', label: 'Heavy Rain' },
  { id: 'thunderstorm', label: 'Thunderstorm' },
  { id: 'fog', label: 'Dense Fog' },
  { id: 'snow', label: 'Snowfall' },
  { id: 'strong-wind', label: 'Strong Wind' },
  { id: 'mountain-mist', label: 'Mountain Mist' },
];
