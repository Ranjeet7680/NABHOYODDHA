import * as THREE from 'three';
import { InputController, type ActionCommand } from '../core/InputController';
import { Loop } from '../core/Loop';
import { createRenderer, resizeRenderer } from '../core/Renderer';
import { createDefaultSettings } from '../data/gameCatalog';
import {
  CAMERA_MODES,
  GAME_MODES,
  GRAPHICS_UPGRADES,
  ROUTES,
  WAYPOINT_BY_ID,
  type CameraModeId,
  type GameModeId,
  type QualityPresetId,
  type RouteId,
  type TimeOfDayId,
  type WeatherId,
} from '../data/worldData';
import { FlightModel, type FlightControlInput, type FlightTelemetry } from '../physics/FlightModel';
import { AudioSystem, type AudioLevels } from '../systems/AudioSystem';
import { CameraRig } from '../systems/CameraRig';
import { PostPipeline } from '../systems/PostPipeline';
import type { ColorCorrectionSettings, FullSettings, LiveryId, VisualFilterId } from '../types/game';
import { DEFAULT_COLOR_CORRECTION } from '../data/gameCatalog';
import { createSeededRandom } from '../utils/random';
import { createDefaultCustomizationConfig } from './customization/AircraftPresets';
import type { AircraftCustomizationConfig } from './customization/types';
import { DestructibleProps } from '../world/DestructibleProps';
import { Landmarks } from '../world/Landmarks';
import { NilaCoastWorld } from '../world/NilaCoastWorld';
import { OceanSimulation } from '../world/OceanShader';
import { ParticleEffects } from '../world/ParticleEffects';
import { ProceduralCities } from '../world/ProceduralCities';
import { TransportNetwork } from '../world/TransportNetwork';
import { getWaypointWorldPos, sampleTerrainHeight } from '../world/TerrainHeight';
import { ProceduralAircraft } from './aircraft/AircraftBuilder';
import {
  AircraftLifecycleController,
  type LifecycleHudInfo,
} from './AircraftLifecycleController';
import { VolumetricClouds } from '../world/VolumetricClouds';
import { LandingSmoke } from './effects/LandingSmoke';
import { FlareSystem } from './effects/FlareSystem';
import { ExplosionVFX } from './effects/ExplosionVFX';
import { SpeedLines } from './effects/SpeedLines';
import { WorldTargetsManager, type LockedTargetHudInfo } from './WorldTargetsManager';
import { WingVapor } from './effects/WingVapor';
import { KaalgarhFortress } from '../world/KaalgarhFortress';
import { WorldColliderIndex } from '../world/WorldColliders';
import { intersectOrientedGate, segmentToPointDistance } from './FlightPhysics';
import { FlightSimulation } from './FlightSimulation';
import { Atmosphere, LIGHTING_PALETTES } from './graphics/Atmosphere';
import type { MotionBlurQuality } from './graphics/MotionBlurPass';
import { ShadowManager } from './graphics/ShadowManager';
import { NavigationSystem, type NavigationState } from './NavigationSystem';
import { PerformanceManager } from './PerformanceManager';
import { ReplaySystem } from './ReplaySystem';
import { WeatherSystem } from './WeatherSystem';
import { setPbrTextureTier } from '../world/PbrTextureLibrary';
import { WorldOriginController } from '../world/WorldOrigin';

export interface UserSettings {
  preset: QualityPresetId;
  invertPitch: boolean;
  sensitivity: number;
  deadZone: number;
  flightAssist: boolean;
  autoLeveling: boolean;
  stallAssist: boolean;
  collisionDetection: boolean;
  unlimitedBoostFreeFlight: boolean;
  handling: 'arcade' | 'advanced';
  cameraShake: boolean;
  shakeIntensity: number;
  motionBlur: boolean;
  motionBlurIntensity: number;
  motionBlurQuality: MotionBlurQuality;
  peripheralBlur: boolean;
  cameraMotionBlur: boolean;
  fixedBoostFov: boolean;
  fovDamping: number;
  tiltSteering: boolean;
  showRouteMarkers: boolean;
  portraitFraming: boolean;
  drawDistance: number;
  vegetationDensity: number;
  resolutionScale: number;
  dynamicResolution: boolean;
  antiAliasing: boolean;
  bloom: boolean;
  sunShafts: boolean;
  lensFlare: boolean;
  chromaticAberration: boolean;
  colorGrading: boolean;
  heatDistortion: boolean;
  vaporEffects: boolean;
  exhaustQuality: 'low' | 'medium' | 'high' | 'ultra';
  atmosphericScattering: boolean;
  particleEffects: boolean;
  waterQuality: 'basic' | 'spectrum';
  cloudQuality: 'flat' | 'volumetric';
  terrainDetail: 'basic' | 'ridged';
  terrainQuality: 'low' | 'medium' | 'high' | 'ultra';
  terrainDetailDistance: number;
  groundTextureResolution: 512 | 1024 | 2048 | 4096;
  anisotropicLevel: 1 | 2 | 4 | 8 | 16;
  cloudShadows: boolean;
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  reflectionQuality: 'off' | 'low' | 'high';
  visualFilter: VisualFilterId;
  colorCorrection: ColorCorrectionSettings;
  audio: AudioLevels;
}

export interface TargetProjection {
  visible: boolean;
  onScreen: boolean;
  xPct: number;
  yPct: number;
  edgeAngleDeg: number;
  waypointId: string;
  waypointName: string;
  distanceKm: number;
  legDistanceKm: number;
  bearingDeg: number;
  etaSec: number | null;
  color: string;
}

export interface PhotoModeState {
  active: boolean;
  fov: number;
  rollDeg: number;
  exposure: number;
  warmth: number;
  contrast: number;
  saturation: number;
  aspectRatio: '16:9' | '9:16' | '1:1' | '21:9';
  motionBlurPreview: boolean;
}

export interface ReplayUiState {
  active: boolean;
  playing: boolean;
  cursorSec: number;
  durationSec: number;
  speed: number;
  events?: { type: 'flare' | 'checkpoint' | 'touchdown'; relSec: number; label: string }[];
}

export interface EngineUiSnapshot {
  started: boolean;
  paused: boolean;
  hudHidden: boolean;
  modeId: GameModeId;
  routeId: RouteId;
  cameraId: CameraModeId;
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  autopilot: boolean;
  basicPreview: boolean;
  activeGateIndex: number;
  totalGates: number;
  modeTimerSec: number;
  missedGates: number;
  penaltySec: number;
  bestTimeTrialSec: number | null;
  cleanRun: boolean;
  modeComplete: boolean;
  modeStatusText: string;
  stuntStars: number;
  stuntPhase: string;
  formationHoldSec: number;
  formationInSlot: boolean;
  formationDistM: number;
  evolutionElapsedSec: number;
  evolutionActiveStep: number;
  evolutionComplete: boolean;
  fps: number;
  telemetry: FlightTelemetry;
  navigation: NavigationState;
  targetProjection: TargetProjection;
  photoMode: PhotoModeState;
  replay: ReplayUiState;
  jetX: number;
  jetZ: number;
  miniMapDataUrl: string;
  activeWaypoints: string[];
  routeColor: string;
  flareCooldown: number;
  healthPct: number;
  fuelPct: number;
  lifecycle: LifecycleHudInfo;
  gateRecoveryCue?: string | null;
  combatScore: number;
  combatCombo: number;
  dronesDestroyed: number;
  circuitLap: number;
  lockedTarget: LockedTargetHudInfo | null;
  settings: UserSettings;
}

export interface TrailerEngineDirective {
  dt: number;
  simTime: number;
  aircraftId?: string;
  jetPosition: THREE.Vector3;
  jetQuaternion: THREE.Quaternion;
  jetVelocity: THREE.Vector3;
  speedMs: number;
  throttle: number;
  afterburner: boolean;
  afterburnerLevel: number;
  transonicIntensity?: number;
  rollInput: number;
  pitchInput: number;
  yawInput: number;
  gLoad: number;
  aoaDeg: number;
  gearDeployed: boolean;
  flapsDeployed: boolean;
  landingLights: boolean;
  wheelCompression: { nose: number; left: number; right: number };
  cockpitPower: number;
  cockpitAlertAmber: boolean;
  navLightsEnabled: boolean;
  canopyOpen?: boolean;
  cameraPosition: THREE.Vector3;
  cameraQuaternion: THREE.Quaternion;
  cameraFov: number;
  cameraCut: boolean;
  isCockpit: boolean;
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  sunElevOverrideDeg?: number;
  sunAzimuthOverrideDeg?: number;
  exposureOverride?: number;
  cloudDensityOverride?: number;
  showRouteGates: boolean;
  routeWaypoints?: string[];
  routeColor?: string;
  activeGateIndex: number;
  triggerGateBurstIndex?: number;
  triggerFlares?: boolean;
  triggerTakeoffDust?: boolean;
  hideJet?: boolean;
  postOverrides?: {
    bloomStrength?: number;
    godRays?: boolean;
    anamorphic?: boolean;
    ssr?: boolean;
    motionBlurIntensity?: number;
    chromaticAberration?: boolean;
    warmth?: number;
    contrast?: number;
    saturation?: number;
    vignette?: number;
    speedVignette?: number;
  };
  emitHudSnapshot?: boolean;
}

const STORAGE_KEY = 'nabhoyoddha_save_v1';

interface SavedProgress {
  bestTimeTrialSec: number | null;
  canyonCleanRuns: number;
  stuntBestStars: number;
  formationCompleted: number;
  settings?: Partial<UserSettings>;
}

const baseDefaults = createDefaultSettings();
const DEFAULT_SETTINGS: UserSettings = {
  preset: baseDefaults.graphics.preset,
  invertPitch: baseDefaults.controls.invertPitch,
  sensitivity: baseDefaults.controls.mouseSensitivity,
  deadZone: baseDefaults.controls.gamepadDeadZone,
  flightAssist: baseDefaults.gameplay.flightAssist,
  autoLeveling: baseDefaults.gameplay.autoLeveling,
  stallAssist: baseDefaults.gameplay.stallAssist,
  collisionDetection: baseDefaults.gameplay.collisionDetection,
  unlimitedBoostFreeFlight: baseDefaults.gameplay.unlimitedBoostFreeFlight,
  handling: baseDefaults.gameplay.handling,
  cameraShake: baseDefaults.camera.shake,
  shakeIntensity: baseDefaults.camera.shakeIntensity,
  motionBlur: baseDefaults.graphics.motionBlur,
  motionBlurIntensity: baseDefaults.graphics.motionBlurIntensity,
  motionBlurQuality: baseDefaults.graphics.motionBlurQuality,
  peripheralBlur: baseDefaults.graphics.peripheralBlur,
  cameraMotionBlur: baseDefaults.graphics.cameraMotionBlur,
  fixedBoostFov: !baseDefaults.camera.dynamicZoom,
  fovDamping: baseDefaults.camera.fovDamping,
  tiltSteering: baseDefaults.controls.gyroscope,
  showRouteMarkers: baseDefaults.gameplay.checkpointGuidance,
  portraitFraming: baseDefaults.camera.portraitFraming,
  drawDistance: baseDefaults.graphics.drawDistance,
  vegetationDensity: baseDefaults.graphics.vegetationDensity,
  resolutionScale: baseDefaults.graphics.resolutionScale,
  dynamicResolution: baseDefaults.graphics.dynamicResolution,
  antiAliasing: baseDefaults.graphics.antiAliasing,
  bloom: baseDefaults.graphics.bloom,
  sunShafts: baseDefaults.graphics.sunShafts,
  lensFlare: baseDefaults.graphics.lensFlare,
  chromaticAberration: baseDefaults.graphics.chromaticAberration,
  colorGrading: baseDefaults.graphics.colorGrading,
  heatDistortion: baseDefaults.graphics.heatDistortion,
  vaporEffects: baseDefaults.graphics.vaporEffects,
  exhaustQuality: baseDefaults.graphics.exhaustQuality,
  atmosphericScattering: baseDefaults.graphics.atmosphericScattering,
  particleEffects: baseDefaults.graphics.particleEffects,
  waterQuality: baseDefaults.graphics.waterQuality,
  cloudQuality: baseDefaults.graphics.cloudQuality,
  terrainDetail: baseDefaults.graphics.terrainDetail,
  terrainQuality: 'high',
  terrainDetailDistance: baseDefaults.graphics.terrainDetailDistance ?? 2400,
  groundTextureResolution: 2048,
  anisotropicLevel: baseDefaults.graphics.anisotropicLevel,
  cloudShadows: baseDefaults.graphics.cloudShadows,
  shadowQuality: baseDefaults.graphics.shadowQuality,
  reflectionQuality: baseDefaults.graphics.reflectionQuality,
  visualFilter: baseDefaults.graphics.visualFilter,
  colorCorrection: { ...DEFAULT_COLOR_CORRECTION },
  audio: {
    muted: baseDefaults.audio.muted,
    engine: baseDefaults.audio.engine,
    wind: baseDefaults.audio.wind,
    alerts: baseDefaults.audio.warnings,
    environment: baseDefaults.audio.environment,
    checkpoints: baseDefaults.audio.checkpoints,
  },
};

const _leftTipWorld = new THREE.Vector3();
const _rightTipWorld = new THREE.Vector3();
const _jetRightAxis = new THREE.Vector3();
const _flareUp = new THREE.Vector3();
const _flareBack = new THREE.Vector3();
const _autopilotTarget = new THREE.Vector3();
const _gateVec = new THREE.Vector3();
const _sunWorld = new THREE.Vector3();
const _replayPos = new THREE.Vector3();
const _replayQuat = new THREE.Quaternion();
const _zeroAngular = new THREE.Vector3();

