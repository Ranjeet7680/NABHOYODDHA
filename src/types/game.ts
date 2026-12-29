import type {
  CameraModeId,
  GameModeId,
  QualityPresetId,
  TimeOfDayId,
  WeatherId,
} from '../data/worldData';

export type LanguageId = 'en' | 'hi' | 'sa';
export type UnitSystem = 'metric' | 'imperial';
export type HandlingMode = 'arcade' | 'advanced';
export type DifficultyId = 'rookie' | 'pilot' | 'ace';

export type LiveryId = string;

export type PilotRank =
  | 'Cadet'
  | 'Trainee Pilot'
  | 'Flying Officer'
  | 'Flight Lieutenant'
  | 'Squadron Leader'
  | 'Wing Commander'
  | 'Sky Marshal'
  | 'Nabhoyoddha';

export interface AircraftLivery {
  id: LiveryId;
  name: string;
  baseHex: string;
  accentHex: string;
  stripeHex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface AircraftSpec {
  id: string;
  name: string;
  code: string;
  role: string;
  engine: string;
  maxSpeedKmh: number;
  ceilingM: number;
  climbRateMs: number;
  handlingRating: number;
  description: string;
}

export interface KeyBindings {
  throttleUp: string;
  throttleDown: string;
  rollLeft: string;
  rollRight: string;
  pitchUp: string;
  pitchDown: string;
  yawLeft: string;
  yawRight: string;
  boost: string;
  airbrake: string;
  landingGear: string;
  flaps: string;
  landingLights: string;
  wheelBrakes: string;
  cycleCamera: string;
  toggleHud: string;
  worldMap: string;
  autopilot: string;
  reset: string;
  graphicsCompare: string;
  graphicsEvolution: string;
  flares?: string;
  fullscreen: string;
  pause: string;
}

export type SquadModeId = 'solo' | 'duo' | 'squad';

export interface DailyMissionItem {
  id: string;
  label: string;
  xpReward: number;
  coinsReward: number;
  diamondsReward: number;
  progress: number;
  target: number;
  claimed: boolean;
}

export interface LobbyProgressionState {
  schemaVersion: number;
  coins: number;
  diamonds: number;
  rankPoints: number;
  rankTitle: string;
  seasonPassPremium: boolean;
  seasonTier: number;
  seasonXp: number;
  squadMode: SquadModeId;
  dailyDateKey: string;
  dailyMissions: DailyMissionItem[];
  unlockedItemIds: string[];
  equippedFlareId: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  clanRole: string;
  mailUnreadCount: number;
  squadFriendsOnline: number;
}

export interface FullSettings {
  general: {
    language: LanguageId;
    units: UnitSystem;
    autoLogin: boolean;
    startupAnimation: boolean;
    tutorialVisibility: boolean;
    notifications: boolean;
    cloudSync: boolean;
    autoSave: boolean;
  };
  graphics: {
    preset: QualityPresetId;
    resolutionScale: number; // 0.5..1.5
    dynamicResolution: boolean;
    fpsLimit: 30 | 60 | 90 | 120;
    antiAliasing: boolean;
    textureQuality: 'low' | 'medium' | 'high';
    shadowQuality: 'off' | 'low' | 'medium' | 'high';
    reflectionQuality: 'off' | 'low' | 'high';
    waterQuality: 'basic' | 'spectrum';
    cloudQuality: 'flat' | 'volumetric';
    terrainDetail: 'basic' | 'ridged';
    vegetationDensity: number; // 0..1
    drawDistance: number; // 20000..55000
    particleEffects: boolean;
    particleQuality: 'low' | 'medium' | 'high' | 'ultra';
    motionBlur: boolean;
    motionBlurIntensity: number; // 0..1
    motionBlurQuality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
    peripheralBlur: boolean;
    cameraMotionBlur: boolean;
    bloom: boolean;
    ambientOcclusion: boolean;
    sunShafts: boolean;
    lensFlare: boolean;
    chromaticAberration: boolean;
    colorGrading: boolean;
    anisotropicFiltering: boolean;
    volumetricLighting: boolean;
    atmosphericScattering: boolean;
    heatDistortion: boolean;
    vaporEffects: boolean;
    exhaustQuality: 'low' | 'medium' | 'high' | 'ultra';
    fpsCounter: boolean;
  };
  audio: {
    master: number;
    engine: number;
    wind: number;
    environment: number;
    ui: number;
    warnings: number;
    checkpoints: number;
    music: number;
    muted: boolean;
    muteOnBackground: boolean;
  };
  gameplay: {
    handling: HandlingMode;
    flightAssist: boolean;
    autoLeveling: boolean;
    stallAssist: boolean;
    collisionDetection: boolean;
    difficulty: DifficultyId;
    checkpointGuidance: boolean;
    autopilotDefault: boolean;
    tutorialHints: boolean;
    autoRestart: boolean;
    unlimitedBoostFreeFlight: boolean;
  };
  controls: {
    bindings: KeyBindings;
    mouseSensitivity: number;
    touchSensitivity: number;
    gamepadSensitivity: number;
    invertPitch: boolean;
    invertCamera: boolean;
    joystickSize: number; // 0.75..1.4
    touchOpacity: number; // 0.35..1.0
    leftHanded: boolean;
    gyroscope: boolean;
    hapticFeedback: boolean;
    gamepadDeadZone: number;
    touchDeadZone: number;
  };
  camera: {
    defaultCamera: CameraModeId;
    fov: number;
    distance: number;
    height: number;
    smoothing: number;
    shake: boolean;
    shakeIntensity: number; // 0..1.5
    dynamicZoom: boolean;
    fovDamping: number; // 3..14
    horizonStabilization: boolean;
    portraitFraming: boolean;
  };
  hud: {
    visible: boolean;
    opacity: number;
    scale: number;
    miniMap: boolean;
    compass: boolean;
    artificialHorizon: boolean;
    speedIndicator: boolean;
    altitudeIndicator: boolean;
    checkpointIndicator: boolean;
    warnings: boolean;
    missionTimer: boolean;
    fpsCounter: boolean;
    highContrast: boolean;
  };
  weather: {
    condition: WeatherId;
    timeOfDay: TimeOfDayId;
    windIntensity: number; // 0..1
    cloudDensity: number; // 0.2..1.5
    visibilityKm: number; // 10..48
    transitions: boolean;
  };
  accessibility: {
    reducedMotion: boolean;
    highContrast: boolean;
    colorBlindIndicators: boolean;
    largerText: boolean;
    largerTouchTargets: boolean;
    disableShake: boolean;
    visualWarnings: boolean;
    screenReaderLabels: boolean;
  };
  privacy: {
    analyticsConsent: boolean;
  };
}

export interface PilotProfile {
  uid: string;
  isGuest: boolean;
  callsign: string;
  email: string | null;
  emailVerified: boolean;
  providerId: string;
  avatarId: string;
  rank: PilotRank;
  level: number;
  xp: number;
  totalFlights: number;
  totalDistanceKm: number;
  totalFlightTimeSec: number;
  completedMissions: number;
  selectedAircraft: string;
  selectedLivery: LiveryId;
  createdAt: string;
  updatedAt: string;
  lastLogin: string;
}

export interface FlightRecord {
  id: string;
  timestamp: string;
  missionId: GameModeId;
  missionName: string;
  aircraftId: string;
  liveryId: LiveryId;
  durationSec: number;
  distanceKm: number;
  maxSpeedKmh: number;
  checkpointsCompleted: number;
  totalCheckpoints: number;
  stuntScore: number;
  penaltiesSec: number;
  result: 'completed' | 'failed' | 'aborted';
  personalBest: boolean;
  assisted: boolean;
  xpEarned: number;
  stars: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  titleHi: string;
  description: string;
  conditionText: string;
  icon: string;
  target: number;
  xpReward: number;
  category: 'flight' | 'exploration' | 'mastery' | 'weather' | 'stunt';
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
  progress: number;
  xpAwarded: boolean;
}

export interface MissionProgress {
  missionId: GameModeId;
  attempts: number;
  completions: number;
  bestTimeSec: number | null;
  bestStars: number;
  cleanRuns: number;
  lastPlayedAt: string;
}

export interface TrainingLesson {
  id: string;
  number: number;
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  steps: string[];
  stepsHi: string[];
  practiceMode: GameModeId;
  practiceWaypoint: string;
  xpReward: number;
}
