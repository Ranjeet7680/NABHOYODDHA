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
  | 'cockpit'
  | 'side-tracking'
  | 'wing-mount'
  | 'front-view'
  | 'fly-by'
  | 'free-orbit'
  | 'cinematic-auto';

export type TimeOfDayId =
  | 'sunrise'
  | 'morning'
  | 'afternoon'
  | 'golden-hour'
  | 'sunset'
  | 'night';

export type WeatherId = 'clear' | 'rain' | 'snow' | 'storm';

export type QualityPresetId =
  | 'automatic'
  | 'low'
  | 'medium'
  | 'high'
  | 'ultra'
  | 'cinematic';

export interface WaypointDef {
  id: string;
  num: number;
  name: string;
  grid: string;
  xKm: number;
  zKm: number;
  x: number; // meters
  z: number; // meters
  gateAgl: number; // gate center height above terrain/sea level (meters)
  gateRadius: number;
  feature: string;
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
export const GRID_CELL_KM = 8;

/**
 * Exact waypoint coordinates from Pilot Handbook p.13 (Developer Appendix)
 * Origin: Northwest corner (0, 0). X increases east, Z increases south.
 */
export const WAYPOINTS: WaypointDef[] = [
  { id: '01', num: 1, name: 'Vayu Field', grid: 'B5', xKm: 11.20, zKm: 35.68, x: 11200, z: 35680, gateAgl: 260, gateRadius: 190, feature: 'Spawn and reset' },
  { id: '02', num: 2, name: 'Setu Bridge', grid: 'C5', xKm: 19.68, zKm: 35.68, x: 19680, z: 35680, gateAgl: 240, gateRadius: 185, feature: 'Twin spans' },
  { id: '03', num: 3, name: 'Maya City', grid: 'D4', xKm: 28.40, zKm: 29.12, x: 28400, z: 29120, gateAgl: 320, gateRadius: 195, feature: 'Harbour skyline' },
  { id: '04', num: 4, name: 'Varna Bay', grid: 'E4', xKm: 37.28, zKm: 27.68, x: 37280, z: 27680, gateAgl: 260, gateRadius: 210, feature: 'Open water' },
  { id: '05', num: 5, name: 'Tara Isles', grid: 'F5', xKm: 43.60, zKm: 36.40, x: 43600, z: 36400, gateAgl: 250, gateRadius: 200, feature: 'Island chain' },
  { id: '06', num: 6, name: 'Deep Beacon', grid: 'D6', xKm: 28.40, zKm: 44.40, x: 28400, z: 44400, gateAgl: 250, gateRadius: 195, feature: 'Light tower' },
  { id: '07', num: 7, name: 'Aranya Wood', grid: 'B3', xKm: 12.16, zKm: 20.88, x: 12160, z: 20880, gateAgl: 260, gateRadius: 185, feature: 'Forest canopy' },
  { id: '08', num: 8, name: 'Rudra Bend', grid: 'C3', xKm: 19.60, zKm: 18.88, x: 19600, z: 18880, gateAgl: 250, gateRadius: 185, feature: 'River turn' },
  { id: '09', num: 9, name: 'Jal Falls', grid: 'D3', xKm: 27.44, zKm: 21.04, x: 27440, z: 21040, gateAgl: 270, gateRadius: 185, feature: 'Waterfall' },
  { id: '10', num: 10, name: 'Shaila Pass', grid: 'D2', xKm: 28.64, zKm: 10.48, x: 28640, z: 10480, gateAgl: 290, gateRadius: 195, feature: 'Saddle' },
  { id: '11', num: 11, name: 'Hima Peak', grid: 'B1', xKm: 12.16, zKm: 4.32, x: 12160, z: 4320, gateAgl: 320, gateRadius: 210, feature: 'Snow ridge' },
  { id: '12', num: 12, name: 'Surya Cliffs', grid: 'E2', xKm: 37.12, zKm: 12.80, x: 37120, z: 12800, gateAgl: 270, gateRadius: 195, feature: 'Cliff edge' },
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
  { id: 'chase', num: '01', name: 'Chase', description: 'Behind the jet keeping the next gate visible.' },
  { id: 'cockpit', num: '02', name: 'Cockpit', description: 'Inside the canopy with horizon pitch ladder.' },
  { id: 'side-tracking', num: '03', name: 'Side tracking', description: 'Fly parallel to cliffs and coastline.' },
  { id: 'wing-mount', num: '04', name: 'Wing mount', description: 'Watch wingtip condensation trails form.' },
  { id: 'front-view', num: '05', name: 'Front view', description: 'Look back at the nose with receding skyline.' },
  { id: 'fly-by', num: '06', name: 'Fly-by', description: 'Stationary trackside camera as jet passes.' },
  { id: 'free-orbit', num: '07', name: 'Free orbit', description: 'Drag mouse or finger to orbit the aircraft.' },
  { id: 'cinematic-auto', num: '08', name: 'Cinematic auto', description: 'Alternates chase, side, wing, and fly-by shots.' },
];

export const GRAPHICS_UPGRADES: GraphicsUpgradeDef[] = [
  { id: 1, startSec: 0, endSec: 5, name: 'PBR materials', description: 'Metal panels, canopy glass and paint reflect the sky differently.' },
  { id: 2, startSec: 5, endSec: 10, name: 'Ridged fractal terrain', description: 'Flat slopes become broken ridges, valleys and exposed cliffs.' },
  { id: 3, startSec: 10, endSec: 15, name: 'Procedural foliage', description: 'Trees gather below the snow line and thin out on steep slopes.' },
  { id: 4, startSec: 15, endSec: 20, name: 'Particle simulation', description: 'Exhaust trails stretch behind the engines. Spray lifts near water.' },
  { id: 5, startSec: 20, endSec: 25, name: 'Procedural city', description: 'Streets, towers, traffic and bridge spans fill the coastal plain.' },
  { id: 6, startSec: 25, endSec: 30, name: 'Screen-space reflections', description: 'Glass and wet roads mirror scenery visible in the frame.' },
  { id: 7, startSec: 30, endSec: 35, name: 'Ocean wave spectrum', description: 'Large swells carry smaller ripples. Foam gathers near the shore.' },
  { id: 8, startSec: 35, endSec: 40, name: 'Ray-marched vapor', description: 'Wisps condense around the wings as the jet banks.' },
  { id: 9, startSec: 40, endSec: 45, name: 'Volumetric clouds', description: 'Clouds have depth. The view softens as the jet enters a cloud.' },
  { id: 10, startSec: 45, endSec: 50, name: 'God rays', description: 'Shafts of light pass through openings in the cloud cover.' },
  { id: 11, startSec: 50, endSec: 55, name: 'Anamorphic lens', description: 'Bright highlights stretch into streaks as the camera faces the sun.' },
];

export const TIME_OF_DAY_OPTIONS: { id: TimeOfDayId; label: string }[] = [
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'golden-hour', label: 'Golden Hour' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];
