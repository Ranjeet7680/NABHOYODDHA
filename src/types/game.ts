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
  | 'SHISHYA'
  | 'VAYU SENANI'
  | 'AKASHA VEER'
  | 'GARUDA YODDHA'
  | 'VAJRA VEER'
  | 'AGNI SENAPATI'
  | 'NABH NAYAK'
  | 'AKASHA SAMRAT'
  | 'MAHAYODDHA'
  | 'NABHOYODDHA';

export type VisualFilterId =
  | 'original'
  | 'cinematic'
  | 'realistic'
  | 'vibrant'
  | 'hdr-punch'
  | 'golden-hour'
  | 'cool-blue'
  | 'military'
  | 'desert'
  | 'arctic'
  | 'night-vision'
  | 'black-and-white'
  | 'retro'
  | 'teal-and-orange'
  | 'custom';

export type GyroModeId = 'off' | 'always' | 'flight' | 'cockpit' | 'hybrid' | 'freelook';
export type ControlCurveId = 'linear' | 'smooth' | 'progressive' | 'custom';
export type ColorblindModeId = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
export type HudDisplayModeId = 'full' | 'minimal' | 'off';
export type VoiceLanguageId = 'en' | 'hi' | 'hinglish';
export type TextureResolutionId = 'very-low' | 'low' | 'medium' | 'high' | 'ultra';

export interface CustomVisualPreset {
  id: string;
  name: string;
  values: ColorCorrectionSettings;
}

export interface ColorCorrectionSettings {
  brightness: number; // -0.5..0.5 (default 0)
  contrast: number; // 0.6..1.6 (default 1.04)
  saturation: number; // 0..1.8 (default 1.05)
  exposure: number; // 0.6..1.6 (default 1.0)
  gamma: number; // 0.7..1.4 (default 1.0)
  sharpness: number; // 0..1 (default 0.25)
  temperature: number; // -1..1 (default 0)
  tint: number; // -1..1 (default 0)
  highlights: number; // -0.5..0.5 (default 0)
  shadows: number; // -0.5..0.5 (default 0)
  bloomIntensity: number; // 0..1 (default 0.25)
  vignette: number; // 0..0.6 (default 0.18)
  filterIntensity: number; // 0..1 (default 1.0)
  ambientIntensity: number; // 0.5..1.6 (default 1.0)
  sunlightIntensity: number; // 0.5..1.6 (default 1.0)
}

export interface HudControlPosition {
  xPct: number;
  yPct: number;
  scale?: number;
}