export class NabhoyoddhaEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(58, 1, 2.0, 56000);
  private readonly post: PostPipeline;
  private readonly loop: Loop;

  readonly input: InputController;
  readonly audio = new AudioSystem();
  readonly flight = new FlightModel();
  readonly simulation = new FlightSimulation();
  readonly navigation = new NavigationSystem();
  readonly weatherSystem = new WeatherSystem();
  readonly replay = new ReplaySystem();
  readonly perf = new PerformanceManager();
  readonly cameraRig: CameraRig;
  readonly lifecycle = new AircraftLifecycleController();

  private readonly atmosphere = new Atmosphere();
  private readonly world: NilaCoastWorld;
  private readonly ocean: OceanSimulation;
  private readonly clouds: VolumetricClouds;
  private readonly landmarks: Landmarks;
  private readonly proceduralCities: ProceduralCities;
  private readonly transportNetwork: TransportNetwork;
  private readonly destructibles: DestructibleProps;
  readonly kaalgarh = new KaalgarhFortress();
  readonly explosions = new ExplosionVFX();
  private readonly worldColliders = new WorldColliderIndex();
  private readonly worldOriginGroup = new THREE.Group();
  private readonly worldOrigin = new WorldOriginController();
  private readonly shadowManager: ShadowManager;
  private inOriginRenderFrame = false;
  private reflTarget: THREE.WebGLRenderTarget | null = null;
  private readonly reflCamera = new THREE.PerspectiveCamera();
  private readonly reflMatrix = new THREE.Matrix4();
  private gateResetGuardSec = 0;
  private gateRecoveryCue: string | null = null;
  private gateRecoveryTimer = 0;
  private preReplayState: {
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
    speedMs: number;
    throttle: number;
    gearDeployed: boolean;
    airbrakeActive: boolean;
    afterburnerActive: boolean;
    gLoad: number;
  } | null = null;
  private customRouteWaypoints: string[] | null = null;
  private customRouteColor = '#55E6FF';
  private readonly particles: ParticleEffects;
  private readonly wingVapor = new WingVapor();
  private readonly speedLines = new SpeedLines();
  private readonly landingSmoke = new LandingSmoke();
  private readonly flares = new FlareSystem();
  private readonly worldTargets = new WorldTargetsManager();
  private equippedFlareId = 'flare-amber-std';
  private jet: ProceduralAircraft = new ProceduralAircraft('vayu-mk1', false);
  private leadWingman: ProceduralAircraft | null = null;
  private wingWingman: ProceduralAircraft | null = null;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;

  private readonly sunDir = new THREE.Vector3(0.5, 0.35, -0.4).normalize();
  private readonly sunColor = new THREE.Color(0xfff3d6);
  private readonly horizonColor = new THREE.Color(0x9bd1ef);
  private readonly zenithColor = new THREE.Color(0x1d5fa3);

  private started = false;
  private paused = false;
  private hudHidden = false;
  private modeId: GameModeId = 'free-flight';
  private routeId: RouteId = 'first-circuit';
  private timeOfDay: TimeOfDayId = 'golden-hour';
  private weather: WeatherId = 'clear';
  private autopilot = false;
  private basicPreview = false;

  private activeGateIndex = 0;
  private modeTimerSec = 0;
  private missedGates = 0;
  private penaltySec = 0;
  private cleanRun = true;
  private modeComplete = false;
  private modeStatusText = 'Follow the amber rings over Setu Bridge';

  private formationProgress = 0;
  private formationHoldSec = 0;
  private formationInSlot = false;
  private formationDistM = 999;
  private formationPhase: 'join-hold' | 'beacon' | 'home' | 'complete' = 'join-hold';
  private readonly formationLeadPos = new THREE.Vector3();
  private readonly formationLeadQuat = new THREE.Quaternion();
  private readonly formationSlotPos = new THREE.Vector3();

  private evolutionElapsedSec = 0;
  private evolutionActiveStep = 11;
  private evolutionComplete = false;

  private photoMode: PhotoModeState = {
    active: false,
    fov: 54,
    rollDeg: 0,
    exposure: 1.02,
    warmth: 0.06,
    contrast: 1.05,
    saturation: 1.07,
    aspectRatio: '16:9',
    motionBlurPreview: false,
  };

  private slowMotion = false;
  private maxSpeedKmh = 0;
  private maxGLoad = 1;
  private minAglOverSea = 9999;
  private enteredClouds = false;
  private distanceFlownKm = 0;
  private readonly camerasVisited = new Set<CameraModeId>(['chase']);
  private lastPassedWaypoint = '01';
  private flightEndedEmitted = false;
  private activeLivery: LiveryId = 'titanium-silver';
  private activeCustomization: AircraftCustomizationConfig = createDefaultCustomizationConfig();
  private lastControlInput: FlightControlInput = {
    throttleDelta: 0,
    bankInput: 0,
    pitchInput: 0,
    yawInput: 0,
    afterburner: false,
    airbrake: false,
  };

  private cameraDistance = 16.8;
  private cameraHeight = 3.4;
  private cameraSmoothing = 8.5;
  private horizonStabilization = true;
  private healthPct = 100;
  private fuelPct = 100;
  private combatScore = 0;
  private combatCombo = 1;
  private comboTimerSec = 0;
  private dronesDestroyed = 0;
  private circuitLap = 1;
  private lockedTarget: LockedTargetHudInfo | null = null;

  onFlightEnded?: (summary: {
    modeId: GameModeId;
    routeName: string;
    durationSec: number;
    distanceKm: number;
    maxSpeedKmh: number;
    checkpointsCompleted: number;
    totalCheckpoints: number;
    stuntScore: number;
    penaltiesSec: number;
    result: 'completed' | 'failed';
    assisted: boolean;
    stars: number;
    crashReason?: string;
    lastCheckpoint?: string;
    recoveryTip?: string;
    maxGLoad: number;
    minAglOverSea: number;
    enteredClouds: boolean;
    nightFlight: boolean;
    adverseWeather: boolean;
    camerasUsedCount: number;
  }) => void;
  onWaypointDiscovered?: (wpId: string) => void;
  onContextLost?: () => void;

  settings: UserSettings;
  private saved: SavedProgress;

  private rng = createSeededRandom(1);
  private pausedForScreenshot = false;
  private reducedMotion = false;
  private frameCount = 0;
  private readonly isMobileDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
  private uiTimer = 0;
  private simTime = 0;
  private prevGateDist = Infinity;
  private latestNav: NavigationState;
  private trailerMode = false;
  private trailerFixedWidth = 0;
  private trailerFixedHeight = 0;
  private lastTrailerRouteKey = '';
  private lastTrailerBurstIndex = -1;

  private readonly onSnapshot: (snap: EngineUiSnapshot) => void;
  private readonly onCommandExternal?: (cmd: ActionCommand) => void;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    onSnapshot: (snap: EngineUiSnapshot) => void,
    onCommandExternal?: (cmd: ActionCommand) => void,
  ) {
    this.onSnapshot = onSnapshot;
    this.onCommandExternal = onCommandExternal;
    this.saved = this.loadProgress();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...this.saved.settings,
      audio: { ...DEFAULT_SETTINGS.audio, ...this.saved.settings?.audio },
    };
    this.audio.setLevels(this.settings.audio);

    this.renderer = createRenderer(canvas);
    this.renderer.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
      this.onContextLost?.();
    });
    this.cameraRig = new CameraRig(this.camera);
    this.post = new PostPipeline(this.renderer, this.scene, this.camera);

    // Fast procedural equirectangular sky/ground PBR environment map (< 15ms vs 1.5s RoomEnvironment)
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 128;
    envCanvas.height = 64;
    const ectx = envCanvas.getContext('2d');
    if (ectx) {
      const g = ectx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0.0, '#1e4a8c');
      g.addColorStop(0.45, '#8ec5eb');
      g.addColorStop(0.52, '#fde2b8');
      g.addColorStop(0.62, '#4a6056');
      g.addColorStop(1.0, '#152230');
      ectx.fillStyle = g;
      ectx.fillRect(0, 0, 128, 64);
    }
    const envTex = new THREE.CanvasTexture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(envTex).texture;
    this.scene.environmentIntensity = 0.88;
    envTex.dispose();
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x2b3e36, 1.3);
    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 50;
    this.sunLight.shadow.camera.far = 3600;
    this.sunLight.shadow.camera.left = -900;
    this.sunLight.shadow.camera.right = 900;
    this.sunLight.shadow.camera.top = 900;
    this.sunLight.shadow.camera.bottom = -900;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target, this.atmosphere.skyDome);
    this.shadowManager = new ShadowManager(this.scene, this.sunLight);

    this.world = new NilaCoastWorld();
    this.ocean = new OceanSimulation(this.world.heightTexture);
    this.clouds = new VolumetricClouds();
    this.landmarks = new Landmarks();
    this.proceduralCities = new ProceduralCities();
    this.transportNetwork = new TransportNetwork();
    this.destructibles = new DestructibleProps();
    this.particles = new ParticleEffects();

    for (const box of this.landmarks.colliderBoxes) {
      this.worldColliders.addBox(box.cx, box.baseY, box.cz, box.w, box.h, box.d);
    }
    for (const box of this.proceduralCities.colliderBoxes) {
      this.worldColliders.addBox(box.cx, box.baseY, box.cz, box.w, box.h, box.d);
    }

    this.worldOriginGroup.add(
      this.world.group,
      this.ocean.mesh,
      this.clouds.group,
      this.landmarks.group,
      this.proceduralCities.group,
      this.transportNetwork.group,
      this.destructibles.group,
      this.kaalgarh.group,
      this.explosions.group,
      this.particles.group,
      this.wingVapor.group,
      this.speedLines.group,
      this.landingSmoke.mesh,
      this.flares.group,
      this.worldTargets.group,
      this.shadowManager.contactDisc,
      this.jet.group,
    );
    this.scene.add(this.worldOriginGroup);

    this.input = new InputController((cmd) => this.handleCommand(cmd));
    this.input.deadZone = this.settings.deadZone;
    this.input.setTiltEnabled(this.settings.tiltSteering);

    // Unlock Web Audio strictly on first user gesture (keyboard or pointer)
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    this.weatherSystem.setCondition(this.weather, true);
    this.applyLighting();
    this.latestNav = this.navigation.compute(
      0,
      this.flight.position,
      this.flight.velocity,
      0,
      this.camera,
      this.routeId,
      0,
    );

    this.startMode('free-flight', false);
    this.handleResize();
    this.installTestHooks();

    this.loop = new Loop(
      (dt, elapsed) => this.update(dt, elapsed),
      () => this.render(),
    );
    this.loop.start();
    this.emitSnapshot();
  }

  private loadProgress(): SavedProgress {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedProgress;
    } catch {
      // ignore storage errors
    }
    return {
      bestTimeTrialSec: null,
      canyonCleanRuns: 0,
      stuntBestStars: 0,
      formationCompleted: 0,
    };
  }

  private saveProgress(): void {
    try {
      this.saved.settings = this.settings;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saved));
    } catch {
      // ignore storage errors
    }
  }

  private handleCommand(cmd: ActionCommand): void {
    this.audio.unlock();
    if (cmd === 'cycle-camera') {
      const idx = CAMERA_MODES.findIndex((c) => c.id === this.cameraRig.mode);
      const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id;
      this.setCameraMode(next);
    } else if (cmd === 'cinematic-camera') {
      this.setCameraMode(this.cameraRig.mode === 'cinematic-auto' ? 'chase' : 'cinematic-auto');
    } else if (cmd === 'toggle-hud') {
      this.hudHidden = !this.hudHidden;
      this.emitSnapshot();
    } else if (cmd === 'toggle-autopilot') {
      this.autopilot = !this.autopilot;
      this.emitSnapshot();
    } else if (cmd === 'reset-aircraft') {
      this.resetCurrentMode();
    } else if (cmd === 'toggle-basic-ultra') {
      this.basicPreview = !this.basicPreview;
      this.emitSnapshot();
    } else if (cmd === 'start-evolution') {
      this.startMode('graphics-evolution', true);
    } else if (cmd === 'toggle-pause') {
      if (this.photoMode.active) {
        this.setPhotoMode(false);
      } else if (this.started) {
        this.paused = !this.paused;
        this.post.resetMotionHistory();
        this.emitSnapshot();
      }
    } else if (cmd === 'toggle-fullscreen') {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } else if (cmd === 'toggle-gear') {
      this.toggleGear();
    } else if (cmd === 'toggle-flaps') {
      this.toggleFlaps();
    } else if (cmd === 'toggle-landing-lights') {
      this.toggleLandingLights();
    } else if (cmd === 'deploy-flares') {
      this.deployFlares();
    } else if (cmd === 'start-engine') {
      this.lifecycle.beginStartup();
    } else if (cmd === 'auto-landing') {
      this.lifecycle.toggleApproach();
      this.emitSnapshot();
    } else if (cmd === 'shutdown-engine') {
      if (this.flight.onGround && this.flight.speedMs < 5) {
        this.lifecycle.resetForHangar();
        this.emitSnapshot();
      }
    } else if (cmd === 'fire-weapon') {
      this.fireWeapon();
    }
    this.onCommandExternal?.(cmd);
  }

  fireWeapon(): boolean {
    if (!this.started || this.paused || this.flight.crashed || this.replay.active) return false;
    this.flight.getForward(_flareBack);
    const fired = this.worldTargets.fire(
      this.flight.position,
      _flareBack,
      this.flight.quaternion,
      this.flight.speedMs,
    );
    if (fired) {
      this.audio.playFlarePop();
      this.cameraRig.addTrauma(0.05);
      this.input.rumble(35, 0.14, 0.08);
    }
    return fired;
  }

  finishCurrentFlight(): void {
    if (this.flightEndedEmitted) return;
    this.modeComplete = true;
    this.emitFlightEnd('completed');
  }

  setEquippedFlarePack(packId: string): void {
    this.equippedFlareId = packId || 'flare-amber-std';
  }

  deployFlares(): boolean {
    if (!this.started || this.paused || this.flight.crashed || this.replay.active) return false;
    this.flight.getRight(_jetRightAxis);
    this.flight.getUp(_flareUp);
    this.flight.getForward(_flareBack).multiplyScalar(-1);
    const fired = this.flares.triggerSalvo(
      this.flight.position,
      this.flight.velocity,
      _jetRightAxis,
      _flareUp,
      _flareBack,
      this.equippedFlareId,
    );
    if (fired) {
      this.replay.recordEvent('flare', this.simTime, 'FLARES');
      this.audio.playFlarePop();
      this.cameraRig.addTrauma(0.08);
      this.input.rumble(80, 0.25, 0.12);
    }
    return fired;
  }

  toggleGear(): void {
    this.flight.gearDeployed = !this.flight.gearDeployed;
    this.emitSnapshot();
  }

  toggleFlaps(): void {
    this.flight.flapsDeployed = !this.flight.flapsDeployed;
    this.emitSnapshot();
  }

  toggleLandingLights(): void {
    this.flight.landingLights = !this.flight.landingLights;
    this.emitSnapshot();
  }

  startFlight(): void {
    this.audio.unlock();
    this.started = true;
    this.paused = false;
    this.post.resetMotionHistory();
    this.emitSnapshot();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.post.resetMotionHistory();
    this.emitSnapshot();
  }

  setCameraMode(cam: CameraModeId): void {
    this.camerasVisited.add(cam);
    this.cameraRig.setMode(cam);
    this.post.resetMotionHistory();
    this.emitSnapshot();
  }

  setSlowMotion(enabled: boolean): void {
    this.slowMotion = enabled;
    this.emitSnapshot();
  }

  getSlowMotion(): boolean {
    return this.slowMotion;
  }

  // Photo Mode API
  setPhotoMode(enabled: boolean): void {
    this.photoMode.active = enabled;
    if (enabled) {
      this.paused = true;
      this.cameraRig.controller.enterPhotoMode();
      this.photoMode.fov = Math.round(this.camera.fov);
      this.photoMode.rollDeg = 0;
    } else {
      this.cameraRig.controller.exitPhotoMode();
      this.paused = false;
      this.post.resetMotionHistory();
    }
    this.emitSnapshot();
  }

  updatePhotoMode(partial: Partial<PhotoModeState>): void {
    this.photoMode = { ...this.photoMode, ...partial };
    if (this.photoMode.active) {
      this.cameraRig.controller.photoOverride.fov = this.photoMode.fov;
      this.cameraRig.controller.photoOverride.roll = THREE.MathUtils.degToRad(this.photoMode.rollDeg);
    }
    this.emitSnapshot();
  }

  movePhotoCamera(forward: number, right: number, up: number, yawDelta = 0, pitchDelta = 0): void {
    if (!this.photoMode.active) return;
    const po = this.cameraRig.controller.photoOverride;
    po.yaw += yawDelta;
    po.pitch = THREE.MathUtils.clamp(po.pitch + pitchDelta, -1.4, 1.4);
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(po.pitch, po.yaw, 0, 'YXZ'));
    const rgt = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(po.pitch, po.yaw, 0, 'YXZ'));
    po.position.addScaledVector(fwd, forward).addScaledVector(rgt, right);
    po.position.y = Math.max(sampleTerrainHeight(po.position.x, po.position.z, true) + 3, po.position.y + up);
  }

  // Replay Mode API (isolated from live progress, XP, and mission saves)
  enterReplay(): boolean {
    const ok = this.replay.enter();
    if (ok) {
      this.preReplayState = {
        pos: this.flight.position.clone(),
        quat: this.flight.quaternion.clone(),
        speedMs: this.flight.speedMs,
        throttle: this.flight.throttle,
        gearDeployed: this.flight.gearDeployed,
        airbrakeActive: this.flight.airbrakeActive,
        afterburnerActive: this.flight.afterburnerActive,
        gLoad: this.flight.gLoad,
      };
      this.paused = false;
      this.post.resetMotionHistory();
      this.emitSnapshot();
    }
    return ok;
  }

  exitReplay(): void {
    this.replay.exit();
    if (this.preReplayState) {
      this.flight.position.copy(this.preReplayState.pos);
      this.flight.prevPosition.copy(this.preReplayState.pos);
      this.flight.quaternion.copy(this.preReplayState.quat);
      this.flight.speedMs = this.preReplayState.speedMs;
      this.flight.throttle = this.preReplayState.throttle;
      this.flight.gearDeployed = this.preReplayState.gearDeployed;
      this.flight.airbrakeActive = this.preReplayState.airbrakeActive;
      this.flight.afterburnerActive = this.preReplayState.afterburnerActive;
      this.flight.gLoad = this.preReplayState.gLoad;
      this.preReplayState = null;
    }
    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
    this.post.resetMotionHistory();
    this.emitSnapshot();
  }

  setReplayControls(partial: { playing?: boolean; cursorSec?: number; speed?: number; restart?: boolean }): void {
    if (partial.restart) this.replay.restart();
    if (partial.playing !== undefined) this.replay.playing = partial.playing;
    if (partial.cursorSec !== undefined) this.replay.cursorSec = partial.cursorSec;
    if (partial.speed !== undefined) this.replay.playbackSpeed = partial.speed;
    this.emitSnapshot();
  }

  setSelectedAircraft(aircraftId: string): void {
    if (this.jet.spec.id === aircraftId) return;
    this.worldOriginGroup.remove(this.jet.group);
    this.jet.dispose();
    this.jet = new ProceduralAircraft(aircraftId, false);
    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.worldOriginGroup.add(this.jet.group);
    this.jet.setLivery(this.activeLivery);
    this.jet.applyCustomization(this.activeCustomization);
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
    this.post.resetMotionHistory();
    this.emitSnapshot();
  }

  applyAircraftCustomization(config: AircraftCustomizationConfig): void {
    this.activeCustomization = config;
    this.jet.applyCustomization(config);
    this.emitSnapshot();
  }

  captureScreenshot(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  private ensureWingmen(): [ProceduralAircraft, ProceduralAircraft] {
    if (!this.leadWingman) {
      this.leadWingman = new ProceduralAircraft('vayu-mk1', true);
      this.leadWingman.setLivery(this.activeLivery);
      this.worldOriginGroup.add(this.leadWingman.group);
    }
    if (!this.wingWingman) {
      this.wingWingman = new ProceduralAircraft('vayu-mk1', true);
      this.wingWingman.setLivery(this.activeLivery);
      this.worldOriginGroup.add(this.wingWingman.group);
    }
    return [this.leadWingman, this.wingWingman];
  }

  applyFullSettings(full: FullSettings, liveryId: LiveryId): void {
    this.activeLivery = liveryId;
    this.jet.setLivery(liveryId);
    this.leadWingman?.setLivery(liveryId);
    this.wingWingman?.setLivery(liveryId);
    this.input.bindings = { ...full.controls.bindings };
    this.input.touchSensitivity = full.controls.touchSensitivity;
    this.input.touchDeadZone = full.controls.touchDeadZone;
    this.input.gamepadSensitivity = full.controls.gamepadSensitivity;
    this.input.mouseSensitivity = full.controls.mouseSensitivity;
    this.input.mouseSteeringEnabled = full.controls.mouseSteering;
    this.input.pitchSensitivity = full.controls.pitchSensitivity;
    this.input.rollSensitivity = full.controls.rollSensitivity;
    this.input.yawSensitivity = full.controls.yawSensitivity;
    this.input.controlCurve = full.controls.controlCurve;
    this.input.gyroMode = full.controls.gyroMode;
    this.input.gyroPitchSens = full.controls.gyroPitchSens;
    this.input.gyroRollSens = full.controls.gyroRollSens;
    this.input.gyroDeadZoneDeg = full.controls.gyroDeadZoneDeg;
    this.input.gyroMaxTiltDeg = full.controls.gyroMaxTiltDeg;
    this.input.gyroSmoothing = full.controls.gyroSmoothing;
    this.input.gyroInvertPitch = full.controls.invertPitch;
    this.input.gyroInvertRoll = full.controls.invertRoll;
    this.input.hapticEnabled = full.controls.hapticFeedback;
    this.cameraDistance = full.camera.distance;
    this.cameraHeight = full.camera.height;
    this.cameraSmoothing = full.camera.smoothing;
    this.horizonStabilization = full.camera.horizonStabilization;
    this.cameraRig.baseFov = full.camera.fov;
    this.cameraRig.controller.fovController.reset(full.camera.fov);
    const texTier =
      full.graphics.textureResolutions?.terrain === 'ultra'
        ? '4k'
        : full.graphics.textureResolutions?.terrain === 'high'
          ? '2k'
          : '1k';
    setPbrTextureTier(texTier);
    this.camera.fov = full.camera.fov;
    this.camera.updateProjectionMatrix();
    this.reducedMotion = full.accessibility.reducedMotion;
    this.timeOfDay = full.weather.timeOfDay;
    this.weather = full.weather.condition;
    this.weatherSystem.setCondition(this.weather, !full.weather.transitions);
    this.applyLighting();

    this.updateSettings({
      preset: full.graphics.preset,
      invertPitch: full.controls.invertPitch,
      sensitivity: full.controls.mouseSensitivity,
      deadZone: full.controls.gamepadDeadZone,
      flightAssist: full.gameplay.flightAssist,
      autoLeveling: full.gameplay.autoLeveling,
      stallAssist: full.gameplay.stallAssist,
      collisionDetection: full.gameplay.collisionDetection,
      unlimitedBoostFreeFlight: full.gameplay.unlimitedBoostFreeFlight,
      handling: full.gameplay.handling,
      cameraShake: full.camera.shake && !full.accessibility.disableShake,
      shakeIntensity: full.camera.shakeIntensity,
      motionBlur: full.graphics.motionBlur,
      motionBlurIntensity: full.graphics.motionBlurIntensity,
      motionBlurQuality: full.graphics.motionBlurQuality,
      peripheralBlur: full.graphics.peripheralBlur,
      cameraMotionBlur: full.graphics.cameraMotionBlur,
      fixedBoostFov: !full.camera.dynamicZoom,
      fovDamping: full.camera.fovDamping,
      tiltSteering: full.controls.gyroscope,
      showRouteMarkers: full.gameplay.checkpointGuidance,
      portraitFraming: full.camera.portraitFraming,
      drawDistance: full.graphics.drawDistance,
      vegetationDensity: full.graphics.vegetationDensity,
      resolutionScale: full.graphics.resolutionScale,
      dynamicResolution: full.graphics.dynamicResolution,
      antiAliasing: full.graphics.antiAliasing,
      bloom: full.graphics.bloom,
      sunShafts: full.graphics.sunShafts,
      lensFlare: full.graphics.lensFlare,
      chromaticAberration: full.graphics.chromaticAberration,
      colorGrading: full.graphics.colorGrading,
      heatDistortion: full.graphics.heatDistortion,
      vaporEffects: full.graphics.vaporEffects,
      exhaustQuality: full.graphics.exhaustQuality,
      atmosphericScattering: full.graphics.atmosphericScattering,
      particleEffects: full.graphics.particleEffects,
      waterQuality: full.graphics.waterQuality,
      cloudQuality: full.graphics.cloudQuality,
      terrainDetail: full.graphics.terrainDetail,
      terrainQuality:
        full.graphics.preset === 'low' || full.graphics.preset === 'battery-saver'
          ? 'low'
          : full.graphics.preset === 'medium' || full.graphics.preset === 'smooth'
            ? 'medium'
            : full.graphics.preset === 'ultra' || full.graphics.preset === 'ultra-hd' || full.graphics.preset === 'extreme'
              ? 'ultra'
              : 'high',
      terrainDetailDistance: full.graphics.terrainDetailDistance ?? 2400,
      groundTextureResolution:
        full.graphics.textureResolutions?.terrain === 'ultra'
          ? 4096
          : full.graphics.textureResolutions?.terrain === 'high'
            ? 2048
            : full.graphics.textureResolutions?.terrain === 'medium'
              ? 1024
              : 512,
      anisotropicLevel: full.graphics.anisotropicLevel,
      cloudShadows: full.graphics.cloudShadows,
      shadowQuality: full.graphics.shadowQuality,
      reflectionQuality: full.graphics.reflectionQuality,
      visualFilter: full.graphics.visualFilter,
      colorCorrection: full.graphics.colorCorrection,
      audio: {
        muted: full.audio.muted,
        engine: full.audio.engine * full.audio.master,
        wind: full.audio.wind * full.audio.master,
        alerts: full.audio.warnings * full.audio.master,
        environment: full.audio.environment * full.audio.master,
        checkpoints: full.audio.checkpoints * full.audio.master,
      },
    });
  }

  setTimeOfDay(tod: TimeOfDayId): void {
    this.timeOfDay = tod;
    this.applyLighting();
    this.emitSnapshot();
  }

  setWeather(w: WeatherId): void {
    this.weather = w;
    this.weatherSystem.setCondition(w, false);
    this.applyLighting();
    this.emitSnapshot();
  }

  setRoute(routeId: RouteId): void {
    this.routeId = routeId;
    const route = ROUTES.find((r) => r.id === routeId) ?? ROUTES[0];
    this.landmarks.setRouteGates(route.waypointIds, route.color);
    this.activeGateIndex = 0;
    this.emitSnapshot();
  }

  selectFreeWaypoint(wpId: string): void {
    const wp = WAYPOINT_BY_ID[wpId];
    if (!wp) return;
    const pos = getWaypointWorldPos(wpId);
    this.flight.spawnAt(pos.x - 1600, pos.y + 40, pos.z, 90, 155);
    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.resetWingTrails();
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
    this.post.resetMotionHistory();
    this.modeStatusText = `Approaching ${wp.id} ${wp.name}`;
    this.emitSnapshot();
  }

  updateSettings(partial: Partial<UserSettings>): void {
    this.settings = {
      ...this.settings,
      ...partial,
      audio: { ...this.settings.audio, ...partial.audio },
    };
    this.audio.setLevels(this.settings.audio);
    this.input.deadZone = this.settings.deadZone;
    this.input.setTiltEnabled(this.settings.tiltSteering);
    this.world.setTerrainSettings({
      terrainQuality: this.settings.terrainQuality,
      detailDistanceM: this.settings.terrainDetailDistance,
      anisotropy: this.settings.anisotropicLevel,
    });
    this.applyShadowQuality();
    this.handleResize();
    this.saveProgress();
    this.emitSnapshot();
  }

  toggleBasicUltra(): void {
    this.basicPreview = !this.basicPreview;
    this.emitSnapshot();
  }

  toggleHud(): void {
    this.hudHidden = !this.hudHidden;
    this.emitSnapshot();
  }

  toggleAutopilot(): void {
    this.autopilot = !this.autopilot;
    this.emitSnapshot();
  }

  private resetWingTrails(): void {
    this.jet.group.updateWorldMatrix(true, false);
    this.jet.leftWingTipSocket.getWorldPosition(_leftTipWorld);
    this.jet.rightWingTipSocket.getWorldPosition(_rightTipWorld);
    this.flight.getRight(_jetRightAxis);
    this.wingVapor.reset(_leftTipWorld, _rightTipWorld, _jetRightAxis);
  }

  setCustomRoute(waypointIds: string[], color = '#55E6FF'): void {
    this.customRouteWaypoints = waypointIds.length > 0 ? [...waypointIds] : null;
    this.customRouteColor = color;
    if (this.customRouteWaypoints) {
      this.landmarks.setRouteGates(this.customRouteWaypoints, this.customRouteColor);
      this.activeGateIndex = 0;
      this.emitSnapshot();
    }
  }

  startMode(modeId: GameModeId, enterFlight = true, runwayStart = false): void {
    this.modeId = modeId;
    const def = GAME_MODES.find((m) => m.id === modeId) ?? GAME_MODES[0];
    this.routeId = def.routeId;
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    const activeWps = this.customRouteWaypoints ?? route.waypointIds;
    const activeColor = this.customRouteWaypoints ? this.customRouteColor : route.color;
    this.landmarks.setRouteGates(activeWps, activeColor);
    this.destructibles.reset();
    this.worldTargets.reset();

    this.activeGateIndex = 0;
    this.modeTimerSec = 0;
    this.missedGates = 0;
    this.penaltySec = 0;
    this.cleanRun = true;
    this.modeComplete = false;
    this.combatScore = 0;
    this.combatCombo = 1;
    this.comboTimerSec = 0;
    this.dronesDestroyed = 0;
    this.circuitLap = 1;
    this.lockedTarget = null;
    this.healthPct = 100;
    this.fuelPct = 100;
    this.prevGateDist = Infinity;
    this.gateResetGuardSec = 0.35;
    this.gateRecoveryCue = null;
    this.gateRecoveryTimer = 0;
    this.basicPreview = false;
    this.flightEndedEmitted = false;
    this.maxSpeedKmh = 0;
    this.maxGLoad = 1;
    this.minAglOverSea = 9999;
    this.enteredClouds = false;
    this.distanceFlownKm = 0;
    this.lastPassedWaypoint = '01';
    this.jet.setLivery(this.activeLivery);
    this.jet.applyCustomization(this.activeCustomization);
    this.simulation.reset();
    this.navigation.reset();
    this.replay.clear();
    if (this.photoMode.active) this.setPhotoMode(false);

    if (this.leadWingman) this.leadWingman.group.visible = false;
    if (this.wingWingman) this.wingWingman.group.visible = false;

    if (modeId === 'free-flight') {
      if (runwayStart) {
        this.flight.spawnOnRunway();
        this.lifecycle.resetForRunway();
        this.modeStatusText = 'Runway Ready — Throttle Up (W) to Rotate & Climb';
      } else {
        const vayu = getWaypointWorldPos('01');
        this.flight.spawnAt(vayu.x - 1400, vayu.y + 40, vayu.z, 90, 148);
        this.lifecycle.resetForAirborne();
      }
      this.activeGateIndex = 1; // Aim straight for 02 Setu Bridge
      this.autopilot = false;
      this.setCameraMode('chase');
    } else {
      this.lifecycle.resetForAirborne();
    }
    if (modeId === 'canyon-run') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x, vayu.y + 50, vayu.z + 900, 5, 165);
      this.activeGateIndex = 1;
      this.autopilot = false;
      this.setCameraMode('chase');
    } else if (modeId === 'time-trial') {
      const maya = getWaypointWorldPos('03');
      this.flight.spawnAt(maya.x - 600, maya.y + 70, maya.z + 900, 28, 180);
      this.activeGateIndex = 1;
      this.autopilot = false;
      this.setCameraMode('chase');
    } else if (modeId === 'stunt-mode') {
      const varna = getWaypointWorldPos('04');
      this.flight.spawnAt(varna.x - 2100, 320, varna.z, 90, 165);
      this.activeGateIndex = 3;
      this.autopilot = false;
      this.setCameraMode('chase');
    } else if (modeId === 'formation-flight') {
      const tara = WAYPOINT_BY_ID['05'];
      this.formationProgress = 0;
      this.formationHoldSec = 0;
      this.formationInSlot = false;
      this.formationPhase = 'join-hold';
      const [lead, wing] = this.ensureWingmen();
      lead.group.visible = true;
      wing.group.visible = true;
      this.flight.spawnAt(tara.x - 500, 420, tara.z + 450, 238, 152);
      this.activeGateIndex = 4;
      this.autopilot = false;
      this.setCameraMode('chase');
    } else if (modeId === 'graphics-evolution') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x - 1600, vayu.y + 90, vayu.z + 300, 74, 180);
      this.activeGateIndex = 1;
      this.autopilot = true;
      this.evolutionElapsedSec = 0;
      this.evolutionActiveStep = 0;
      this.evolutionComplete = false;
      this.setCameraMode('chase');
    } else if (modeId === 'cinematic-mode') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x, vayu.y + 80, vayu.z + 800, 10, 172);
      this.activeGateIndex = 1;
      this.autopilot = true;
      this.setCameraMode('cinematic-auto');
    }

    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.resetWingTrails();
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
    this.post.resetMotionHistory();

    this.latestNav = this.computeNavigation(0);
    if (modeId === 'free-flight') {
      this.modeStatusText = `01 > ${this.latestNav.activeWaypointId} ${this.latestNav.activeWaypointName} (${String(this.latestNav.bearingDeg).padStart(3, '0')}° · ${this.latestNav.horizontalDistanceKm.toFixed(1)} km · Leg ${this.latestNav.legDistanceKm.toFixed(1)} km)`;
    } else if (modeId === 'canyon-run') {
      this.modeStatusText = 'Climb north toward Aranya Wood (07)';
    } else if (modeId === 'time-trial') {
      this.modeStatusText = 'Island Relay clock live! Head north to Surya Cliffs (12)';
    } else if (modeId === 'stunt-mode') {
      this.modeStatusText = 'Enter Varna Bay box for 01 ROLL > 02 LOOP > 03 LEVEL PASS';
    } else if (modeId === 'formation-flight') {
      this.modeStatusText = 'Enter cyan circle behind Lead jet and hold for 30s';
    } else if (modeId === 'graphics-evolution') {
      this.modeStatusText = '55s Visual Tour — Starting Low-Detail Baseline';
    } else if (modeId === 'cinematic-mode') {
      this.modeStatusText = 'Cinematic Director — Press C for camera, H to hide HUD';
    }

    if (enterFlight) {
      this.started = true;
      this.paused = false;
    }
    this.emitSnapshot();
  }

  resetCurrentMode(): void {
    this.startMode(this.modeId, true);
  }

  private applyShadowQuality(): void {
    this.shadowManager.configure(this.settings.shadowQuality, this.isMobileDevice);
    this.world.terrainMesh.receiveShadow = this.settings.shadowQuality !== 'off';
    this.world.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.castShadow = false;
      }
    });
  }

  private applyLighting(): void {
    const pal = LIGHTING_PALETTES[this.timeOfDay] ?? LIGHTING_PALETTES['golden-hour'];
    const elev = THREE.MathUtils.degToRad(pal.sunElevDeg);
    const azim = THREE.MathUtils.degToRad(pal.sunAzimuthDeg);
    this.sunDir
      .set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim))
      .normalize();

    this.sunColor.setHex(pal.sunColor);
    this.horizonColor.setHex(pal.skyHorizon);
    this.zenithColor.setHex(pal.skyTop);

    const wDarken = this.weatherSystem.current.stormDarken;
    if (wDarken > 0.01) {
      this.horizonColor.lerp(new THREE.Color(0x3b495e), wDarken * 0.72);
      this.zenithColor.lerp(new THREE.Color(0x162032), wDarken * 0.72);
      this.sunColor.lerp(new THREE.Color(0x94a3b8), wDarken * 0.55);
    }

    const flash = this.weatherSystem.lightningFlash;
    this.sunLight.color.copy(this.sunColor).lerp(new THREE.Color(0xdbeafe), flash * 0.75);
    this.sunLight.intensity =
      pal.sunIntensity * (1 - wDarken * 0.55) + flash * 3.8;
    this.hemiLight.color.setHex(pal.ambientSky);
    this.hemiLight.groundColor.setHex(pal.ambientGround);
    this.hemiLight.intensity = pal.hemiIntensity * (1 - wDarken * 0.3) + flash * 1.4;

    this.renderer.toneMappingExposure = this.photoMode.active
      ? this.photoMode.exposure
      : pal.exposure;

    const cloudVeil = this.clouds?.cloudImmersion ?? 0;
    const baseVis = Math.min(this.settings.drawDistance, this.weatherSystem.current.visibilityM);
    const fogFar = THREE.MathUtils.lerp(baseVis, 4200, cloudVeil * 0.75);
    const fogNear = THREE.MathUtils.lerp(3600, 350, cloudVeil * 0.8);
    this.scene.fog = new THREE.Fog(this.horizonColor.getHex(), fogNear, Math.max(fogNear + 1200, fogFar));

    this.atmosphere.update(
      this.camera.position,
      this.flight.position.y,
      this.settings.atmosphericScattering && !this.basicPreview,
      this.zenithColor,
      this.horizonColor,
      this.sunColor,
      this.sunDir,
      pal.mieStrength,
      pal.starVisibility,
    );
  }

  private getEffectiveGraphicsFlags() {
    if (this.basicPreview) {
      return {
        pbr: false,
        ridgedTerrain: false,
        foliage: false,
        lowFoliage: true,
        particles: false,
        city: false,
        ssr: false,
        oceanSpectrum: false,
        vapor: false,
        volumetricClouds: false,
        godRays: false,
        anamorphic: false,
        motionBlur: false,
        usePost: false,
        blurQuality: 'low' as MotionBlurQuality,
      };
    }

    if (this.modeId === 'graphics-evolution' && !this.evolutionComplete) {
      const s = this.evolutionActiveStep;
      return {
        pbr: s >= 1,
        ridgedTerrain: s >= 2,
        foliage: s >= 3,
        lowFoliage: false,
        particles: s >= 4,
        city: s >= 5,
        ssr: s >= 6,
        oceanSpectrum: s >= 7,
        vapor: s >= 8,
        volumetricClouds: s >= 9,
        godRays: s >= 10,
        anamorphic: s >= 11,
        motionBlur: s >= 8,
        usePost: s >= 6,
        blurQuality: (s >= 11 ? 'ultra' : 'high') as MotionBlurQuality,
      };
    }

    const p = this.settings.preset;
    const tier = this.perf.qualityTier; // 0..3 adaptive fallback
    if (p === 'low') {
      return {
        pbr: true,
        ridgedTerrain: false,
        foliage: true,
        lowFoliage: true,
        particles: this.settings.particleEffects && tier >= 2,
        city: true,
        ssr: false,
        oceanSpectrum: false,
        vapor: false,
        volumetricClouds: false,
        godRays: false,
        anamorphic: false,
        motionBlur: this.settings.motionBlur,
        usePost: this.settings.motionBlur,
        blurQuality: 'low' as MotionBlurQuality,
      };
    }
    if (p === 'medium') {
      return {
        pbr: true,
        ridgedTerrain: this.settings.terrainDetail === 'ridged',
        foliage: true,
        lowFoliage: false,
        particles: this.settings.particleEffects,
        city: true,
        ssr: false,
        oceanSpectrum: this.settings.waterQuality === 'spectrum',
        vapor: this.settings.vaporEffects,
        volumetricClouds: false,
        godRays: false,
        anamorphic: false,
        motionBlur: this.settings.motionBlur,
        usePost: true,
        blurQuality: this.settings.motionBlurQuality === 'low' ? 'low' : ('medium' as MotionBlurQuality),
      };
    }

    const isAuto = p === 'automatic';
    return {
      pbr: true,
      ridgedTerrain: this.settings.terrainDetail === 'ridged',
      foliage: true,
      lowFoliage: isAuto && tier === 0,
      particles: this.settings.particleEffects && (!isAuto || tier >= 1),
      city: true,
      ssr: this.settings.reflectionQuality !== 'off' && (!isAuto || tier >= 2),
      oceanSpectrum: this.settings.waterQuality === 'spectrum',
      vapor: this.settings.vaporEffects,
      volumetricClouds: this.settings.cloudQuality === 'volumetric' && (!isAuto || tier >= 1),
      godRays: this.settings.sunShafts && (!isAuto || tier >= 2),
      anamorphic: this.settings.lensFlare && (p === 'ultra' || p === 'cinematic' || !isAuto || tier >= 3),
      motionBlur: this.settings.motionBlur,
      usePost: true,
      blurQuality: (
        p === 'cinematic'
          ? 'cinematic'
          : p === 'ultra'
            ? 'ultra'
            : isAuto && tier <= 1
              ? 'medium'
              : this.settings.motionBlurQuality
      ) as MotionBlurQuality,
    };
  }

  private computeNavigation(dt: number): NavigationState {
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    let overrideWpId: string | undefined;
    let overrideWorldPos: THREE.Vector3 | undefined;
    let overrideLabel: string | undefined;

    if (this.modeId === 'stunt-mode' && this.flight.stunt.phase !== 'level-pass') {
      overrideWpId = '04';
    } else if (this.modeId === 'formation-flight' && this.formationPhase === 'join-hold') {
      overrideWpId = '05';
      overrideWorldPos = this.formationSlotPos;
      overrideLabel = 'SLOT';
    }

    return this.navigation.compute(
      dt,
      this.flight.position,
      this.flight.velocity,
      this.flight.getHeadingDeg(),
      this.camera,
      this.routeId,
      Math.min(this.activeGateIndex, route.waypointIds.length - 1),
      overrideWpId,
      overrideWorldPos,
      overrideLabel,
    );
  }

  private update(rawDelta: number, _elapsed: number): void {
    const delta = Math.max(0, Math.min(rawDelta, 0.05));
    this.frameCount += 1;
    if (this.pausedForScreenshot) {
      this.publishDiagnostics();
      return;
    }

    const perfChanged = this.perf.sample(
      delta,
      60,
      this.settings.preset === 'automatic' || this.settings.dynamicResolution,
    );
    if (perfChanged) {
      this.handleResize();
    }

    const rawActiveDt = !this.started || this.paused ? 0 : delta;
    const activeDt = this.slowMotion ? rawActiveDt * 0.4 : rawActiveDt;
    const animDelta = this.reducedMotion ? 0 : activeDt;
    this.simTime += animDelta;

    this.weatherSystem.update(animDelta, true, this.reducedMotion);
    if (this.weatherSystem.thunderJustTriggered) {
      this.audio.playThunder();
    }

    const gfx = this.getEffectiveGraphicsFlags();

    // Graphics Evolution 55-second tour (1 upgrade every 5 seconds)
    if (this.started && !this.paused && !this.replay.active && this.modeId === 'graphics-evolution' && !this.evolutionComplete) {
      this.evolutionElapsedSec += activeDt;
      const step = Math.min(11, Math.floor(this.evolutionElapsedSec / 5) + 1);
      if (this.evolutionElapsedSec < 1.2) {
        this.evolutionActiveStep = 0;
      } else {
        this.evolutionActiveStep = step;
        const uDef = GRAPHICS_UPGRADES[step - 1];
        if (uDef) {
          this.modeStatusText = `${String(uDef.id).padStart(2, '0')} ${uDef.name} — ${uDef.description}`;
        }
      }
      if (this.evolutionElapsedSec >= 55) {
        this.evolutionComplete = true;
        this.evolutionActiveStep = 11;
        this.audio.playStarChime(3);
        this.modeStatusText = 'Tour complete! All 11 upgrades active — Press Finish or G to Compare';
      }
    }

    // Replay playback branch
    let activeRollInput = 0;
    let activePitchInput = 0;
    let activeYawInput = 0;

    if (this.replay.active) {
      const sample = this.replay.step(delta, _replayPos, _replayQuat);
      if (sample) {
        this.flight.position.copy(_replayPos);
        this.flight.quaternion.copy(_replayQuat);
        this.flight.speedMs = sample.speedMs;
        this.flight.throttle = sample.throttle;
        this.flight.afterburnerActive = sample.afterburner;
        this.flight.afterburnerSystem.ignitionLevel = sample.afterburnerLevel;
        this.flight.gearDeployed = sample.gearDeployed;
        this.flight.airbrakeActive = sample.airbrakeActive;
        this.flight.gLoad = sample.gLoad;
        activeRollInput = sample.rollInput;
        activePitchInput = sample.pitchInput;
        activeYawInput = sample.yawInput;
      }
    } else {
      let controlInput = this.input.readFlightInput(activeDt);
      if (
        this.cameraRig.mode === 'free-orbit' &&
        (this.input.rightStickOrbit.x !== 0 || this.input.rightStickOrbit.y !== 0)
      ) {
        this.cameraRig.addOrbitDrag(this.input.rightStickOrbit.x * 16, this.input.rightStickOrbit.y * 16);
      }

      if (activeDt > 0) {
        this.modeTimerSec += activeDt;
        if (this.autopilot) {
          const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
          const targetWpId = route.waypointIds[this.activeGateIndex] ?? route.waypointIds[0];
          const wpPos = getWaypointWorldPos(targetWpId);
          _autopilotTarget.set(wpPos.x, wpPos.y, wpPos.z);
          controlInput = this.flight.computeAutopilotInput(_autopilotTarget, 195);
        } else if (this.lifecycle.autoLandingAssist && !this.flight.onGround) {
          const rwy = WAYPOINT_BY_ID['01'];
          const rwyY = Math.max(35, sampleTerrainHeight(rwy.x, rwy.z, true));
          const dist = Math.hypot(rwy.x - this.flight.position.x, rwy.z - this.flight.position.z);
          const glideY = rwyY + Math.min(600, dist * 0.065) + 4;
          _autopilotTarget.set(rwy.x, glideY, rwy.z);
          controlInput = this.flight.computeAutopilotInput(_autopilotTarget, dist < 900 ? 78 : 118);
          this.flight.gearDeployed = true;
          this.flight.flapsDeployed = true;
        }
        if (this.lifecycle.state === 'PARKED' || this.lifecycle.state === 'STARTING') {
          controlInput = {
            throttleDelta: 0,
            throttleTarget: 0,
            bankInput: 0,
            pitchInput: 0,
            yawInput: 0,
            afterburner: false,
            airbrake: false,
            wheelBrake: true,
          };
        }
        this.lastControlInput = controlInput;

        const prevCrashed = this.flight.crashed;
        const turbulence = this.weatherSystem.current.turbulence + this.clouds.cloudImmersion * 0.45;
        const unlimitedBoost =
          this.modeId === 'free-flight' && this.settings.unlimitedBoostFreeFlight;

        // Fixed 1/60s simulation timestep with swept checkpoint & terrain checks
        this.simulation.advance(
          activeDt,
          this.flight,
          controlInput,
          {
            invertPitch: this.settings.invertPitch,
            sensitivity: this.settings.sensitivity,
            flightAssist: this.settings.flightAssist,
            autoLeveling: this.settings.autoLeveling,
            stallAssist: this.settings.stallAssist,
            collisionDetection: this.settings.collisionDetection,
            unlimitedBoost,
            handling: this.settings.handling,
          },
          turbulence,
          (fixedDt) => {
            this.distanceFlownKm += (this.flight.speedMs * fixedDt) / 1000;
            const spdKmh = this.flight.speedMs * 3.6;
            if (spdKmh > this.maxSpeedKmh) this.maxSpeedKmh = spdKmh;
            if (this.flight.gLoad > this.maxGLoad) this.maxGLoad = this.flight.gLoad;
            this.updateModeObjectives(fixedDt);
          },
        );

        if (this.flight.sonicBoomJustTriggered) {
          this.audio.playSonicBoom();
          this.cameraRig.addTrauma(0.28);
          this.cameraRig.controller.fovController.triggerBoostImpulse(2.4);
          this.input.rumble(140, 0.5, 0.3);
        }

        if (!prevCrashed && this.flight.crashed) {
          this.cleanRun = false;
          this.cameraRig.addTrauma(0.95);
          this.input.rumble(280, 0.9, 0.6);
          this.modeStatusText = 'IMPACT — Press R to reset aircraft';
          const impactTerrainY = sampleTerrainHeight(
            this.flight.position.x,
            this.flight.position.z,
            gfx.ridgedTerrain,
          );
          this.emitFlightEnd('failed', impactTerrainY <= 0 ? 'Ocean water impact' : 'Terrain impact');
        }

        this.replay.record(
          activeDt,
          this.simTime,
          this.flight.position,
          this.flight.quaternion,
          this.flight.speedMs,
          this.flight.throttle,
          this.flight.afterburnerActive,
          this.flight.afterburnerSystem.ignitionLevel,
          controlInput.bankInput,
          controlInput.pitchInput,
          controlInput.yawInput,
          this.flight.gLoad,
          this.flight.gearDeployed,
          this.flight.airbrakeActive,
        );
      }

      activeRollInput = this.lastControlInput.bankInput;
      activePitchInput = this.lastControlInput.pitchInput;
      activeYawInput = this.lastControlInput.yawInput;
    }

    // Sync hero jet transform, lifecycle & LOD & animated surfaces
    const preTel = this.flight.getTelemetry();
    const lcOut = this.lifecycle.update(activeDt, this.flight.position, preTel);
    this.input.isAircraftParked = this.lifecycle.state === 'PARKED';
    this.jet.setCanopyOpen(lcOut.canopyOpen);
    this.jet.setCinematicSystems(lcOut.cockpitPower, preTel.terrainWarning, lcOut.navLights);

    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.jet.setPbrLevel(gfx.pbr);
    this.jet.setLodDistance(this.camera.position.distanceTo(this.flight.position));
    this.jet.updateVisuals(
      this.simTime,
      this.flight.throttle * lcOut.turbineFactor,
      this.flight.afterburnerActive,
      activeRollInput + lcOut.controlSweep,
      activePitchInput + lcOut.controlSweep * 0.6,
      activeYawInput,
      this.flight.gLoad,
      gfx.vapor,
      {
        afterburnerLevel: this.flight.afterburnerSystem.ignitionLevel,
        transonicIntensity: this.flight.afterburnerSystem.transonicIntensity,
        airbrakeActive: this.flight.airbrakeActive,
        flapsActive: this.flight.flapsDeployed,
        heatDistortion: this.settings.heatDistortion,
        exhaustQuality: this.settings.exhaustQuality,
        rainAmount: this.weatherSystem.current.rainAmount,
        speedMs: this.flight.speedMs,
      },
    );

    // Landing Gear animation, per-wheel suspension & brief touchdown tire smoke (R08 / R09)
    this.jet.group.updateWorldMatrix(true, false);
    this.jet.landingGear.update(
      animDelta,
      this.flight.gearDeployed,
      this.flight.speedMs,
      activeYawInput,
      this.flight.landingLights,
      this.flight.wheelCompression,
      true,
    );
    if (this.flight.touchdownMainJustFired && gfx.particles) {
      this.replay.recordEvent('touchdown', this.simTime, 'TOUCHDOWN');
      this.flight.getForward(_autopilotTarget).multiplyScalar(-1);
      this.landingSmoke.emitTouchdownBurst(
        this.jet.landingGear.leftWheelWorld,
        _autopilotTarget,
        this.flight.speedMs,
        4,
      );
      this.landingSmoke.emitTouchdownBurst(
        this.jet.landingGear.rightWheelWorld,
        _autopilotTarget,
        this.flight.speedMs,
        4,
      );
      this.cameraRig.addTrauma(0.22);
      this.input.rumble(130, 0.45, 0.25);
    }
    if (this.flight.touchdownNoseJustFired && gfx.particles) {
      this.flight.getForward(_autopilotTarget).multiplyScalar(-1);
      this.landingSmoke.emitTouchdownBurst(
        this.jet.landingGear.noseWheelWorld,
        _autopilotTarget,
        this.flight.speedMs,
        3,
      );
    }
    this.landingSmoke.update(animDelta);
    this.flares.update(animDelta, gfx.particles);

    // World-space wingtip condensation ribbons
    this.jet.group.updateWorldMatrix(true, false);
    this.jet.leftWingTipSocket.getWorldPosition(_leftTipWorld);
    this.jet.rightWingTipSocket.getWorldPosition(_rightTipWorld);
    this.flight.getRight(_jetRightAxis);
    const humidity = 0.35 + this.weatherSystem.current.rainAmount * 0.6 + this.clouds.cloudImmersion * 0.5;
    this.wingVapor.update(
      animDelta,
      _leftTipWorld,
      _rightTipWorld,
      _jetRightAxis,
      this.flight.speedMs,
      this.flight.gLoad,
      this.flight.aoaDeg,
      humidity,
      gfx.vapor && !this.replay.active,
    );

    // Lighting & shadows follow aircraft
    this.applyLighting();

    const terrainY = sampleTerrainHeight(
      this.flight.position.x,
      this.flight.position.z,
      gfx.ridgedTerrain,
    );
    const aglM = Math.max(0, this.flight.position.y - Math.max(0, terrainY));

    this.world.setRidgedTerrain(gfx.ridgedTerrain);
    const wetness = Math.max(this.weatherSystem.current.wetness, gfx.ssr ? 0.35 : 0.0);
    const vegDensity = this.isMobileDevice
      ? Math.min(this.settings.vegetationDensity, 0.35)
      : this.settings.vegetationDensity;
    this.world.update(
      this.simTime,
      gfx.foliage,
      gfx.lowFoliage,
      wetness,
      vegDensity,
    );
    if (terrainY <= 0 && aglM < this.minAglOverSea) this.minAglOverSea = aglM;
    if (gfx.volumetricClouds && this.clouds.cloudImmersion > 0.25) this.enteredClouds = true;

    const pal = LIGHTING_PALETTES[this.timeOfDay] ?? LIGHTING_PALETTES['golden-hour'];
    const rayCloudSlab =
      gfx.volumetricClouds &&
      !this.isMobileDevice &&
      (this.settings.preset === 'ultra' ||
        this.settings.preset === 'ultra-hd' ||
        this.settings.preset === 'extreme' ||
        this.settings.preset === 'cinematic');
    this.clouds.update(
      animDelta,
      this.simTime,
      this.flight.position,
      this.sunDir,
      this.sunColor,
      this.hemiLight.color,
      gfx.volumetricClouds,
      this.weatherSystem.current.cloudDensity,
      0.7 + this.weatherSystem.current.windIntensity * 1.4,
      rayCloudSlab,
    );

    const cloudShadowStrength =
      gfx.volumetricClouds && this.settings.cloudShadows
        ? THREE.MathUtils.clamp(this.weatherSystem.current.cloudDensity * 0.85, 0.0, 0.9)
        : 0.0;
    this.world.setCloudShadowParams(this.clouds.windOffsetX, this.clouds.windOffsetZ, cloudShadowStrength);

    this.transportNetwork.update(animDelta, gfx.city, pal.isNight);
    this.ocean.setShipWakes(this.transportNetwork.activeShips);
    this.ocean.update(
      this.simTime,
      this.sunDir,
      this.sunColor,
      this.horizonColor,
      this.zenithColor,
      gfx.oceanSpectrum,
      gfx.ssr,
      this.weatherSystem.current.windIntensity,
      this.weatherSystem.current.rainAmount,
      this.clouds.windOffsetX,
      this.clouds.windOffsetZ,
      cloudShadowStrength,
    );

    const streamDistM =
      this.perf.qualityTier <= 0
        ? 24_000
        : this.perf.qualityTier === 1
          ? 30_000
          : this.perf.qualityTier === 2
            ? 38_000
            : 46_000;
    this.world.updateStreaming(
      this.flight.position.x,
      this.flight.position.z,
      streamDistM,
      this.flight.velocity.x,
      this.flight.velocity.z,
    );
    this.proceduralCities.update(gfx.city, pal.isNight);
    this.destructibles.update(animDelta);
    this.kaalgarh.update(animDelta, this.simTime);
    this.explosions.update(animDelta);

    if (this.started && !this.paused && !this.flight.crashed && !this.replay.active && this.input.touchFire) {
      this.fireWeapon();
    }
    if (this.comboTimerSec > 0) {
      this.comboTimerSec = Math.max(0, this.comboTimerSec - activeDt);
      if (this.comboTimerSec <= 0) this.combatCombo = 1;
    }

    this.flight.getForward(_flareBack);
    const targetOutcome = this.worldTargets.update(
      animDelta,
      this.simTime,
      this.flight.position,
      _flareBack,
      this.camera,
    );
    this.lockedTarget = targetOutcome.lockedTarget;
    if (targetOutcome.hits > 0) {
      this.cameraRig.addTrauma(0.1);
    }
    if (targetOutcome.kills > 0) {
      for (const pos of targetOutcome.explosionPositions) {
        this.explosions.trigger(pos, 1.45);
      }
      this.dronesDestroyed += targetOutcome.kills;
      this.combatScore += targetOutcome.kills * 150 * this.combatCombo;
      this.combatCombo = Math.min(5, this.combatCombo + 1);
      this.comboTimerSec = 10;
      this.flight.afterburnerSystem.energy = Math.min(1, this.flight.afterburnerSystem.energy + 0.35 * targetOutcome.kills);
      this.audio.playStarChime(Math.min(3, this.combatCombo));
      this.cameraRig.addTrauma(0.28);
      this.input.rumble(120, 0.35, 0.2);
    }

    this.landmarks.update(
      animDelta,
      this.simTime,
      this.activeGateIndex,
      this.settings.showRouteMarkers && this.modeId !== 'formation-flight',
      gfx.city,
      gfx.ssr,
      pal.isNight,
      this.modeId === 'stunt-mode',
      this.modeId === 'formation-flight' && this.formationPhase === 'join-hold'
        ? this.formationSlotPos
        : null,
      this.modeId === 'formation-flight' && this.formationPhase === 'join-hold'
        ? this.formationLeadQuat
        : null,
      this.weather,
      this.weatherSystem.current.windIntensity,
      this.flight.position,
      this.lifecycle.state === 'ENGINE_IDLE' ||
        this.lifecycle.state === 'TAXIING' ||
        this.lifecycle.state === 'TAXI_TO_HANGAR',
    );

    this.particles.update(
      animDelta,
      this.flight.position,
      this.flight.quaternion,
      this.flight.speedMs,
      aglM,
      terrainY,
      this.flight.afterburnerActive,
      gfx.particles,
      this.weatherSystem.current.rainAmount,
      this.weatherSystem.current.snowAmount,
      this.weatherSystem.current.windIntensity,
      this.camera.position,
      this.settings.preset === 'low' ? 0.5 : 1.0,
    );

    // Spring-damped CameraRig + DynamicFOV + CameraShake
    const tel = this.flight.getTelemetry();
    const turb = this.weatherSystem.current.turbulence + this.clouds.cloudImmersion * 0.45;
    this.cameraRig.controller.freeLookActive = this.input.freeLookActive;
    if (this.input.gyroMode === 'freelook' && this.input.tiltEnabled) {
      this.cameraRig.controller.freeLookActive = true;
      this.cameraRig.controller.freeLookYaw = this.input.freeLookYaw;
      this.cameraRig.controller.freeLookPitch = this.input.freeLookPitch;
    }
    this.input.isCockpitView = this.cameraRig.mode === 'cockpit';

    if (activeDt > 0) {
      const burnRate = this.flight.afterburnerActive ? 0.55 : 0.14 + this.flight.throttle * 0.16;
      this.fuelPct = Math.max(5, this.fuelPct - burnRate * activeDt);

      // Low-altitude terrain skim bonus charges boost energy
      if (!this.flight.onGround && aglM < 75 && tel.speedKmh > 520) {
        this.flight.afterburnerSystem.energy = Math.min(1, this.flight.afterburnerSystem.energy + 0.08 * activeDt);
      }
      // Airbase tarmac safe stop refuels & repairs aircraft
      if (this.flight.onGround && this.flight.speedMs < 12 && this.distanceFlownKm > 1.5) {
        this.fuelPct = Math.min(100, this.fuelPct + 25 * activeDt);
        this.healthPct = Math.min(100, this.healthPct + 20 * activeDt);
      }
    }

    this.cameraRig.update(
      delta,
      this.jet,
      this.flight.position,
      this.flight.quaternion,
      this.flight.afterburnerActive,
      {
        chaseDistance: this.cameraDistance,
        chaseHeight: this.cameraHeight,
        smoothing: this.cameraSmoothing,
        horizonStabilization: this.horizonStabilization,
        shakeEnabled: this.settings.cameraShake,
        shakeIntensity: this.settings.shakeIntensity,
        fixedBoostFov: this.settings.fixedBoostFov,
        dynamicFovEnabled: !this.settings.fixedBoostFov,
        fovDamping: this.settings.fovDamping,
        reducedMotion: this.reducedMotion,
        throttle: this.flight.throttle,
        speedMs: this.flight.speedMs,
        speedKmh: tel.speedKmh,
        accelMs2: tel.accelMs2,
        gLoad: tel.gLoad,
        aglM: tel.aglM,
        turbulence: turb,
        stallWarning: tel.stallWarning,
        afterburnerLevel: tel.afterburnerLevel,
        angularVel: this.flight.angularVel,
        jetVelocity: this.flight.velocity,
        obstacleQuery: (origin, dir, maxDist) => this.worldColliders.sweepRay(origin, dir, maxDist, 0.65),
      },
    );

    // Peripheral airflow streaks around camera
    this.speedLines.update(
      animDelta,
      this.camera,
      tel.speedKmh,
      tel.afterburnerLevel,
      tel.groundProximity,
      gfx.particles && !this.photoMode.active,
      this.reducedMotion,
    );

    // Spatial Aviation Audio
    const isCockpit = this.cameraRig.mode === 'cockpit';
    const isFlyBy = this.cameraRig.mode === 'fly-by';
    const doppler = isFlyBy
      ? THREE.MathUtils.clamp(
          1 + (this.camera.position.distanceTo(this.flight.position) < 250 ? 0.08 : -0.06),
          0.86,
          1.14,
        )
      : 1.0;

    this.audio.update(
      delta,
      this.started && !this.paused && !this.flight.crashed && !this.photoMode.active,
      this.flight.throttle,
      this.flight.speedMs,
      this.flight.afterburnerActive,
      tel.terrainWarning,
      tel.stallWarning,
      gfx.volumetricClouds ? this.clouds.cloudImmersion : 0,
      {
        gLoad: tel.gLoad,
        rainAmount: this.weatherSystem.current.rainAmount,
        aglM: tel.aglM,
        isCockpit,
        dopplerShift: doppler,
        afterburnerLevel: tel.afterburnerLevel,
      },
    );

    // Centralized Navigation update
    this.latestNav = this.computeNavigation(activeDt);
    if (this.modeId === 'free-flight' && !this.modeComplete) {
      this.modeStatusText = `${this.latestNav.prevWaypointId} > ${this.latestNav.activeWaypointId} ${this.latestNav.activeWaypointName} (${String(this.latestNav.bearingDeg).padStart(3, '0')}° · ${this.latestNav.horizontalDistanceKm.toFixed(1)} km · Leg ${this.latestNav.legDistanceKm.toFixed(1)} km)`;
    }

    // Quantized Floating Origin shift + Post-processing in render coordinates (WO-03)
    const shifted = this.worldOrigin.update(this.flight.position);
    this.world.setFloatingOriginOffset(this.worldOrigin.offset.x, this.worldOrigin.offset.z);
    this.ocean.setFloatingOriginOffset(this.worldOrigin.offset.x, this.worldOrigin.offset.z);
    this.clouds.setFloatingOriginOffset(this.worldOrigin.offset.x, this.worldOrigin.offset.z);
    if (shifted) this.post.resetMotionHistory();

    this.beginOriginFrame(terrainY, aglM);
    const cameraCut = this.cameraRig.consumeCameraCut();
    _sunWorld.copy(this.camera.position).addScaledVector(this.sunDir, 38000);

    const motionBlurOn = this.photoMode.active
      ? this.photoMode.motionBlurPreview
      : gfx.motionBlur;

    this.post.update(
      this.simTime,
      this.camera,
      this.jet.group,
      _sunWorld,
      this.sunColor,
      {
        dt: delta,
        paused: this.photoMode.active ? !this.photoMode.motionBlurPreview : this.paused || !this.started,
        reducedMotion: this.reducedMotion,
        usePost: gfx.usePost,
        bloomEnabled: this.settings.bloom && !(this.isMobileDevice && this.settings.preset === 'automatic'),
        bloomStrength: gfx.anamorphic ? 0.36 : 0.25,
        godRays: gfx.godRays,
        anamorphic: gfx.anamorphic,
        ssr: gfx.ssr,
        cloudImmersion: gfx.volumetricClouds ? this.clouds.cloudImmersion : 0,
        sunOcclusion: gfx.volumetricClouds ? this.clouds.sunOcclusion : 0,
        antiAliasing: this.settings.antiAliasing,
        motionBlurEnabled: motionBlurOn,
        motionBlurQuality: gfx.blurQuality,
        motionBlurIntensity: this.photoMode.active && this.photoMode.motionBlurPreview
          ? Math.max(0.5, this.settings.motionBlurIntensity)
          : this.settings.motionBlurIntensity,
        peripheralBlur: this.settings.peripheralBlur,
        cameraMotionBlur: this.settings.cameraMotionBlur,
        speedKmh: this.photoMode.active && this.photoMode.motionBlurPreview ? 1200 : tel.speedKmh,
        afterburnerLevel: tel.afterburnerLevel,
        accelMs2: tel.accelMs2,
        isCockpit,
        cameraCut,
        chromaticAberration: this.settings.chromaticAberration,
        colorGrading: this.settings.colorGrading,
        visualFilter: this.settings.visualFilter,
        colorCorrection: this.settings.colorCorrection,
        photoGrading: this.photoMode.active
          ? {
              warmth: this.photoMode.warmth,
              contrast: this.photoMode.contrast,
              saturation: this.photoMode.saturation,
            }
          : undefined,
      },
    );

    this.publishDiagnostics();
    this.uiTimer += delta;
    if (this.uiTimer >= 0.045) {
      this.uiTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateModeObjectives(dt: number): void {
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];

    if (this.modeId === 'stunt-mode') {
      const varna = WAYPOINT_BY_ID['04'];
      const tara = getWaypointWorldPos('05');
      const inBox = Math.hypot(this.flight.position.x - varna.x, this.flight.position.z - varna.z) < 1750;
      _gateVec.set(tara.x, tara.y, tara.z);
      const nearFinish =
        segmentToPointDistance(this.flight.prevPosition, this.flight.position, _gateVec) < 520;
      const scored = this.flight.updateStuntProgress(dt, inBox, nearFinish);
      if (scored) {
        this.audio.playStarChime(this.flight.stunt.stars);
        this.input.rumble(140, 0.35, 0.2);
        if (this.flight.stunt.stars > this.saved.stuntBestStars) {
          this.saved.stuntBestStars = this.flight.stunt.stars;
          this.saveProgress();
        }
        if (this.flight.stunt.phase === 'complete') {
          this.modeComplete = true;
          this.emitFlightEnd('completed');
        }
      }
      this.modeStatusText = this.flight.stunt.message;
      return;
    }

    if (this.modeId === 'formation-flight') {
      const p0 = getWaypointWorldPos('05');
      const p1 = getWaypointWorldPos('06');
      const p2 = getWaypointWorldPos('01');
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(p0.x, 420, p0.z),
        new THREE.Vector3(p1.x, 380, p1.z),
        new THREE.Vector3(p2.x, 320, p2.z),
      ]);
      this.formationProgress = Math.min(1, this.formationProgress + (152 / 36000) * dt);
      const ahead = Math.min(1, this.formationProgress + 0.008);
      curve.getPointAt(this.formationProgress, this.formationLeadPos);
      const lookTarget = curve.getPointAt(ahead);

      const leadDir = lookTarget.clone().sub(this.formationLeadPos).normalize();
      const leadRight = new THREE.Vector3().crossVectors(leadDir, new THREE.Vector3(0, 1, 0)).normalize();
      const m = new THREE.Matrix4().lookAt(this.formationLeadPos, lookTarget, new THREE.Vector3(0, 1, 0));
      this.formationLeadQuat.setFromRotationMatrix(m);

      const [lead, wing] = this.ensureWingmen();
      lead.group.position.copy(this.formationLeadPos);
      lead.group.quaternion.copy(this.formationLeadQuat);
      lead.updateVisuals(this.simTime, 0.72, false, 0, 0, 0, 1, true);

      wing.group.position
        .copy(this.formationLeadPos)
        .addScaledVector(leadDir, -65)
        .addScaledVector(leadRight, -55);
      wing.group.quaternion.copy(this.formationLeadQuat);
      wing.updateVisuals(this.simTime, 0.72, false, 0, 0, 0, 1, true);

      this.formationSlotPos
        .copy(this.formationLeadPos)
        .addScaledVector(leadDir, -68)
        .addScaledVector(leadRight, 55);

      this.formationDistM = Math.round(this.flight.position.distanceTo(this.formationSlotPos));
      if (this.formationPhase === 'join-hold') {
        this.formationInSlot = this.formationDistM < 95;
        if (this.formationInSlot) {
          this.formationHoldSec += dt;
          this.modeStatusText = `HOLD FORMATION — ${this.formationHoldSec.toFixed(1)} / 30.0 s`;
          if (this.formationHoldSec >= 30) {
            this.formationPhase = 'beacon';
            this.audio.playGateChime(2);
            this.modeStatusText = 'Formation held! Pass Deep Beacon (06) and Vayu Field (01)';
          }
        } else {
          this.formationHoldSec = 0;
          this.modeStatusText = `Join cyan circle behind Lead (${this.formationDistM} m)`;
        }
      } else if (this.formationPhase === 'beacon') {
        const db = getWaypointWorldPos('06');
        _gateVec.set(db.x, db.y, db.z);
        if (segmentToPointDistance(this.flight.prevPosition, this.flight.position, _gateVec) < 360) {
          this.formationPhase = 'home';
          this.activeGateIndex = 5;
          this.audio.playGateChime(3);
          this.modeStatusText = 'Deep Beacon cleared! Cross home ring at Vayu Field (01)';
        }
      } else if (this.formationPhase === 'home') {
        const home = getWaypointWorldPos('01');
        _gateVec.set(home.x, home.y, home.z);
        if (segmentToPointDistance(this.flight.prevPosition, this.flight.position, _gateVec) < 360) {
          this.formationPhase = 'complete';
          this.modeComplete = true;
          this.audio.playStarChime(3);
          this.saved.formationCompleted += 1;
          this.saveProgress();
          this.modeStatusText = 'Formation Flight complete!';
          this.emitFlightEnd('completed');
        }
      }
      return;
    }

    if (this.gateResetGuardSec > 0) {
      this.gateResetGuardSec = Math.max(0, this.gateResetGuardSec - dt);
      return;
    }
    if (this.gateRecoveryTimer > 0) {
      this.gateRecoveryTimer = Math.max(0, this.gateRecoveryTimer - dt);
      if (this.gateRecoveryTimer <= 0) this.gateRecoveryCue = null;
    }

    if (this.modeComplete || this.activeGateIndex >= route.waypointIds.length) return;

    const targetWpId = route.waypointIds[this.activeGateIndex];
    const targetPos = getWaypointWorldPos(targetWpId);
    _gateVec.set(targetPos.x, targetPos.y, targetPos.z);

    // Oriented swept-plane gate crossing (WO-02) with safe radial fallback
    const gateRadius = WAYPOINT_BY_ID[targetWpId].gateRadius;
    const gateFrame = this.landmarks.getGateFrame(this.activeGateIndex);
    const sweptDist = segmentToPointDistance(
      this.flight.prevPosition,
      this.flight.position,
      _gateVec,
    );

    let crossed = false;
    if (gateFrame) {
      const crossing = intersectOrientedGate(
        this.flight.prevPosition,
        this.flight.position,
        gateFrame.center,
        gateFrame.forward,
        gateFrame.right,
        gateFrame.up,
        gateRadius + 68,
        gateRadius + 68,
      );
      if (crossing.crossed) {
        crossed = true;
        this.gateRecoveryCue = null;
        this.gateRecoveryTimer = 0;
      } else if (crossing.wrongWay) {
        this.gateRecoveryCue = `WRONG DIRECTION — TURN AROUND FOR GATE ${targetWpId}`;
        this.gateRecoveryTimer = 3.2;
      } else if (crossing.nearMiss) {
        this.gateRecoveryCue = `MISSED APERTURE — ALIGN & RE-ENTER GATE ${targetWpId}`;
        this.gateRecoveryTimer = 2.8;
      }
    } else if (sweptDist <= gateRadius + 68) {
      crossed = true;
    }

    if (crossed) {
      this.replay.recordEvent('checkpoint', this.simTime, `WP ${targetWpId}`);
      this.audio.playGateChime(this.activeGateIndex);
      this.cameraRig.addTrauma(0.18);
      this.input.rumble(110, 0.3, 0.15);
      const nextWpId = route.waypointIds[Math.min(this.activeGateIndex + 1, route.waypointIds.length - 1)];
      const nextPos = getWaypointWorldPos(nextWpId);
      this.landmarks.triggerGateBurst(
        _gateVec,
        route.color,
        new THREE.Vector3(nextPos.x, nextPos.y, nextPos.z),
      );

      this.lastPassedWaypoint = targetWpId;
      this.onWaypointDiscovered?.(targetWpId);
      this.flight.afterburnerSystem.energy = Math.min(1, this.flight.afterburnerSystem.energy + 0.25);
      this.fuelPct = Math.min(100, this.fuelPct + 5);
      this.combatScore += 100 * this.combatCombo;
      this.combatCombo = Math.min(5, this.combatCombo + 1);
      this.comboTimerSec = 12;
      this.activeGateIndex += 1;
      this.prevGateDist = Infinity;

      if (this.activeGateIndex >= route.waypointIds.length) {
        if (
          this.modeId === 'free-flight' ||
          this.modeId === 'graphics-evolution' ||
          this.modeId === 'cinematic-mode'
        ) {
          this.activeGateIndex = 0;
          this.circuitLap += 1;
          this.flight.afterburnerSystem.energy = 1.0;
          this.fuelPct = 100;
          this.audio.playStarChime(2);
          this.modeStatusText = `Circuit cleared (Lap ${this.circuitLap})! Continuing ${route.name}`;
        } else {
          this.modeComplete = true;
          if (this.modeId === 'canyon-run') {
            if (this.cleanRun) this.saved.canyonCleanRuns += 1;
            this.saveProgress();
            this.modeStatusText = this.cleanRun
              ? 'Clean Ridge Climb Complete!'
              : 'Ridge Climb Finished (collision/reset occurred)';
          } else if (this.modeId === 'time-trial') {
            const finalSec = this.modeTimerSec + this.penaltySec;
            if (this.saved.bestTimeTrialSec === null || finalSec < this.saved.bestTimeTrialSec) {
              this.saved.bestTimeTrialSec = Number(finalSec.toFixed(1));
              this.saveProgress();
            }
            this.modeStatusText = `Island Relay Complete! Final: ${finalSec.toFixed(1)}s (${this.missedGates} missed)`;
          }
          this.emitFlightEnd('completed');
        }
      } else {
        const nextWp = WAYPOINT_BY_ID[route.waypointIds[this.activeGateIndex]];
        this.modeStatusText = `Next: ${nextWp.id} ${nextWp.name} (${nextWp.feature})`;
      }
      return;
    }

    const dist = this.flight.position.distanceTo(_gateVec);
    if (this.modeId === 'time-trial' && this.prevGateDist < 420 && dist > this.prevGateDist + 80) {
      this.missedGates += 1;
      this.penaltySec += 5;
      this.activeGateIndex += 1;
      this.prevGateDist = Infinity;
      this.modeStatusText = `Gate ${targetWpId} missed! +5s penalty`;
      if (this.activeGateIndex >= route.waypointIds.length) {
        this.modeComplete = true;
        this.modeStatusText = `Island Relay Complete! Final: ${(this.modeTimerSec + this.penaltySec).toFixed(1)}s (${this.missedGates} missed)`;
        this.emitFlightEnd('completed');
      }
      return;
    }
    this.prevGateDist = dist;
  }

  private emitFlightEnd(result: 'completed' | 'failed', crashReason?: string): void {
    if (this.flightEndedEmitted) return;
    this.flightEndedEmitted = true;
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    const modeDef = GAME_MODES.find((m) => m.id === this.modeId) ?? GAME_MODES[0];
    const stars =
      this.modeId === 'stunt-mode'
        ? this.flight.stunt.stars
        : result === 'completed'
          ? this.missedGates === 0 && this.cleanRun
            ? 3
            : 2
          : 0;
    this.onFlightEnded?.({
      modeId: this.modeId,
      routeName: modeDef.name,
      durationSec: this.modeTimerSec,
      distanceKm: this.distanceFlownKm,
      maxSpeedKmh: this.maxSpeedKmh,
      checkpointsCompleted: this.activeGateIndex,
      totalCheckpoints: route.waypointIds.length,
      stuntScore: Math.max(this.flight.stunt.stars * 500, this.combatScore),
      penaltiesSec: this.penaltySec,
      result,
      assisted: this.autopilot || this.settings.flightAssist,
      stars,
      crashReason,
      lastCheckpoint: this.lastPassedWaypoint,
      recoveryTip:
        crashReason === 'Ocean water impact'
          ? 'Keep altitude above 60m MSL when banking over Nila Sea.'
          : 'Watch the TERRAIN alert and add throttle before mountain passes.',
      maxGLoad: this.maxGLoad,
      minAglOverSea: this.minAglOverSea,
      enteredClouds: this.enteredClouds,
      nightFlight: this.timeOfDay === 'night' || this.timeOfDay === 'blue-hour',
      adverseWeather: this.weather !== 'clear',
      camerasUsedCount: this.camerasVisited.size,
    });
  }

  private emitSnapshot(): void {
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    const nav = this.latestNav;
    this.onSnapshot({
      started: this.started,
      paused: this.paused,
      hudHidden: this.hudHidden,
      modeId: this.modeId,
      routeId: this.routeId,
      cameraId: this.cameraRig.mode,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      autopilot: this.autopilot,
      basicPreview: this.basicPreview,
      activeGateIndex: this.activeGateIndex,
      totalGates: route.waypointIds.length,
      modeTimerSec: this.modeTimerSec,
      missedGates: this.missedGates,
      penaltySec: this.penaltySec,
      bestTimeTrialSec: this.saved.bestTimeTrialSec,
      cleanRun: this.cleanRun,
      modeComplete: this.modeComplete,
      modeStatusText: this.modeStatusText,
      stuntStars: this.flight.stunt.stars,
      stuntPhase: this.flight.stunt.phase,
      formationHoldSec: this.formationHoldSec,
      formationInSlot: this.formationInSlot,
      formationDistM: this.formationDistM,
      evolutionElapsedSec: this.evolutionElapsedSec,
      evolutionActiveStep: this.evolutionActiveStep,
      evolutionComplete: this.evolutionComplete,
      fps: this.perf.fps,
      telemetry: this.flight.getTelemetry(),
      navigation: nav,
      targetProjection: {
        visible: nav.screenVisible,
        onScreen: nav.onScreen,
        xPct: nav.xPct,
        yPct: nav.yPct,
        edgeAngleDeg: nav.edgeAngleDeg,
        waypointId: nav.activeWaypointId,
        waypointName: nav.activeWaypointName,
        distanceKm: nav.horizontalDistanceKm,
        legDistanceKm: nav.legDistanceKm,
        bearingDeg: nav.bearingDeg,
        etaSec: nav.etaSec,
        color: nav.routeColor,
      },
      photoMode: { ...this.photoMode },
      replay: {
        active: this.replay.active,
        playing: this.replay.playing,
        cursorSec: this.replay.cursorSec,
        durationSec: this.replay.durationSec,
        speed: this.replay.playbackSpeed,
        events: this.replay.active ? this.replay.getEvents() : undefined,
      },
      jetX: this.flight.position.x,
      jetZ: this.flight.position.z,
      miniMapDataUrl: this.world.miniMapDataUrl,
      activeWaypoints: route.waypointIds,
      routeColor: route.color,
      flareCooldown: this.flares.getCooldownFraction(),
      healthPct: Math.round(this.flight.crashed ? 0 : this.healthPct),
      fuelPct: Math.round(this.fuelPct),
      lifecycle: this.lifecycle.update(0, this.flight.position, this.flight.getTelemetry()).hudInfo,
      gateRecoveryCue: this.gateRecoveryCue,
      combatScore: this.combatScore,
      combatCombo: this.combatCombo,
      dronesDestroyed: this.dronesDestroyed,
      circuitLap: this.circuitLap,
      lockedTarget: this.lockedTarget,
      settings: {
        ...this.settings,
        audio: { ...this.settings.audio },
      },
    });
  }

  private beginOriginFrame(terrainY = 0, aglM = 500): void {
    if (this.inOriginRenderFrame) return;
    this.worldOrigin.beginRenderFrame(this.worldOriginGroup, this.camera, this.atmosphere.skyDome);
    const ox = this.worldOrigin.offset.x;
    const oz = this.worldOrigin.offset.z;
    _gateVec.set(this.flight.position.x - ox, this.flight.position.y, this.flight.position.z - oz);
    this.shadowManager.update(
      _gateVec,
      this.sunDir,
      this.sunLight.intensity + this.shadowManager.farLight.intensity || 2.4,
      this.sunColor,
      terrainY,
      aglM,
    );
    this.inOriginRenderFrame = true;
  }

  private endOriginFrame(): void {
    if (!this.inOriginRenderFrame) return;
    this.worldOrigin.endRenderFrame(this.camera);
    this.inOriginRenderFrame = false;
  }

  private updateOceanPlanarReflection(): void {
    const usePlanar =
      !this.isMobileDevice &&
      !this.basicPreview &&
      this.settings.reflectionQuality === 'high' &&
      this.settings.waterQuality === 'spectrum' &&
      this.camera.position.y > 4 &&
      this.camera.position.y < 2200;
    if (!usePlanar) {
      this.ocean.setPlanarReflection(null, null);
      return;
    }

    const w = Math.max(128, Math.floor(this.canvas.clientWidth * 0.24));
    const h = Math.max(96, Math.floor(this.canvas.clientHeight * 0.24));
    if (!this.reflTarget || this.reflTarget.width !== w || this.reflTarget.height !== h) {
      this.reflTarget?.dispose();
      this.reflTarget = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
      });
    } else if (this.frameCount % 3 !== 0) {
      // Reuse planar reflection buffer smoothly across wave motion to cut GPU pass cost by 66%
      this.ocean.setPlanarReflection(this.reflTarget.texture, this.reflMatrix);
      return;
    }

    this.reflCamera.fov = this.camera.fov;
    this.reflCamera.aspect = this.camera.aspect;
    this.reflCamera.near = this.camera.near;
    this.reflCamera.far = this.camera.far;
    this.reflCamera.updateProjectionMatrix();

    _gateVec.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.reflCamera.position.set(this.camera.position.x, -this.camera.position.y, this.camera.position.z);
    _autopilotTarget.set(
      this.camera.position.x + _gateVec.x * 500,
      -(this.camera.position.y + _gateVec.y * 500),
      this.camera.position.z + _gateVec.z * 500,
    );
    this.reflCamera.up.set(0, 1, 0);
    this.reflCamera.lookAt(_autopilotTarget);
    this.reflCamera.updateMatrixWorld();

    const prevOceanVis = this.ocean.mesh.visible;
    const prevLinesVis = this.speedLines.group.visible;
    const prevTransportVis = this.transportNetwork.group.visible;
    const prevCitiesVis = this.proceduralCities.group.visible;
    const prevLandmarksVis = this.landmarks.group.visible;
    const prevKaalVis = this.kaalgarh.group.visible;
    const prevDestrVis = this.destructibles.group.visible;
    const prevVegVis = this.world.group.children.map((c) => c.visible);
    const prevSkyPos = this.atmosphere.skyDome.position.clone();
    this.ocean.mesh.visible = false;
    this.speedLines.group.visible = false;
    this.transportNetwork.group.visible = false;
    this.proceduralCities.group.visible = false;
    this.landmarks.group.visible = false;
    this.kaalgarh.group.visible = false;
    this.destructibles.group.visible = false;
    this.world.setVegetationVisibility(false);
    this.world.terrainMesh.visible = true;
    this.atmosphere.skyDome.position.copy(this.reflCamera.position);

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.reflTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.reflCamera);
    this.renderer.setRenderTarget(prevTarget);

    this.atmosphere.skyDome.position.copy(prevSkyPos);
    for (let i = 0; i < this.world.group.children.length; i += 1) {
      this.world.group.children[i].visible = prevVegVis[i] ?? true;
    }
    this.ocean.mesh.visible = prevOceanVis;
    this.speedLines.group.visible = prevLinesVis;
    this.transportNetwork.group.visible = prevTransportVis;
    this.proceduralCities.group.visible = prevCitiesVis;
    this.landmarks.group.visible = prevLandmarksVis;
    this.kaalgarh.group.visible = prevKaalVis;
    this.destructibles.group.visible = prevDestrVis;

    this.reflCamera.matrixWorldInverse.copy(this.reflCamera.matrixWorld).invert();
    this.reflMatrix.multiplyMatrices(
      this.reflCamera.projectionMatrix,
      this.reflCamera.matrixWorldInverse,
    );
    this.ocean.setPlanarReflection(this.reflTarget.texture, this.reflMatrix);
  }

  private render(): void {
    this.renderer.info.reset();
    const needTempOrigin = !this.inOriginRenderFrame;
    if (needTempOrigin) {
      const ty = sampleTerrainHeight(this.flight.position.x, this.flight.position.z, true);
      this.beginOriginFrame(ty, Math.max(0, this.flight.position.y - Math.max(0, ty)));
    }
    try {
      this.updateOceanPlanarReflection();
      this.post.render(this.scene, this.camera);
    } finally {
      this.endOriginFrame();
    }
  }

  handleResize(): void {
    if (this.trailerFixedWidth > 0 && this.trailerFixedHeight > 0) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(this.trailerFixedWidth, this.trailerFixedHeight, false);
      this.camera.aspect = this.trailerFixedWidth / this.trailerFixedHeight;
      this.camera.updateProjectionMatrix();
      this.post.resize(this.trailerFixedWidth, this.trailerFixedHeight, 1);
      return;
    }
    const baseCap = this.isMobileDevice ? 1.85 : 2.0;
    const scale = this.settings.resolutionScale * this.perf.resolutionScale;
    const maxDpr =
      this.settings.preset === 'low'
        ? Math.min(1.0, scale)
        : Math.min(baseCap, Math.max(0.65, scale * (this.isMobileDevice ? 1.5 : 1.5)));
    const resized = resizeRenderer(this.renderer, this.camera, maxDpr);
    if (resized || this.canvas.clientWidth > 0) {
      const w = Math.max(1, Math.floor(this.canvas.clientWidth));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.post.resize(w, h, dpr);
    }
  }

  private publishDiagnostics(): void {
    const info = this.renderer.info;
    window.__THREE_GAME_DIAGNOSTICS__ = {
      frame: this.frameCount,
      elapsed: this.simTime,
      score: this.activeGateIndex,
      targetScore: ROUTES.find((r) => r.id === this.routeId)?.waypointIds.length ?? 4,
      complete: this.modeComplete,
      player: {
        position: {
          x: this.flight.position.x,
          y: this.flight.position.y,
          z: this.flight.position.z,
        },
        speed: this.flight.speedMs,
      },
      renderer: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
      canvas: {
        clientWidth: this.canvas.clientWidth,
        clientHeight: this.canvas.clientHeight,
        width: this.canvas.width,
        height: this.canvas.height,
        dpr: this.renderer.getPixelRatio(),
      },
    };
  }

  setTrailerMode(enabled: boolean): void {
    this.trailerMode = enabled;
    if (enabled) {
      this.loop.stop();
      this.started = true;
      this.paused = false;
      this.hudHidden = false;
      this.basicPreview = false;
      this.audio.setLevels({ ...this.settings.audio, muted: true });
      this.post.resetMotionHistory();
    } else {
      this.trailerFixedWidth = 0;
      this.trailerFixedHeight = 0;
      this.jet.group.visible = true;
      this.jet.setCinematicSystems(1, false, true);
      this.handleResize();
      this.loop.start();
    }
  }

  setTrailerFixedResolution(width: number, height: number): void {
    this.trailerFixedWidth = Math.max(0, Math.floor(width));
    this.trailerFixedHeight = Math.max(0, Math.floor(height));
    this.handleResize();
    this.post.resetMotionHistory();
  }

  getVayuAtcTowerPos(out: THREE.Vector3): THREE.Vector3 {
    return this.landmarks.getVayuAtcTowerWorldPos(out);
  }

  getHeroJet(): ProceduralAircraft {
    return this.jet;
  }

  getThreeScene(): THREE.Scene {
    return this.scene;
  }

  getThreeCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  stepTrailerFrame(d: TrailerEngineDirective): void {
    if (!this.trailerMode) this.setTrailerMode(true);

    if (d.aircraftId && this.jet.spec.id !== d.aircraftId) {
      this.setSelectedAircraft(d.aircraftId);
    }

    const dt = Math.max(0, Math.min(d.dt, 0.05));
    this.frameCount += 1;
    this.simTime = d.simTime;

    this.timeOfDay = d.timeOfDay;
    if (this.weather !== d.weather) {
      this.weather = d.weather;
      this.weatherSystem.setCondition(d.weather, true);
    }
    this.weatherSystem.update(dt, true, false);

    // Sync FlightModel state so telemetry & FlightHud reflect authentic live values
    this.flight.prevPosition.copy(this.flight.position);
    this.flight.position.copy(d.jetPosition);
    this.flight.quaternion.copy(d.jetQuaternion);
    this.flight.velocity.copy(d.jetVelocity);
    this.flight.speedMs = d.speedMs;
    this.flight.throttle = d.throttle;
    this.flight.effectiveThrottle = d.throttle;
    this.flight.afterburnerActive = d.afterburner;
    this.flight.afterburnerSystem.ignitionLevel = d.afterburnerLevel;
    this.flight.afterburnerSystem.transonicIntensity = d.transonicIntensity ?? 0;
    this.flight.gLoad = d.gLoad;
    this.flight.aoaDeg = d.aoaDeg;
    this.flight.verticalSpeedMs = d.jetVelocity.y;
    this.flight.gearDeployed = d.gearDeployed;
    this.flight.flapsDeployed = d.flapsDeployed;
    this.flight.landingLights = d.landingLights;
    this.flight.wheelCompression = { ...d.wheelCompression };
    this.flight.crashed = false;

    // Sync jet visual mesh & cinematic subsystems
    this.jet.group.visible = !d.hideJet;
    this.jet.group.position.copy(d.jetPosition);
    this.jet.group.quaternion.copy(d.jetQuaternion);
    this.jet.setPbrLevel(true);
    this.jet.setLodDistance(d.cameraPosition.distanceTo(d.jetPosition));
    this.jet.setCanopyOpen(Boolean(d.canopyOpen));
    this.jet.setCinematicSystems(d.cockpitPower, d.cockpitAlertAmber, d.navLightsEnabled);
    this.jet.updateVisuals(
      d.simTime,
      d.throttle,
      d.afterburner,
      d.rollInput,
      d.pitchInput,
      d.yawInput,
      d.gLoad,
      true,
      {
        afterburnerLevel: d.afterburnerLevel,
        transonicIntensity: d.transonicIntensity ?? 0,
        airbrakeActive: false,
        flapsActive: d.flapsDeployed,
        heatDistortion: true,
        exhaustQuality: 'ultra',
      },
    );
    this.jet.group.updateWorldMatrix(true, false);
    this.jet.landingGear.update(
      dt,
      d.gearDeployed,
      d.speedMs,
      d.yawInput,
      d.landingLights,
      d.wheelCompression,
      true,
    );

    if (d.triggerTakeoffDust) {
      this.flight.getForward(_autopilotTarget).multiplyScalar(-1);
      this.landingSmoke.emitTouchdownBurst(
        this.jet.landingGear.leftWheelWorld,
        _autopilotTarget,
        Math.max(40, d.speedMs),
        2,
      );
      this.landingSmoke.emitTouchdownBurst(
        this.jet.landingGear.rightWheelWorld,
        _autopilotTarget,
        Math.max(40, d.speedMs),
        2,
      );
    }
    this.landingSmoke.update(dt);

    if (d.triggerFlares) {
      this.flight.getRight(_jetRightAxis);
      this.flight.getUp(_flareUp);
      this.flight.getForward(_flareBack).multiplyScalar(-1);
      this.flares.triggerSalvo(
        d.jetPosition,
        d.jetVelocity,
        _jetRightAxis,
        _flareUp,
        _flareBack,
        'flare-tricolour-aero',
      );
    }
    this.flares.update(dt, true);

    if (d.cameraCut) {
      this.resetWingTrails();
    }
    this.jet.leftWingTipSocket.getWorldPosition(_leftTipWorld);
    this.jet.rightWingTipSocket.getWorldPosition(_rightTipWorld);
    this.flight.getRight(_jetRightAxis);
    const humidity = 0.55 + this.clouds.cloudImmersion * 0.55 + this.weatherSystem.current.rainAmount * 0.5;
    this.wingVapor.update(
      dt,
      _leftTipWorld,
      _rightTipWorld,
      _jetRightAxis,
      d.speedMs,
      d.gLoad,
      d.aoaDeg,
      humidity,
      !d.hideJet && !d.isCockpit,
    );

    // Camera transform
    this.camera.position.copy(d.cameraPosition);
    this.camera.quaternion.copy(d.cameraQuaternion);
    if (Math.abs(this.camera.fov - d.cameraFov) > 0.01) {
      this.camera.fov = d.cameraFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld(true);

    // Lighting + Sun override
    this.applyLighting();
    if (d.sunElevOverrideDeg !== undefined || d.sunAzimuthOverrideDeg !== undefined) {
      const pal = LIGHTING_PALETTES[this.timeOfDay] ?? LIGHTING_PALETTES['golden-hour'];
      const elev = THREE.MathUtils.degToRad(d.sunElevOverrideDeg ?? pal.sunElevDeg);
      const azim = THREE.MathUtils.degToRad(d.sunAzimuthOverrideDeg ?? pal.sunAzimuthDeg);
      this.sunDir
        .set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim))
        .normalize();
      this.atmosphere.update(
        this.camera.position,
        d.jetPosition.y,
        true,
        this.zenithColor,
        this.horizonColor,
        this.sunColor,
        this.sunDir,
        pal.mieStrength,
        pal.starVisibility,
      );
    }
    this.sunLight.target.position.copy(d.jetPosition);
    this.sunLight.position.copy(d.jetPosition).addScaledVector(this.sunDir, 1800);

    const terrainY = sampleTerrainHeight(d.jetPosition.x, d.jetPosition.z, true);
    const aglM = Math.max(0, d.jetPosition.y - Math.max(0, terrainY));

    this.world.setRidgedTerrain(true);
    this.world.update(d.simTime, true, false, 0.35, 1.0);
    this.ocean.update(
      d.simTime,
      this.sunDir,
      this.sunColor,
      this.horizonColor,
      this.zenithColor,
      true,
      true,
      this.weatherSystem.current.windIntensity,
    );

    const pal = LIGHTING_PALETTES[this.timeOfDay] ?? LIGHTING_PALETTES['golden-hour'];
    this.clouds.update(
      dt,
      d.simTime,
      d.jetPosition,
      this.sunDir,
      this.sunColor,
      this.hemiLight.color,
      true,
      d.cloudDensityOverride ?? this.weatherSystem.current.cloudDensity,
      0.85 + this.weatherSystem.current.windIntensity * 1.4,
    );

    this.world.updateStreaming(d.jetPosition.x, d.jetPosition.z, 46_000);
    this.proceduralCities.update(true, pal.isNight);
    this.transportNetwork.update(dt, true, pal.isNight);
    this.destructibles.update(dt);

    if (d.routeWaypoints && d.routeWaypoints.length > 0) {
      const rKey = `${d.routeWaypoints.join(',')}:${d.routeColor ?? '#FFB341'}`;
      if (rKey !== this.lastTrailerRouteKey) {
        this.lastTrailerRouteKey = rKey;
        this.customRouteWaypoints = [...d.routeWaypoints];
        this.customRouteColor = d.routeColor ?? '#FFB341';
        this.landmarks.setRouteGates(d.routeWaypoints, d.routeColor ?? '#FFB341');
      }
    }
    if (
      d.triggerGateBurstIndex !== undefined &&
      d.triggerGateBurstIndex >= 0 &&
      d.triggerGateBurstIndex !== this.lastTrailerBurstIndex
    ) {
      this.lastTrailerBurstIndex = d.triggerGateBurstIndex;
      const gate = this.landmarks.gates[d.triggerGateBurstIndex];
      const nextGate = this.landmarks.gates[Math.min(d.triggerGateBurstIndex + 1, this.landmarks.gates.length - 1)];
      if (gate) {
        this.landmarks.triggerGateBurst(gate.position, d.routeColor ?? '#FFB341', nextGate?.position);
      }
    } else if (d.triggerGateBurstIndex === undefined || d.triggerGateBurstIndex < 0) {
      this.lastTrailerBurstIndex = -1;
    }

    this.activeGateIndex = d.activeGateIndex;
    this.landmarks.update(
      dt,
      d.simTime,
      d.activeGateIndex,
      d.showRouteGates,
      true,
      true,
      pal.isNight,
      false,
      null,
      null,
      this.weather,
      this.weatherSystem.current.windIntensity,
      this.flight.position,
      this.lifecycle.state === 'ENGINE_IDLE' ||
        this.lifecycle.state === 'TAXIING' ||
        this.lifecycle.state === 'TAXI_TO_HANGAR',
    );

    this.particles.update(
      dt,
      d.jetPosition,
      d.jetQuaternion,
      d.speedMs,
      aglM,
      terrainY,
      d.afterburner,
      !d.hideJet,
      this.weatherSystem.current.rainAmount,
      this.weatherSystem.current.snowAmount,
      this.weatherSystem.current.windIntensity,
      this.camera.position,
      1.0,
    );

    this.speedLines.update(
      dt,
      this.camera,
      d.speedMs * 3.6,
      d.afterburnerLevel,
      THREE.MathUtils.clamp(1 - aglM / 180, 0, 1),
      !d.hideJet && !d.isCockpit,
      false,
    );

    _sunWorld.copy(this.camera.position).addScaledVector(this.sunDir, 38000);
    const po = d.postOverrides;
    this.post.update(d.simTime, this.camera, this.jet.group, _sunWorld, this.sunColor, {
      dt,
      paused: dt <= 0,
      reducedMotion: false,
      usePost: true,
      bloomEnabled: true,
      bloomStrength: po?.bloomStrength ?? 0.34,
      godRays: po?.godRays ?? true,
      anamorphic: po?.anamorphic ?? true,
      ssr: po?.ssr ?? true,
      cloudImmersion: this.clouds.cloudImmersion,
      sunOcclusion: this.clouds.sunOcclusion,
      antiAliasing: true,
      motionBlurEnabled: (po?.motionBlurIntensity ?? 0.45) > 0.01,
      motionBlurQuality: 'ultra',
      motionBlurIntensity: po?.motionBlurIntensity ?? 0.45,
      peripheralBlur: true,
      cameraMotionBlur: true,
      speedKmh: d.speedMs * 3.6,
      afterburnerLevel: d.afterburnerLevel,
      accelMs2: 0,
      isCockpit: d.isCockpit,
      cameraCut: d.cameraCut,
      chromaticAberration: po?.chromaticAberration ?? true,
      colorGrading: true,
      photoGrading: {
        warmth: po?.warmth ?? 0.06,
        contrast: po?.contrast ?? 1.06,
        saturation: po?.saturation ?? 1.08,
      },
      vignetteOverride: po?.vignette,
      exposureOverride: d.exposureOverride,
      speedVignetteOverride: po?.speedVignette,
    });

    this.render();
    this.publishDiagnostics();

    if (d.emitHudSnapshot) {
      this.latestNav = this.computeNavigation(dt);
      this.emitSnapshot();
    }
  }

  private installTestHooks(): void {
    window.__THREE_GAME_TEST_HOOKS__ = {
      seed: (value: number) => {
        this.rng = createSeededRandom(value);
        void this.rng;
      },
      setState: (name: string) => {
        if (name === 'active-play') {
          this.startMode('free-flight', true);
          this.paused = false;
        } else if (name === 'complete') {
          this.startMode('free-flight', true);
          this.modeComplete = true;
          this.activeGateIndex = 3;
          this.modeStatusText = 'First Circuit Complete!';
        } else if (name === 'evolution') {
          this.startMode('graphics-evolution', true);
          this.evolutionElapsedSec = 52;
          this.evolutionActiveStep = 11;
        } else if (name === 'kaalgarh') {
          this.startMode('free-flight', true);
          const wp = WAYPOINT_BY_ID['38'];
          this.flight.spawnAt(wp.x - 1900, 480, wp.z - 1400, 128, 205);
          this.paused = false;
        } else if (name === 'carrier-tara') {
          this.startMode('free-flight', true);
          this.flight.spawnAt(46950, 220, 32950, 128, 195);
          this.paused = false;
        } else if (name.startsWith('alt-')) {
          this.startMode('free-flight', true);
          const altM = Math.max(120, Number(name.slice(4)) || 500);
          const sx = 24200;
          const sz = 31500;
          const groundH = Math.max(0, sampleTerrainHeight(sx, sz, true));
          this.flight.spawnAt(sx, Math.max(altM, groundH + 100), sz, 58, 220);
          this.paused = false;
        } else if (name === 'daytime' || name === 'sunset-test' || name === 'nighttime') {
          this.startMode('free-flight', true);
          const sx = 24200;
          const sz = 31500;
          const groundH = Math.max(0, sampleTerrainHeight(sx, sz, true));
          this.flight.spawnAt(sx, Math.max(1200, groundH + 250), sz, 58, 220);
          this.timeOfDay = name === 'daytime' ? 'noon' : name === 'sunset-test' ? 'sunset' : 'night';
          this.applyLighting();
          this.paused = false;
        } else {
          throw new Error(`Unknown test state: ${name}`);
        }
        this.update(0.016, this.simTime);
        this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
        this.latestNav = this.computeNavigation(0);
        this.post.resetMotionHistory();
        this.render();
        this.publishDiagnostics();
        this.emitSnapshot();
        return { state: name };
      },
      setPausedForScreenshot: (paused: boolean) => {
        this.pausedForScreenshot = paused;
      },
      setReducedMotion: (enabled: boolean) => {
        this.reducedMotion = enabled;
        this.render();
      },
      hideDebugUi: (_hidden: boolean) => {
        this.emitSnapshot();
      },
    };
  }

  dispose(): void {
    this.loop.stop();
    this.input.dispose();
    this.audio.dispose();
    this.world.dispose();
    this.ocean.dispose();
    this.clouds.dispose();
    this.landmarks.dispose();
    this.proceduralCities.dispose();
    this.transportNetwork.dispose();
    this.destructibles.dispose();
    this.kaalgarh.dispose();
    this.explosions.dispose();
    this.particles.dispose();
    this.wingVapor.dispose();
    this.speedLines.dispose();
    this.landingSmoke.dispose();
    this.flares.dispose();
    this.worldTargets.dispose();
    this.atmosphere.dispose();
    this.shadowManager.dispose();
    this.reflTarget?.dispose();
    this.jet.dispose();
    this.leadWingman?.dispose();
    this.wingWingman?.dispose();
    this.post.dispose();
    this.renderer.dispose();
    void _zeroAngular;
  }
}
