import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { InputController, type ActionCommand } from '../core/InputController';
import { Loop } from '../core/Loop';
import { createRenderer, resizeRenderer } from '../core/Renderer';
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
import { FlightModel, type FlightTelemetry } from '../physics/FlightModel';
import { AudioSystem, type AudioLevels } from '../systems/AudioSystem';
import { CameraRig } from '../systems/CameraRig';
import { PostPipeline } from '../systems/PostPipeline';
import { createSeededRandom } from '../utils/random';
import { Landmarks } from '../world/Landmarks';
import { NilaCoastWorld } from '../world/NilaCoastWorld';
import { OceanSimulation } from '../world/OceanShader';
import { ParticleEffects } from '../world/ParticleEffects';
import type { FullSettings, LiveryId } from '../types/game';
import { getWaypointWorldPos, sampleTerrainHeight } from '../world/TerrainHeight';
import { VayuJet } from '../world/VayuJet';
import { VolumetricClouds } from '../world/VolumetricClouds';

export interface UserSettings {
  preset: QualityPresetId;
  invertPitch: boolean;
  sensitivity: number;
  deadZone: number;
  flightAssist: boolean;
  cameraShake: boolean;
  motionBlur: boolean;
  fixedBoostFov: boolean;
  tiltSteering: boolean;
  showRouteMarkers: boolean;
  portraitFraming: boolean;
  audio: AudioLevels;
}

export interface TargetProjection {
  visible: boolean;
  xPct: number;
  yPct: number;
  waypointId: string;
  waypointName: string;
  distanceKm: number;
  color: string;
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
  // Stunt mode
  stuntStars: number;
  stuntPhase: string;
  // Formation mode
  formationHoldSec: number;
  formationInSlot: boolean;
  formationDistM: number;
  // Graphics evolution
  evolutionElapsedSec: number;
  evolutionActiveStep: number; // 0..11
  evolutionComplete: boolean;
  fps: number;
  telemetry: FlightTelemetry;
  targetProjection: TargetProjection;
  jetX: number;
  jetZ: number;
  miniMapDataUrl: string;
  activeWaypoints: string[];
  routeColor: string;
  settings: UserSettings;
}

const STORAGE_KEY = 'nabhoyoddha_save_v1';

interface SavedProgress {
  bestTimeTrialSec: number | null;
  canyonCleanRuns: number;
  stuntBestStars: number;
  formationCompleted: number;
  settings?: Partial<UserSettings>;
}

const DEFAULT_SETTINGS: UserSettings = {
  preset: 'automatic',
  invertPitch: false,
  sensitivity: 1.0,
  deadZone: 0.08,
  flightAssist: true,
  cameraShake: true,
  motionBlur: false,
  fixedBoostFov: false,
  tiltSteering: false,
  showRouteMarkers: true,
  portraitFraming: false,
  audio: {
    muted: false,
    engine: 0.72,
    wind: 0.65,
    alerts: 0.85,
  },
};

const TIME_PALETTES: Record<
  TimeOfDayId,
  {
    sunElevDeg: number;
    sunAzimuthDeg: number;
    sunColor: number;
    skyTop: number;
    skyHorizon: number;
    ambientSky: number;
    ambientGround: number;
    sunIntensity: number;
    isNight: boolean;
  }