export interface CustomHudLayout {
  id: string;
  name: string;
  positions: Record<string, HudControlPosition>;
}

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
  cinematicCamera?: string;
  startEngine?: string;
  autoLanding?: string;
  shutdownEngine?: string;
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
    fpsLimit: 24 | 30 | 45 | 60 | 90 | 120 | 0;
    antiAliasing: boolean;
    textureQuality: 'low' | 'medium' | 'high';
    textureResolutions: Record<string, TextureResolutionId>;
    anisotropicLevel: 1 | 2 | 4 | 8 | 16;
    shadowQuality: 'off' | 'low' | 'medium' | 'high';
    shadowResolution: 0 | 512 | 1024 | 2048 | 4096;
    shadowDistance: number;
    contactShadows: boolean;
    reflectionQuality: 'off' | 'low' | 'high';
    waterQuality: 'basic' | 'spectrum';
    oceanReflections: boolean;
    waterTransparency: boolean;
    shorelineFoam: boolean;
    shipWakes: boolean;
    waterRefraction: boolean;
    cloudQuality: 'flat' | 'volumetric';
    cloudShadows: boolean;
    cloudRenderDistance: number;
    terrainDetail: 'basic' | 'ridged';
    terrainQuality?: 'low' | 'medium' | 'high' | 'ultra';
    terrainDetailDistance?: number;
    vegetationDensity: number; // 0..1
    drawDistance: number; // 20000..55000
    particleEffects: boolean;
    particleQuality: 'low' | 'medium' | 'high' | 'ultra';
    motionBlur: boolean;
    motionBlurIntensity: number; // 0..1
    motionBlurQuality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
    peripheralBlur: boolean;
    cameraMotionBlur: boolean;
    afterburnerBlur: boolean;
    bloom: boolean;
    ambientOcclusion: boolean;
    sunShafts: boolean;
    sunGlare: boolean;
    lensFlare: boolean;
    chromaticAberration: boolean;
    colorGrading: boolean;
    visualFilter: VisualFilterId;
    colorCorrection: ColorCorrectionSettings;
    customVisualPresets: CustomVisualPreset[];
    anisotropicFiltering: boolean;
    volumetricLighting: boolean;
    atmosphericScattering: boolean;
    heatDistortion: boolean;
    vaporEffects: boolean;
    speedStreaks: boolean;
    nightLighting: boolean;
    engineEmissive: number;
    explosionLights: boolean;
    exhaustQuality: 'low' | 'medium' | 'high' | 'ultra';
    fpsCounter: boolean;
    performanceOverlay: boolean;
  };
  audio: {
    master: number;
    engine: number;
    wind: number;
    environment: number;
    explosions: number;
    commanderVoice: number;
    pilotVoice: number;
    radioComms: number;
    victoryMusic: number;
    ui: number;
    warnings: number;
    checkpoints: number;
    music: number;
    voiceLanguage: VoiceLanguageId;
    subtitlesEnabled: boolean;
    subtitleSize: 'sm' | 'md' | 'lg';
    subtitleBgOpacity: number;
    showSpeakerWaveform: boolean;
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
    mouseSteering: boolean;
    touchSensitivity: number;
    gamepadSensitivity: number;
    pitchSensitivity: number;
    rollSensitivity: number;
    yawSensitivity: number;
    cameraSensitivity: number;
    invertPitch: boolean;
    invertRoll: boolean;
    invertCamera: boolean;
    joystickMode: 'fixed' | 'floating';
    joystickSize: number; // 0.75..1.4
    joystickSizePx: number; // 100..160
    touchOpacity: number; // 0.35..1.0
    leftHanded: boolean;
    gyroscope: boolean;
    gyroMode: GyroModeId;
    gyroPitchSens: number;
    gyroRollSens: number;
    gyroDeadZoneDeg: number;
    gyroMaxTiltDeg: number;
    gyroSmoothing: number;
    autoStabilization: number;
    controlCurve: ControlCurveId;
    hapticFeedback: boolean;
    gamepadDeadZone: number;
    touchDeadZone: number;
    activeHudLayoutId: string;
    hudPositions: Record<string, HudControlPosition>;
    customHudLayouts: CustomHudLayout[];
  };
  camera: {
    defaultCamera: CameraModeId;
    fov: number;
    boostFov: number;
    distance: number;
    height: number;
    smoothing: number;
    shake: boolean;
    shakeIntensity: number; // 0..1.5
    dynamicZoom: boolean;
    fovDamping: number; // 3..14
    horizonStabilization: boolean;
    cameraCollision: boolean;
    headMovement: boolean;
    portraitFraming: boolean;
  };
  hud: {
    visible: boolean;
    mode: HudDisplayModeId;
    opacity: number;
    scale: number;
    miniMap: boolean;
    radarSize: number;
    compass: boolean;
    artificialHorizon: boolean;
    speedIndicator: boolean;
    altitudeIndicator: boolean;
    checkpointIndicator: boolean;
    healthFuelIndicator: boolean;
    warnings: boolean;
    missionTimer: boolean;
    fpsCounter: boolean;
    highContrast: boolean;
    colorblindMode: ColorblindModeId;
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
    reducedFlashing: boolean;
    highContrast: boolean;
    colorBlindIndicators: boolean;
    colorblindMode: ColorblindModeId;
    largerText: boolean;
    largerTouchTargets: boolean;
    disableShake: boolean;
    visualWarnings: boolean;
    screenReaderLabels: boolean;
    assistedFlight: boolean;
    simplifiedControls: boolean;
  };
  privacy: {
    analyticsConsent: boolean;
    wakeLockEnabled: boolean;
    ambientLightAuto: boolean;
    wifiOnlyDownloads: boolean;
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