> = {
  sunrise: {
    sunElevDeg: 8,
    sunAzimuthDeg: 75,
    sunColor: 0xffa45b,
    skyTop: 0x1e3a5f,
    skyHorizon: 0xf4a261,
    ambientSky: 0xfec89a,
    ambientGround: 0x263238,
    sunIntensity: 2.3,
    isNight: false,
  },
  morning: {
    sunElevDeg: 28,
    sunAzimuthDeg: 95,
    sunColor: 0xfff3d6,
    skyTop: 0x1d5fa3,
    skyHorizon: 0x9bd1ef,
    ambientSky: 0xcbe8ff,
    ambientGround: 0x2b3e36,
    sunIntensity: 2.75,
    isNight: false,
  },
  afternoon: {
    sunElevDeg: 52,
    sunAzimuthDeg: 145,
    sunColor: 0xfffaf0,
    skyTop: 0x155293,
    skyHorizon: 0x8cc8ec,
    ambientSky: 0xdbeafe,
    ambientGround: 0x32453a,
    sunIntensity: 2.9,
    isNight: false,
  },
  'golden-hour': {
    sunElevDeg: 13,
    sunAzimuthDeg: 245,
    sunColor: 0xffc069,
    skyTop: 0x1c3d6e,
    skyHorizon: 0xf7b267,
    ambientSky: 0xfed7aa,
    ambientGround: 0x2d3238,
    sunIntensity: 2.6,
    isNight: false,
  },
  sunset: {
    sunElevDeg: 5,
    sunAzimuthDeg: 270,
    sunColor: 0xff7847,
    skyTop: 0x151e3d,
    skyHorizon: 0xe76f51,
    ambientSky: 0xfb923c,
    ambientGround: 0x1e2430,
    sunIntensity: 2.1,
    isNight: false,
  },
  night: {
    sunElevDeg: 22,
    sunAzimuthDeg: 210,
    sunColor: 0x93c5fd,
    skyTop: 0x050b18,
    skyHorizon: 0x0f1f3d,
    ambientSky: 0x3b5998,
    ambientGround: 0x0b1220,
    sunIntensity: 0.9,
    isNight: true,
  },
};

export class NabhoyoddhaEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(58, 1, 2.0, 56000);
  private readonly post: PostPipeline;
  private readonly loop: Loop;

  readonly input: InputController;
  readonly audio = new AudioSystem();
  readonly flight = new FlightModel();
  readonly cameraRig: CameraRig;

  private readonly world: NilaCoastWorld;
  private readonly ocean: OceanSimulation;
  private readonly clouds: VolumetricClouds;
  private readonly landmarks: Landmarks;
  private readonly particles: ParticleEffects;
  private readonly jet = new VayuJet(false);
  private readonly leadWingman = new VayuJet(true);
  private readonly wingWingman = new VayuJet(true);

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly skyUniforms: {
    uTop: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  private readonly skyDome: THREE.Mesh;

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

  // Formation Flight state
  private formationProgress = 0;
  private formationHoldSec = 0;
  private formationInSlot = false;
  private formationDistM = 999;
  private formationPhase: 'join-hold' | 'beacon' | 'home' | 'complete' = 'join-hold';
  private readonly formationLeadPos = new THREE.Vector3();
  private readonly formationLeadQuat = new THREE.Quaternion();
  private readonly formationSlotPos = new THREE.Vector3();

  // Graphics Evolution state (55s tour)
  private evolutionElapsedSec = 0;
  private evolutionActiveStep = 11;
  private evolutionComplete = false;

  // Extended telemetry & callbacks for FlightLog / Achievements / Results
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

  // Settings & Persistence
  settings: UserSettings;
  private saved: SavedProgress;

  // Perf & Test Hooks
  private rng = createSeededRandom(1);
  private pausedForScreenshot = false;
  private reducedMotion = false;
  private frameCount = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private readonly isMobileDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
  private autoScaleDpr = this.isMobileDevice ? 1.25 : 1.5;
  private uiTimer = 0;
  private simTime = 0;
  private prevGateDist = Infinity;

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

    // PMREM Studio IBL for PBR metal & glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 1.05;
    pmrem.dispose();

    // Lighting & Sky
    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x2b3e36, 1.4);
    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.75);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 50;
    this.sunLight.shadow.camera.far = 3800;
    this.sunLight.shadow.camera.left = -900;
    this.sunLight.shadow.camera.right = 900;
    this.sunLight.shadow.camera.top = 900;
    this.sunLight.shadow.camera.bottom = -900;
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target);

    this.skyUniforms = {
      uTop: { value: this.zenithColor.clone() },
      uHorizon: { value: this.horizonColor.clone() },
      uSunColor: { value: this.sunColor.clone() },
      uSunDir: { value: this.sunDir.clone() },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(50000, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.skyUniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vDir;
          uniform vec3 uTop, uHorizon, uSunColor, uSunDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uTop, pow(max(0.0001, h), 0.55));
            float d = clamp(dot(normalize(vDir + vec3(1e-5)), normalize(uSunDir + vec3(1e-5))), 0.0, 1.0);
            col += uSunColor * (pow(max(0.0001, d), 900.0) * 1.4 + pow(max(0.0001, d), 10.0) * 0.28);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    // World modules
    this.world = new NilaCoastWorld();
    this.ocean = new OceanSimulation(this.world.heightTexture);
    this.clouds = new VolumetricClouds();
    this.landmarks = new Landmarks();
    this.particles = new ParticleEffects();

    this.scene.add(
      this.world.group,
      this.ocean.mesh,
      this.clouds.group,
      this.landmarks.group,
      this.particles.group,
      this.jet.group,
      this.leadWingman.group,
      this.wingWingman.group,
    );

    this.input = new InputController((cmd) => this.handleCommand(cmd));
    this.input.deadZone = this.settings.deadZone;
    this.input.setTiltEnabled(this.settings.tiltSteering);

    this.applyLighting();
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
      if (this.started) {
        this.paused = !this.paused;
        this.emitSnapshot();
      }
    } else if (cmd === 'toggle-fullscreen') {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    }
    this.onCommandExternal?.(cmd);
  }

  startFlight(): void {
    this.audio.unlock();
    this.started = true;
    this.paused = false;
    this.emitSnapshot();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    this.emitSnapshot();
  }

  setCameraMode(cam: CameraModeId): void {
    this.camerasVisited.add(cam);
    this.cameraRig.setMode(cam);
    this.emitSnapshot();
  }

  setSlowMotion(enabled: boolean): void {
    this.slowMotion = enabled;
    this.emitSnapshot();
  }

  getSlowMotion(): boolean {
    return this.slowMotion;
  }

  captureScreenshot(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  applyFullSettings(full: FullSettings, liveryId: LiveryId): void {
    this.activeLivery = liveryId;
    this.jet.setLivery(liveryId);
    this.leadWingman.setLivery(liveryId);
    this.wingWingman.setLivery(liveryId);
    this.input.bindings = { ...full.controls.bindings };
    this.input.touchSensitivity = full.controls.touchSensitivity;
    this.input.gamepadSensitivity = full.controls.gamepadSensitivity;
    this.input.hapticEnabled = full.controls.hapticFeedback;
    this.cameraRig.baseFov = full.camera.fov;
    this.camera.fov = full.camera.fov;
    this.camera.updateProjectionMatrix();
    this.reducedMotion = full.accessibility.reducedMotion;
    this.timeOfDay = full.weather.timeOfDay;
    this.weather = full.weather.condition;
    this.applyLighting();

    this.updateSettings({
      preset: full.graphics.preset,
      invertPitch: full.controls.invertPitch,
      sensitivity: full.controls.mouseSensitivity,
      deadZone: full.controls.gamepadDeadZone,
      flightAssist: full.gameplay.flightAssist,
      cameraShake: full.camera.shake && !full.accessibility.disableShake,
      motionBlur: full.graphics.motionBlur,
      fixedBoostFov: !full.camera.dynamicZoom,
      tiltSteering: full.controls.gyroscope,
      showRouteMarkers: full.gameplay.checkpointGuidance,
      portraitFraming: full.camera.portraitFraming,
      audio: {
        muted: full.audio.muted,
        engine: full.audio.engine * full.audio.master,
        wind: full.audio.wind * full.audio.master,
        alerts: full.audio.warnings * full.audio.master,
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
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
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

  startMode(modeId: GameModeId, enterFlight = true): void {
    this.modeId = modeId;
    const def = GAME_MODES.find((m) => m.id === modeId) ?? GAME_MODES[0];
    this.routeId = def.routeId;
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    this.landmarks.setRouteGates(route.waypointIds, route.color);

    this.activeGateIndex = 0;
    this.modeTimerSec = 0;
    this.missedGates = 0;
    this.penaltySec = 0;
    this.cleanRun = true;
    this.modeComplete = false;
    this.prevGateDist = Infinity;
    this.basicPreview = false;
    this.flightEndedEmitted = false;
    this.maxSpeedKmh = 0;
    this.maxGLoad = 1;
    this.minAglOverSea = 9999;
    this.enteredClouds = false;
    this.distanceFlownKm = 0;
    this.lastPassedWaypoint = '01';
    this.jet.setLivery(this.activeLivery);

    this.leadWingman.group.visible = false;
    this.wingWingman.group.visible = false;

    if (modeId === 'free-flight') {
      // Spawn airborne over Vayu Field (01) facing east toward Setu Bridge (02) (Handbook p.04)
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x - 1400, vayu.y + 40, vayu.z, 90, 148);
      this.activeGateIndex = 1; // Aim straight for 02 Setu Bridge
      this.autopilot = false;
      this.setCameraMode('chase');
      this.modeStatusText = '01 > 02 Cross Setu Bridge (090° / 8.5 km)';
    } else if (modeId === 'canyon-run') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x, vayu.y + 50, vayu.z + 900, 5, 160);
      this.activeGateIndex = 1; // Gate 07 Aranya Wood
      this.autopilot = false;
      this.setCameraMode('chase');
      this.modeStatusText = 'Climb north toward Aranya Wood (07)';
    } else if (modeId === 'time-trial') {
      const maya = getWaypointWorldPos('03');
      this.flight.spawnAt(maya.x - 600, maya.y + 70, maya.z + 900, 28, 175);
      this.activeGateIndex = 1; // Gate 12 Surya Cliffs
      this.autopilot = false;
      this.setCameraMode('chase');
      this.modeStatusText = 'Island Relay clock live! Head north to Surya Cliffs (12)';
    } else if (modeId === 'stunt-mode') {
      const varna = getWaypointWorldPos('04');
      this.flight.spawnAt(varna.x - 2100, 320, varna.z, 90, 162);
      this.activeGateIndex = 3; // Varna Bay zone / finish ring toward 05
      this.autopilot = false;
      this.setCameraMode('chase');
      this.modeStatusText = 'Enter Varna Bay box for 01 ROLL > 02 LOOP > 03 LEVEL PASS';
    } else if (modeId === 'formation-flight') {
      const tara = WAYPOINT_BY_ID['05'];
      this.formationProgress = 0;
      this.formationHoldSec = 0;
      this.formationInSlot = false;
      this.formationPhase = 'join-hold';
      this.leadWingman.group.visible = true;
      this.wingWingman.group.visible = true;
      this.flight.spawnAt(tara.x - 500, 420, tara.z + 450, 238, 152);
      this.activeGateIndex = 4; // Deep Beacon
      this.autopilot = false;
      this.setCameraMode('chase');
      this.modeStatusText = 'Enter cyan circle behind Lead jet and hold for 30s';
    } else if (modeId === 'graphics-evolution') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x - 1600, vayu.y + 90, vayu.z + 300, 74, 175);
      this.activeGateIndex = 1;
      this.autopilot = true;
      this.evolutionElapsedSec = 0;
      this.evolutionActiveStep = 0;
      this.evolutionComplete = false;
      this.setCameraMode('chase');
      this.modeStatusText = '55s Visual Tour — Starting Low-Detail Baseline';
    } else if (modeId === 'cinematic-mode') {
      const vayu = getWaypointWorldPos('01');
      this.flight.spawnAt(vayu.x, vayu.y + 80, vayu.z + 800, 10, 168);
      this.activeGateIndex = 1;
      this.autopilot = true;
      this.setCameraMode('cinematic-auto');
      this.modeStatusText = 'Cinematic Autopilot — Press C for camera, H to hide HUD';
    }

    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
    if (enterFlight) {
      this.started = true;
      this.paused = false;
      this.audio.unlock();
    }
    this.emitSnapshot();
  }

  resetCurrentMode(): void {
    this.startMode(this.modeId, true);
  }

  private applyLighting(): void {
    const pal = TIME_PALETTES[this.timeOfDay];
    const elev = THREE.MathUtils.degToRad(pal.sunElevDeg);
    const azim = THREE.MathUtils.degToRad(pal.sunAzimuthDeg);
    this.sunDir.set(
      Math.cos(elev) * Math.sin(azim),
      Math.sin(elev),
      -Math.cos(elev) * Math.cos(azim),
    ).normalize();

    this.sunColor.setHex(pal.sunColor);
    this.horizonColor.setHex(pal.skyHorizon);
    this.zenithColor.setHex(pal.skyTop);

    if (this.weather === 'storm') {
      this.horizonColor.lerp(new THREE.Color(0x334155), 0.55);
      this.zenithColor.lerp(new THREE.Color(0x1e293b), 0.55);
    } else if (this.weather === 'rain' || this.weather === 'snow') {
      this.horizonColor.lerp(new THREE.Color(0x64748b), 0.35);
    }

    this.sunLight.color.copy(this.sunColor);
    this.sunLight.intensity = this.weather === 'storm' ? pal.sunIntensity * 0.55 : pal.sunIntensity;
    this.hemiLight.color.setHex(pal.ambientSky);
    this.hemiLight.groundColor.setHex(pal.ambientGround);
    this.hemiLight.intensity = pal.isNight ? 0.65 : 1.35;

    this.skyUniforms.uTop.value.copy(this.zenithColor);
    this.skyUniforms.uHorizon.value.copy(this.horizonColor);
    this.skyUniforms.uSunColor.value.copy(this.sunColor);
    this.skyUniforms.uSunDir.value.copy(this.sunDir);

    const fogDist =
      this.weather === 'storm' ? 16000 : this.weather === 'rain' || this.weather === 'snow' ? 22000 : 38000;
    this.scene.fog = new THREE.Fog(this.horizonColor.getHex(), 4500, fogDist);
  }

  private getEffectiveGraphicsFlags(): {
    pbr: boolean;
    ridgedTerrain: boolean;
    foliage: boolean;
    lowFoliage: boolean;
    particles: boolean;
    city: boolean;
    ssr: boolean;
    oceanSpectrum: boolean;
    vapor: boolean;
    volumetricClouds: boolean;
    godRays: boolean;
    anamorphic: boolean;
    usePost: boolean;
  } {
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
        usePost: false,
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
        usePost: s >= 6,
      };
    }

    const p = this.settings.preset;
    if (p === 'low') {
      return {
        pbr: true, ridgedTerrain: false, foliage: true, lowFoliage: true, particles: false,
        city: true, ssr: false, oceanSpectrum: false, vapor: false, volumetricClouds: false,
        godRays: false, anamorphic: false, usePost: false,
      };
    }
    if (p === 'medium') {
      return {
        pbr: true, ridgedTerrain: true, foliage: true, lowFoliage: false, particles: true,
        city: true, ssr: false, oceanSpectrum: true, vapor: false, volumetricClouds: false,
        godRays: false, anamorphic: false, usePost: true,
      };
    }
    if (p === 'high') {
      return {
        pbr: true, ridgedTerrain: true, foliage: true, lowFoliage: false, particles: true,
        city: true, ssr: true, oceanSpectrum: true, vapor: true, volumetricClouds: true,
        godRays: false, anamorphic: false, usePost: true,
      };
    }
    // Ultra, Cinematic, or Automatic
    const autoLow = p === 'automatic' && this.autoScaleDpr <= 1.05;
    return {
      pbr: true,
      ridgedTerrain: true,
      foliage: true,
      lowFoliage: autoLow,
      particles: true,
      city: true,
      ssr: !autoLow,
      oceanSpectrum: true,
      vapor: true,
      volumetricClouds: true,
      godRays: !autoLow,
      anamorphic: p === 'ultra' || p === 'cinematic' || !autoLow,
      usePost: true,
    };
  }

  private update(delta: number, _elapsed: number): void {
    this.frameCount += 1;
    if (this.pausedForScreenshot) {
      this.publishDiagnostics();
      return;
    }

    // FPS monitor for Automatic preset resolution scaling (Handbook p.12)
    this.fpsAccum += delta;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.75) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      if (this.settings.preset === 'automatic') {
        const minDpr = this.isMobileDevice ? 0.85 : 1.0;
        const maxAutoDpr = this.isMobileDevice ? 1.4 : 1.75;
        if (this.currentFps < 36 && this.autoScaleDpr > minDpr) {
          this.autoScaleDpr = Math.max(minDpr, this.autoScaleDpr - 0.2);
          this.handleResize();
        } else if (this.currentFps > 55 && this.autoScaleDpr < maxAutoDpr) {
          this.autoScaleDpr = Math.min(maxAutoDpr, this.autoScaleDpr + 0.1);
          this.handleResize();
        }
      }
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    const rawActiveDt = !this.started || this.paused ? 0 : delta;
    const activeDt = this.slowMotion ? rawActiveDt * 0.4 : rawActiveDt;
    const animDelta = this.reducedMotion ? 0 : activeDt;
    this.simTime += animDelta;

    const gfx = this.getEffectiveGraphicsFlags();

    // Graphics Evolution 55-second progression (1 upgrade every 5 seconds)
    if (this.started && !this.paused && this.modeId === 'graphics-evolution' && !this.evolutionComplete) {
      this.evolutionElapsedSec += activeDt;
      const step = Math.min(11, Math.floor(this.evolutionElapsedSec / 5) + 1);
      if (this.evolutionElapsedSec < 1.5) {
        this.evolutionActiveStep = 0; // Brief low-detail preview (Handbook p.11)
      } else {
        this.evolutionActiveStep = step;
        const uDef = GRAPHICS_UPGRADES[step - 1];
        if (uDef) this.modeStatusText = `${String(uDef.id).padStart(2, '0')} ${uDef.name} — ${uDef.description}`;
      }
      if (this.evolutionElapsedSec >= 55) {
        this.evolutionComplete = true;
        this.evolutionActiveStep = 11;
        this.modeStatusText = 'All 11 upgrades active! Press G to compare Basic vs Ultra';
      }
    }

    // Flight control input (manual or autopilot)
    let controlInput = this.input.readFlightInput(activeDt);
    if (this.cameraRig.mode === 'free-orbit' && (this.input.rightStickOrbit.x !== 0 || this.input.rightStickOrbit.y !== 0)) {
      this.cameraRig.addOrbitDrag(this.input.rightStickOrbit.x * 16, this.input.rightStickOrbit.y * 16);
    }
    if (activeDt > 0) {
      this.modeTimerSec += activeDt;
      this.distanceFlownKm += (this.flight.speedMs * activeDt) / 1000;
      const spdKmh = this.flight.speedMs * 3.6;
      if (spdKmh > this.maxSpeedKmh) this.maxSpeedKmh = spdKmh;
      if (this.flight.gLoad > this.maxGLoad) this.maxGLoad = this.flight.gLoad;
      if (this.autopilot) {
        const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
        const targetWpId = route.waypointIds[this.activeGateIndex] ?? route.waypointIds[0];
        const wpPos = getWaypointWorldPos(targetWpId);
        const desiredTarget = new THREE.Vector3(wpPos.x, wpPos.y, wpPos.z);
        controlInput = this.flight.computeAutopilotInput(desiredTarget, 178);
      }

      const prevCrashed = this.flight.crashed;
      this.flight.step(activeDt, controlInput, {
        invertPitch: this.settings.invertPitch,
        sensitivity: this.settings.sensitivity,
        flightAssist: this.settings.flightAssist,
      });

      if (!prevCrashed && this.flight.crashed) {
        this.cleanRun = false;
        this.cameraRig.addTrauma(0.85);
        this.input.rumble(280, 0.9, 0.6);
        this.modeStatusText = 'IMPACT — Press R to reset aircraft';
        const impactTerrainY = sampleTerrainHeight(this.flight.position.x, this.flight.position.z, gfx.ridgedTerrain);
        this.emitFlightEnd('failed', impactTerrainY <= 0 ? 'Ocean water impact' : 'Terrain impact');
      }

      this.updateModeObjectives(activeDt);
    }

    // Sync hero jet transform & visuals
    this.jet.group.position.copy(this.flight.position);
    this.jet.group.quaternion.copy(this.flight.quaternion);
    this.jet.setPbrLevel(gfx.pbr);
    this.jet.updateVisuals(
      this.simTime,
      this.flight.throttle,
      this.flight.afterburnerActive,
      controlInput.bankInput,
      controlInput.pitchInput,
      controlInput.yawInput,
      this.flight.gLoad,
      gfx.vapor,
    );

    // Keep shadow frustum centered near the jet
    this.sunLight.target.position.copy(this.flight.position);
    this.sunLight.position.copy(this.flight.position).addScaledVector(this.sunDir, 1800);

    // Update world systems
    const pal = TIME_PALETTES[this.timeOfDay];
    const terrainY = sampleTerrainHeight(this.flight.position.x, this.flight.position.z, gfx.ridgedTerrain);
    const aglM = this.flight.position.y - Math.max(0, terrainY);

    this.world.setRidgedTerrain(gfx.ridgedTerrain);
    const wetness = this.weather === 'rain' || this.weather === 'storm' ? 0.95 : gfx.ssr ? 0.4 : 0.0;
    this.world.update(this.simTime, gfx.foliage, gfx.lowFoliage, wetness);
    if (terrainY <= 0 && aglM < this.minAglOverSea) this.minAglOverSea = aglM;
    if (gfx.volumetricClouds && this.clouds.cloudImmersion > 0.25) this.enteredClouds = true;

    this.ocean.update(
      this.simTime,
      this.sunDir,
      this.sunColor,
      this.horizonColor,
      this.zenithColor,
      gfx.oceanSpectrum,
      gfx.ssr,
    );

    const cloudDensity = this.weather === 'storm' ? 1.35 : this.weather === 'clear' ? 0.88 : 1.1;
    this.clouds.update(
      animDelta,
      this.simTime,
      this.flight.position,
      this.sunDir,
      this.sunColor,
      this.hemiLight.color,
      gfx.volumetricClouds,
      cloudDensity,
    );

    this.landmarks.update(
      animDelta,
      this.simTime,
      this.activeGateIndex,
      this.settings.showRouteMarkers && this.modeId !== 'formation-flight',
      gfx.city,
      gfx.ssr,
      pal.isNight,
      this.modeId === 'stunt-mode',
      this.modeId === 'formation-flight' && this.formationPhase === 'join-hold' ? this.formationSlotPos : null,
      this.modeId === 'formation-flight' && this.formationPhase === 'join-hold' ? this.formationLeadQuat : null,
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
      this.weather,
      this.camera.position,
    );

    // Camera Rig
    this.cameraRig.update(
      delta,
      this.jet,
      this.flight.position,
      this.flight.quaternion,
      this.flight.afterburnerActive,
      {
        shakeEnabled: this.settings.cameraShake,
        fixedBoostFov: this.settings.fixedBoostFov,
        reducedMotion: this.reducedMotion,
      },
    );

    // Audio
    const tel = this.flight.getTelemetry();
    this.audio.update(
      delta,
      this.started && !this.paused && !this.flight.crashed,
      this.flight.throttle,
      this.flight.speedMs,
      this.flight.afterburnerActive,
      tel.terrainWarning,
      tel.stallWarning,
      gfx.volumetricClouds ? this.clouds.cloudImmersion : 0,
    );

    // Post-processing
    const sunWorld = this.camera.position.clone().addScaledVector(this.sunDir, 38000);
    this.post.update(this.simTime, this.camera, sunWorld, this.sunColor, {
      usePost: gfx.usePost,
      bloomStrength: gfx.anamorphic ? 0.42 : 0.28,
      godRays: gfx.godRays,
      anamorphic: gfx.anamorphic,
      ssr: gfx.ssr,
      cloudImmersion: gfx.volumetricClouds ? this.clouds.cloudImmersion : 0,
    });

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
      const nearFinish =
        this.flight.position.distanceTo(new THREE.Vector3(tara.x, tara.y, tara.z)) < 520;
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
      // Smooth curved flight path from Tara Isles (05) -> Deep Beacon (06) -> Vayu Field (01)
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

      this.leadWingman.group.position.copy(this.formationLeadPos);
      this.leadWingman.group.quaternion.copy(this.formationLeadQuat);
      this.leadWingman.updateVisuals(this.simTime, 0.72, false, 0, 0, 0, 1, true);

      // Left Wingman
      this.wingWingman.group.position
        .copy(this.formationLeadPos)
        .addScaledVector(leadDir, -65)
        .addScaledVector(leadRight, -55);
      this.wingWingman.group.quaternion.copy(this.formationLeadQuat);
      this.wingWingman.updateVisuals(this.simTime, 0.72, false, 0, 0, 0, 1, true);

      // Cyan formation slot behind-right of Lead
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
        if (this.flight.position.distanceTo(new THREE.Vector3(db.x, db.y, db.z)) < 360) {
          this.formationPhase = 'home';
          this.activeGateIndex = 5;
          this.audio.playGateChime(3);
          this.modeStatusText = 'Deep Beacon cleared! Cross home ring at Vayu Field (01)';
        }
      } else if (this.formationPhase === 'home') {
        const home = getWaypointWorldPos('01');
        if (this.flight.position.distanceTo(new THREE.Vector3(home.x, home.y, home.z)) < 360) {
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

    // Standard waypoint gate progression (Free Flight, Canyon Run, Time Trial, Graphics Evolution, Cinematic)
    if (this.modeComplete || this.activeGateIndex >= route.waypointIds.length) return;

    const targetWpId = route.waypointIds[this.activeGateIndex];
    const targetPos = getWaypointWorldPos(targetWpId);
    const gateVec = new THREE.Vector3(targetPos.x, targetPos.y, targetPos.z);
    const dist = this.flight.position.distanceTo(gateVec);
    const gateRadius = WAYPOINT_BY_ID[targetWpId].gateRadius;

    // Pass gate cleanly
    if (dist <= gateRadius + 65) {
      this.audio.playGateChime(this.activeGateIndex);
      this.cameraRig.addTrauma(0.18);
      this.input.rumble(110, 0.3, 0.15);
      this.lastPassedWaypoint = targetWpId;
      this.onWaypointDiscovered?.(targetWpId);
      this.activeGateIndex += 1;
      this.prevGateDist = Infinity;

      if (this.activeGateIndex >= route.waypointIds.length) {
        if (this.modeId === 'free-flight' || this.modeId === 'graphics-evolution' || this.modeId === 'cinematic-mode') {
          // Loop seamlessly in Free/Evolution/Cinematic
          this.activeGateIndex = 0;
          this.modeStatusText = `Circuit completed! Continuing ${route.name}`;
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

    // Time Trial missed-gate penalty detection (Handbook p.08: +5s per missed gate)
    if (this.modeId === 'time-trial' && this.prevGateDist < 420 && dist > this.prevGateDist + 80) {
      this.missedGates += 1;
      this.penaltySec += 5;
      this.activeGateIndex += 1;
      this.prevGateDist = Infinity;
      this.modeStatusText = `Gate ${targetWpId} missed! +5s penalty`;
      if (this.activeGateIndex >= route.waypointIds.length) {
        this.modeComplete = true;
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
      stuntScore: this.flight.stunt.stars * 500,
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
      nightFlight: this.timeOfDay === 'night',
      adverseWeather: this.weather !== 'clear',
      camerasUsedCount: this.camerasVisited.size,
    });
  }

  private computeTargetProjection(): TargetProjection {
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
    let wpId = route.waypointIds[Math.min(this.activeGateIndex, route.waypointIds.length - 1)];
    if (this.modeId === 'stunt-mode' && this.flight.stunt.phase !== 'level-pass') {
      wpId = '04';
    } else if (this.modeId === 'formation-flight' && this.formationPhase === 'join-hold') {
      wpId = '05';
    }
    const wp = WAYPOINT_BY_ID[wpId];
    const worldPos = getWaypointWorldPos(wpId);
    const v = new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z);
    if (this.modeId === 'formation-flight' && this.formationPhase === 'join-hold') {
      v.copy(this.formationSlotPos);
    }

    const distKm = this.flight.position.distanceTo(v) / 1000;
    const proj = v.project(this.camera);
    const inFront = proj.z < 1.0 && proj.z > -1.0;

    return {
      visible: inFront,
      xPct: THREE.MathUtils.clamp((proj.x * 0.5 + 0.5) * 100, 6, 94),
      yPct: THREE.MathUtils.clamp((-proj.y * 0.5 + 0.5) * 100, 8, 90),
      waypointId: wp.id,
      waypointName:
        this.modeId === 'formation-flight' && this.formationPhase === 'join-hold' ? 'SLOT' : wp.name.toUpperCase(),
      distanceKm: Number(distKm.toFixed(1)),
      color: route.color,
    };
  }

  private emitSnapshot(): void {
    const route = ROUTES.find((r) => r.id === this.routeId) ?? ROUTES[0];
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
      fps: this.currentFps,
      telemetry: this.flight.getTelemetry(),
      targetProjection: this.computeTargetProjection(),
      jetX: this.flight.position.x,
      jetZ: this.flight.position.z,
      miniMapDataUrl: this.world.miniMapDataUrl,
      activeWaypoints: route.waypointIds,
      routeColor: route.color,
      settings: {
        ...this.settings,
        audio: { ...this.settings.audio },
      },
    });
  }

  private render(): void {
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera);
  }

  handleResize(): void {
    const maxDpr =
      this.settings.preset === 'low'
        ? 1.0
        : this.settings.preset === 'automatic'
          ? this.autoScaleDpr
          : 2.0;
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
        } else {
          throw new Error(`Unknown test state: ${name}`);
        }
        this.update(0.016, this.simTime);
        this.cameraRig.snapToJet(this.jet, this.flight.position, this.flight.quaternion);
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
    this.particles.dispose();
    this.jet.dispose();
    this.leadWingman.dispose();
    this.wingWingman.dispose();
    this.post.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}
