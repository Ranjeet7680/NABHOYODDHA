import * as THREE from 'three';
import { createRenderer, resizeRenderer } from '../../core/Renderer';
import { type TimeOfDayId } from '../../data/worldData';
import type { FullSettings } from '../../types/game';
import { PostPipeline } from '../../systems/PostPipeline';
import { Landmarks } from '../../world/Landmarks';
import { NilaCoastWorld } from '../../world/NilaCoastWorld';
import { OceanSimulation } from '../../world/OceanShader';
import { ProceduralCities } from '../../world/ProceduralCities';
import { setPbrTextureTier } from '../../world/PbrTextureLibrary';
import { sampleTerrainHeight } from '../../world/TerrainHeight';
import { TransportNetwork } from '../../world/TransportNetwork';
import { VolumetricClouds } from '../../world/VolumetricClouds';
import { ProceduralAircraft } from '../aircraft/AircraftBuilder';
import { ExplosionVFX } from '../effects/ExplosionVFX';
import { FlareSystem } from '../effects/FlareSystem';
import { SpeedLines } from '../effects/SpeedLines';
import { WingVapor } from '../effects/WingVapor';
import { Atmosphere, LIGHTING_PALETTES } from '../graphics/Atmosphere';
import { ShadowManager } from '../graphics/ShadowManager';
import { PerformanceManager } from '../PerformanceManager';
import {
  BOT_DIFFICULTIES,
  COMBAT_MODES,
  GARUDA_BOT_NAMES,
  VAJRA_BOT_NAMES,
  getWeaponById,
  type ArenaMapId,
  type BotDifficultyId,
  type CombatModeId,
  type WeaponLoadout,
  type WeaponSlot,
} from './CombatCatalog';

export type TeamId = 'garuda' | 'vajra';
export type MatchState = 'COUNTDOWN' | 'IN_PROGRESS' | 'RESPAWNING' | 'OVERTIME' | 'VICTORY' | 'DEFEAT';
export type BotAiState =
  | 'spawn'
  | 'patrol'
  | 'pursuit'
  | 'attack'
  | 'defensive'
  | 'recover'
  | 'return_to_arena'
  | 'eliminated'
  | 'respawn';

export type StructureStage = 'INTACT' | 'DAMAGED' | 'CRACKED' | 'PARTIALLY_COLLAPSED' | 'DESTROYED';

export interface CombatantSnapshot {
  id: string;
  name: string;
  callsign: string;
  team: TeamId;
  isPlayer: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  kills: number;
  deaths: number;
  assists: number;
  damageDealt: number;
  alive: boolean;
  aiState: BotAiState;
  respawnSec: number;
}

export interface TargetProjection {
  id: string;
  name: string;
  kind: 'aircraft' | 'structure';
  team: TeamId | 'neutral';
  hpPct: number;
  distanceM: number;
  xPct: number;
  yPct: number;
  onScreen: boolean;
  edgeAngleDeg: number;
  selected: boolean;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  killerTeam: TeamId;
  victim: string;
  weapon: string;
  timestamp: number;
}

export interface RadarZoneBlip {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  owner: TeamId | 'neutral';
  progressPct: number;
}

export interface RadarActorBlip {
  id: string;
  x: number;
  z: number;
  team: TeamId | 'boss' | 'vip';
  isPlayer: boolean;
}

export interface CombatHudSnapshot {
  modeId: CombatModeId;
  mapId: ArenaMapId;
  difficulty: BotDifficultyId;
  matchState: MatchState;
  countdownSec: number;
  remainingSec: number;
  victoryScore: number;
  garudaScore: number;
  vajraScore: number;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerMaxShield: number;
  playerEnergy: number;
  playerSpeedKmh: number;
  playerAltM: number;
  playerHeadingDeg: number;
  throttlePct: number;
  respawnSec: number;
  spawnProtected: boolean;
  shieldActive: boolean;
  decoyActive: boolean;
  hitMarkerAlpha: number;
  hitMarkerKill: boolean;
  missileIncoming: boolean;
  damageFlashAlpha: number;
  lastDamageAngleDeg: number | null;
  streakBanner: string | null;
  modeBanner: string | null;
  aliveCount: number;
  totalCombatants: number;
  stormRadiusM: number;
  outsideStorm: boolean;
  roundNumber: number;
  gunTier: number;
  zones: RadarZoneBlip[];
  radarBlips: RadarActorBlip[];
  arenaRadiusM: number;
  playerX: number;
  playerZ: number;
  cooldowns: Record<WeaponSlot, number>;
  maxCooldowns: Record<WeaponSlot, number>;
  structuresAlive: number;
  structuresTotal: number;
  combatants: CombatantSnapshot[];
  targets: TargetProjection[];
  selectedTargetId: string | null;
  killFeed: KillFeedEntry[];
  mvpName: string;
  mvpKills: number;
  fps: number;
  paused: boolean;
}

interface CombatantEntity {
  id: string;
  name: string;
  callsign: string;
  team: TeamId;
  ffaGroup: string;
  isPlayer: boolean;
  isBoss?: boolean;
  isVip?: boolean;
  mesh: ProceduralAircraft;
  shieldMesh: THREE.Mesh;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  speed: number;
  throttle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  alive: boolean;
  respawnTimer: number;
  spawnProtectTimer: number;
  shieldActiveTimer: number;
  decoyActiveTimer: number;
  slowTimer: number;
  fireCooldown: number;
  aiState: BotAiState;
  aiTimer: number;
  aiTargetId: string | null;
  patrolPoint: THREE.Vector3;
  kills: number;
  deaths: number;
  assists: number;
  damageDealt: number;
  lastHitBy: string | null;
  lastHitTime: number;
}

interface ProjectileEntity {
  active: boolean;
  ownerId: string;
  team: TeamId;
  weaponName: string;
  damage: number;
  color: THREE.Color;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  guidedTargetId: string | null;
  isFrost: boolean;
  isSerpent: boolean;
  size: number;
}

interface DestructibleStructure {
  id: string;
  name: string;
  kind: 'hangar' | 'tower' | 'warehouse' | 'barrier' | 'generator';
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  crackMesh: THREE.Mesh;
  baseMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  stage: StructureStage;
  originalHeight: number;
}

interface ParticleItem {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  life: number;
  size: number;
}

const ARENA_RADIUS = 1700;
const MAX_PROJECTILES = 140;
const MAX_PARTICLES = 360;
const MAX_DEBRIS = 120;

interface SkyZone {
  id: string;
  label: string;
  pos: THREE.Vector3;
  radius: number;
  control: number; // -100 (vajra) .. +100 (garuda)
  owner: TeamId | 'neutral';
  ringMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface DebrisChunk {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  angVel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _incQuat = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _lookMat = new THREE.Matrix4();
const _projVec = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _leftTip = new THREE.Vector3();
const _rightTip = new THREE.Vector3();
const _jetRight = new THREE.Vector3();
const _sunWorld = new THREE.Vector3();
const _prevCamPos = new THREE.Vector3();
const _lightTmp = new THREE.Color();

interface ArenaWorldAnchor {
  x: number;
  z: number;
  tod: TimeOfDayId;
  hasOcean: boolean;
}

const MAP_WORLD_ANCHORS: Record<ArenaMapId, ArenaWorldAnchor> = {
  'nila-coast': { x: 25800, z: 31200, tod: 'golden-hour', hasOcean: true },
  'hima-shikhara': { x: 15800, z: 8600, tod: 'morning', hasOcean: false },
  'maru-bhoomi': { x: 5400, z: 10200, tod: 'afternoon', hasOcean: false },
  'megha-loka': { x: 34200, z: 32600, tod: 'sunrise', hasOcean: true },
  'vajra-nagari': { x: 28400, z: 29120, tod: 'night', hasOcean: true },
  'agni-dweep': { x: 36800, z: 28200, tod: 'sunset', hasOcean: true },
};

export interface CombatEngineOptions {
  modeId: CombatModeId;
  mapId: ArenaMapId;
  difficulty: BotDifficultyId;
  loadout: WeaponLoadout;
  aircraftId: string;
  playerCallsign: string;
  squadMode?: 'solo' | 'duo' | 'squad';
  textureTier?: '1k' | '2k' | '4k';
  settings?: FullSettings;
  victoryScore?: number;
  durationSec?: number;
}

export class CombatArenaEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly onHud: (snap: CombatHudSnapshot) => void;
  private readonly opts: CombatEngineOptions;

  private readonly combatants: CombatantEntity[] = [];
  private readonly structures: DestructibleStructure[] = [];
  private readonly projectiles: ProjectileEntity[] = [];
  private readonly projInst: THREE.InstancedMesh;
  private readonly particles: ParticleItem[] = [];
  private readonly particleInst: THREE.InstancedMesh;
  private readonly debris: DebrisChunk[] = [];
  private readonly debrisInst: THREE.InstancedMesh;
  private readonly zones: SkyZone[] = [];
  private stormMesh: THREE.Mesh | null = null;
  private ctfFlagMesh: THREE.Mesh | null = null;
  private ctfCarrierId: string | null = null;
  private readonly raceGates: { pos: THREE.Vector3; mesh: THREE.Mesh }[] = [];
  private playerRaceIdx = 0;
  private stormRadiusM = ARENA_RADIUS;
  private domTickTimer = 0;
  private hardpointTimer = 0;
  private hardpointIdx = 0;
  private roundNumber = 1;
  private roundResetTimer = 0;
  private survivalWave = 1;
  private playerStreak = 0;
  private streakBanner: string | null = null;
  private streakBannerTimer = 0;
  private modeBanner: string | null = null;
  private modeBannerTimer = 0;
  private hitMarkerKill = false;
  private gunTier = 1;
  private readonly shockwaves: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }> = [];
  private readonly worldGroup = new THREE.Group();
  private readonly worldOriginGroup = new THREE.Group();
  private readonly anchor: ArenaWorldAnchor;

  private readonly atmosphere = new Atmosphere();
  private readonly perf = new PerformanceManager();
  private readonly post: PostPipeline;
  private readonly shadowManager: ShadowManager;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunDir = new THREE.Vector3(0.5, 0.35, -0.4).normalize();
  private readonly sunColor = new THREE.Color(0xfff3d6);
  private readonly horizonColor = new THREE.Color(0x9bd1ef);
  private readonly zenithColor = new THREE.Color(0x1d5fa3);

  private readonly world: NilaCoastWorld;
  private readonly ocean: OceanSimulation;
  private readonly clouds: VolumetricClouds;
  private readonly landmarks: Landmarks;
  private readonly proceduralCities: ProceduralCities;
  private readonly transportNetwork: TransportNetwork;
  private readonly wingVapor = new WingVapor();
  private readonly speedLines = new SpeedLines();
  private readonly explosions = new ExplosionVFX();
  private readonly flares = new FlareSystem();
  private readonly isMobileDevice: boolean;
  private fullSettings?: FullSettings;
  private currentFov = 64;
  private prevBoostState = false;
  private cameraCutPending = true;
  private missileIncoming = false;
  private damageFlashAlpha = 0;
  private lastDamageAngleDeg: number | null = null;
  private frameCounter = 0;
  private lastFrameRenderMs = 0;
  private envMapTex: THREE.Texture | null = null;

  private readonly keys = new Set<string>();
  private touchBank = 0;
  private touchPitch = 0;
  private touchBoost = false;
  private firingPrimaryHeld = false;

  private matchState: MatchState = 'COUNTDOWN';
  private countdownSec = 3.0;
  private remainingSec: number;
  private victoryScore: number;
  private garudaScore = 0;
  private vajraScore = 0;
  private paused = false;
  private disposed = false;
  private simTime = 0;
  private hudEmitTimer = 0;
  private hitMarkerAlpha = 0;
  private cameraShake = 0;
  private selectedTargetId: string | null = null;
  private killFeed: KillFeedEntry[] = [];
  private killFeedSeq = 1;
  private fps = 60;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private rafId = 0;
  private lastNow = performance.now();

  private readonly cooldowns: Record<WeaponSlot, number> = {
    primary: 0,
    secondary: 0,
    special: 0,
    defensive: 0,
    ultimate: 0,
  };
  private readonly maxCooldowns: Record<WeaponSlot, number>;

  private audioCtx: AudioContext | null = null;

  constructor(canvas: HTMLCanvasElement, opts: CombatEngineOptions, onHud: (snap: CombatHudSnapshot) => void) {
    this.canvas = canvas;
    this.opts = opts;
    this.onHud = onHud;

    const modeDef = COMBAT_MODES[opts.modeId];
    this.victoryScore = opts.victoryScore ?? modeDef.defaultVictoryScore;
    this.remainingSec = opts.durationSec ?? modeDef.defaultDurationSec;
    this.maxCooldowns = {
      primary: getWeaponById(opts.loadout.primary).cooldownSec,
      secondary: getWeaponById(opts.loadout.secondary).cooldownSec,
      special: getWeaponById(opts.loadout.special).cooldownSec,
      defensive: getWeaponById(opts.loadout.defensive).cooldownSec,
      ultimate: getWeaponById(opts.loadout.ultimate).cooldownSec,
    };

    this.fullSettings = opts.settings;
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        Math.min(window.innerWidth, window.innerHeight) < 600);
    this.anchor = MAP_WORLD_ANCHORS[opts.mapId] ?? MAP_WORLD_ANCHORS['nila-coast'];
    this.perf.reset();

    const texTier = opts.textureTier ?? '2k';
    setPbrTextureTier(texTier);

    this.renderer = createRenderer(canvas);
    this.renderer.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 1, 56000);
    this.post = new PostPipeline(this.renderer, this.scene, this.camera);

    // Fast procedural equirectangular HDR reflection environment map for metallic fuselages & canopies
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
    this.envMapTex = pmrem.fromEquirectangular(envTex).texture;
    this.scene.environment = this.envMapTex;
    this.scene.environmentIntensity = 0.88;
    envTex.dispose();
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x2b3e36, 1.25);
    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.45);
    this.sunLight.castShadow = true;
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target, this.atmosphere.skyDome);
    this.shadowManager = new ShadowManager(this.scene, this.sunLight);

    // Shared AAA world modules positioned cleanly so arena (0,0,0) centers on the chosen biome
    this.world = new NilaCoastWorld();
    this.ocean = new OceanSimulation(this.world.heightTexture);
    this.clouds = new VolumetricClouds();
    this.landmarks = new Landmarks();
    this.proceduralCities = new ProceduralCities();
    this.transportNetwork = new TransportNetwork();

    this.worldOriginGroup.position.set(-this.anchor.x, 0, -this.anchor.z);
    this.worldOriginGroup.add(
      this.world.group,
      this.ocean.mesh,
      this.clouds.group,
      this.landmarks.group,
      this.proceduralCities.group,
      this.transportNetwork.group,
    );
    this.world.setFloatingOriginOffset(this.anchor.x, this.anchor.z);
    this.ocean.setFloatingOriginOffset(this.anchor.x, this.anchor.z);
    this.clouds.setFloatingOriginOffset(this.anchor.x, this.anchor.z);
    this.world.updateStreaming(this.anchor.x, this.anchor.z, 32000, 0, 0);

    this.scene.add(
      this.worldOriginGroup,
      this.worldGroup,
      this.wingVapor.group,
      this.speedLines.group,
      this.explosions.group,
      this.flares.group,
      this.shadowManager.contactDisc,
    );

    // Pooled projectiles (InstancedMesh)
    const projGeo = new THREE.BoxGeometry(0.95, 0.95, 11);
    const projMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    this.projInst = new THREE.InstancedMesh(projGeo, projMat, MAX_PROJECTILES);
    this.projInst.frustumCulled = false;
    this.scene.add(this.projInst);
    for (let i = 0; i < MAX_PROJECTILES; i += 1) {
      this.projectiles.push({
        active: false,
        ownerId: '',
        team: 'garuda',
        weaponName: 'Vajra',
        damage: 16,
        color: new THREE.Color(0x55e6ff),
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 2.5,
        guidedTargetId: null,
        isFrost: false,
        isSerpent: false,
        size: 1,
      });
    }

    // Pooled sparks / debris / smoke particles
    const partGeo = new THREE.IcosahedronGeometry(0.8, 0);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    this.particleInst = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleInst.frustumCulled = false;
    this.scene.add(this.particleInst);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0xffb341),
        age: 0,
        life: 1,
        size: 1,
      });
    }

    // Pooled tumbling 3D metal debris chunks for destruction sequences
    const debGeo = new THREE.BoxGeometry(2.6, 0.7, 3.8);
    const debMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.6 });
    this.debrisInst = new THREE.InstancedMesh(debGeo, debMat, MAX_DEBRIS);
    this.debrisInst.frustumCulled = false;
    this.scene.add(this.debrisInst);
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      this.debris.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        angVel: new THREE.Vector3(),
        age: 0,
        life: 1.5,
        size: 1,
        color: new THREE.Color(0x475569),
      });
    }

    this.buildEnvironment();
    this.buildStructures();
    this.buildModeObjectives();
    this.buildCombatants();
    if (this.fullSettings) this.applySettings(this.fullSettings);
    else this.shadowManager.configure(this.isMobileDevice ? 'low' : 'medium', this.isMobileDevice);
    this.bindEvents();
    this.resize();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private arenaGroundY(x: number, z: number): number {
    return sampleTerrainHeight(x + this.anchor.x, z + this.anchor.z, true);
  }

  applySettings(full: FullSettings): void {
    this.fullSettings = full;
    const g = full.graphics;
    const texTier =
      g.textureResolutions?.terrain === 'ultra'
        ? '4k'
        : g.textureResolutions?.terrain === 'high'
          ? '2k'
          : '1k';
    setPbrTextureTier(texTier);
    this.world.setTerrainSettings({
      terrainQuality: g.terrainQuality ?? (g.preset === 'low' ? 'low' : g.preset === 'medium' ? 'medium' : 'high'),
      detailDistanceM: g.terrainDetailDistance ?? 2400,
      anisotropy: g.anisotropicLevel,
    });
    const shadowTier =
      g.preset === 'automatic' && g.shadowQuality === 'high' ? 'medium' : g.shadowQuality;
    this.shadowManager.configure(shadowTier, this.isMobileDevice);
    this.world.terrainMesh.receiveShadow = g.shadowQuality !== 'off';
    this.resize();
  }

  private playTone(freq: number, endFreq: number, dur: number, vol = 0.08, type: OscillatorType = 'triangle'): void {
    try {
      if (!this.audioCtx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore audio failures
    }
  }

  private buildEnvironment(): void {
    const pal = LIGHTING_PALETTES[this.anchor.tod] ?? LIGHTING_PALETTES['golden-hour'];
    const elev = THREE.MathUtils.degToRad(pal.sunElevDeg);
    const azim = THREE.MathUtils.degToRad(pal.sunAzimuthDeg);
    this.sunDir
      .set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim))
      .normalize();

    this.sunColor.setHex(pal.sunColor);
    this.horizonColor.setHex(pal.skyHorizon);
    this.zenithColor.setHex(pal.skyTop);

    this.sunLight.color.copy(this.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.hemiLight.color.setHex(pal.ambientSky);
    this.hemiLight.groundColor.setHex(pal.ambientGround);
    this.hemiLight.intensity = pal.hemiIntensity;
    this.renderer.toneMappingExposure = pal.exposure;

    const visM = this.fullSettings?.graphics.drawDistance ?? 38000;
    this.scene.fog = new THREE.Fog(this.horizonColor.getHex(), 3400, Math.max(12000, visM));
    this.ocean.mesh.visible = this.anchor.hasOcean;

    this.atmosphere.update(
      this.camera.position,
      360,
      true,
      this.zenithColor,
      this.horizonColor,
      this.sunColor,
      this.sunDir,
      pal.mieStrength,
      pal.starVisibility,
    );

    // Subtle tactical engagement perimeter ring on sea/terrain deck (keeps arena spatial clarity)
    const ringGeo = new THREE.RingGeometry(ARENA_RADIUS - 10, ARENA_RADIUS + 10, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x42e8ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 4;
    this.worldGroup.add(ring);
  }

  private buildModeObjectives(): void {
    const mode = this.opts.modeId;
    if (mode === 'domination' || mode === 'hardpoint') {
      const defs =
        mode === 'domination'
          ? [
              { id: 'A', label: 'ALPHA', x: -720, y: 310, z: -180, r: 220 },
              { id: 'B', label: 'BRAVO', x: 0, y: 370, z: 0, r: 230 },
              { id: 'C', label: 'CHARLIE', x: 720, y: 310, z: 180, r: 220 },
            ]
          : [{ id: 'HP', label: 'HARDPOINT', x: 0, y: 340, z: 0, r: 240 }];

      for (const d of defs) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ringGeo = new THREE.TorusGeometry(d.r, 6, 10, 48);
        ringGeo.rotateX(Math.PI / 2);
        const ringMesh = new THREE.Mesh(ringGeo, mat);
        ringMesh.position.set(d.x, d.y, d.z);

        const beamGeo = new THREE.CylinderGeometry(18, 34, 620, 16, 1, true);
        const beamMesh = new THREE.Mesh(beamGeo, mat);
        beamMesh.position.set(d.x, d.y, d.z);
        this.worldGroup.add(ringMesh, beamMesh);
        this.zones.push({
          id: d.id,
          label: d.label,
          pos: new THREE.Vector3(d.x, d.y, d.z),
          radius: d.r,
          control: 0,
          owner: 'neutral',
          ringMesh,
          beamMesh,
          mat,
        });
      }
      this.modeBanner =
        mode === 'domination' ? 'CAPTURE SKY ZONES A · B · C' : 'HARDPOINT ZONE ACTIVE';
      this.modeBannerTimer = 3.5;
    }

    if (mode === 'battle-royale') {
      const stormGeo = new THREE.CylinderGeometry(1, 1, 1200, 56, 1, true);
      const stormMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.stormMesh = new THREE.Mesh(stormGeo, stormMat);
      this.stormMesh.position.y = 520;
      this.stormMesh.scale.set(this.stormRadiusM, 1, this.stormRadiusM);
      this.worldGroup.add(this.stormMesh);
      this.modeBanner = 'BATTLE ROYALE · 32 JETS · SURVIVE THE STORM';
      this.modeBannerTimer = 4.0;
    }

    if (mode === 'ctf') {
      const flagGeo = new THREE.OctahedronGeometry(26, 0);
      const flagMat = new THREE.MeshStandardMaterial({
        color: 0xffb83d,
        emissive: 0xff8533,
        emissiveIntensity: 2.2,
      });
      this.ctfFlagMesh = new THREE.Mesh(flagGeo, flagMat);
      this.ctfFlagMesh.position.set(0, 320, -760);
      this.worldGroup.add(this.ctfFlagMesh);
      this.modeBanner = 'CAPTURE ENEMY INTEL AT NORTH BASE & RETURN SOUTH';
      this.modeBannerTimer = 3.5;
    }

    if (mode === 'air-racing') {
      const gateGeo = new THREE.TorusGeometry(95, 5, 10, 32);
      const gateMat = new THREE.MeshStandardMaterial({
        color: 0x08131f,
        emissive: 0xffb83d,
        emissiveIntensity: 2.5,
      });
      for (let i = 0; i < 10; i += 1) {
        const ang = (i / 10) * Math.PI * 2;
        const nextAng = ((i + 1) / 10) * Math.PI * 2;
        const gx = Math.sin(ang) * 1050;
        const gz = Math.cos(ang) * 1050;
        const gy = 260 + (i % 3) * 70;
        const mesh = new THREE.Mesh(gateGeo, gateMat);
        mesh.position.set(gx, gy, gz);
        mesh.lookAt(Math.sin(nextAng) * 1050, 260 + ((i + 1) % 3) * 70, Math.cos(nextAng) * 1050);
        this.worldGroup.add(mesh);
        this.raceGates.push({ pos: mesh.position.clone(), mesh });
      }
      this.modeBanner = 'AIR RACING · FLY THROUGH 10 CHECKPOINT GATES';
      this.modeBannerTimer = 3.5;
    }
  }

  private buildStructures(): void {
    const isBaseAssault = this.opts.modeId === 'base-assault' || this.opts.modeId === 'snd';
    const layout: Array<{ kind: DestructibleStructure['kind']; name: string; x: number; z: number; w: number; h: number; d: number; hp: number }> = isBaseAssault
      ? [
          { kind: 'tower', name: 'Vajra North Radar Array', x: -320, z: -860, w: 42, h: 145, d: 42, hp: 320 },
          { kind: 'hangar', name: 'Vajra Alpha Hangar', x: 0, z: -920, w: 120, h: 52, d: 78, hp: 420 },
          { kind: 'hangar', name: 'Vajra Beta Hangar', x: 340, z: -860, w: 120, h: 52, d: 78, hp: 420 },
          { kind: 'warehouse', name: 'Fuel Munitions Depot', x: -210, z: -690, w: 86, h: 48, d: 64, hp: 280 },
          { kind: 'generator', name: 'Command Core Reactor', x: 0, z: -1080, w: 64, h: 130, d: 64, hp: 620 },
          { kind: 'tower', name: 'East AA Radar Spire', x: 460, z: -640, w: 36, h: 115, d: 36, hp: 260 },
        ]
      : [
          { kind: 'tower', name: 'East Control Tower', x: 340, z: -260, w: 32, h: 120, d: 32, hp: 160 },
          { kind: 'tower', name: 'West Relay Tower', x: -380, z: 220, w: 34, h: 110, d: 34, hp: 160 },
          { kind: 'hangar', name: 'Sim Hangar Alpha', x: -240, z: -320, w: 92, h: 38, d: 62, hp: 180 },
          { kind: 'warehouse', name: 'Depot Beta', x: 260, z: 320, w: 78, h: 42, d: 58, hp: 170 },
          { kind: 'generator', name: 'Sky Energy Core 01', x: 0, z: 0, w: 46, h: 86, d: 46, hp: 200 },
          { kind: 'barrier', name: 'North Sim Barrier', x: 0, z: -560, w: 120, h: 36, d: 24, hp: 120 },
          { kind: 'barrier', name: 'South Sim Barrier', x: 0, z: 540, w: 120, h: 36, d: 24, hp: 120 },
          { kind: 'generator', name: 'Sky Energy Core 02', x: 600, z: 120, w: 40, h: 74, d: 40, hp: 150 },
        ];

    for (let i = 0; i < layout.length; i += 1) {
      const def = layout[i];
      const groundH = this.arenaGroundY(def.x, def.z);
      const isOffshore = groundH < 1.5;
      const baseY = isOffshore ? 6.0 : groundH - 1.5;

      const group = new THREE.Group();
      group.position.set(def.x, baseY, def.z);

      if (isOffshore) {
        // Armored offshore sea platform & pilings when objective sits over water bay
        const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.32 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(def.w + 34, 6, def.d + 34), deckMat);
        deck.position.y = -2;
        deck.receiveShadow = true;
        group.add(deck);
        const legGeo = new THREE.CylinderGeometry(3.2, 4.2, 26, 8);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const leg = new THREE.Mesh(legGeo, deckMat);
            leg.position.set(sx * (def.w * 0.42 + 8), -14, sz * (def.d * 0.42 + 8));
            group.add(leg);
          }
        }
      }

      const baseMat = new THREE.MeshStandardMaterial({
        color: def.kind === 'generator' ? 0x0ea5e9 : def.kind === 'tower' ? 0x475569 : 0x364152,
        emissive: def.kind === 'generator' ? 0x0369a1 : 0x000000,
        emissiveIntensity: def.kind === 'generator' ? 0.55 : 0,
        roughness: 0.58,
        metalness: 0.42,
      });
      const bodyGeo = new THREE.BoxGeometry(def.w, def.h, def.d);
      const bodyMesh = new THREE.Mesh(bodyGeo, baseMat);
      bodyMesh.position.y = def.h * 0.5;
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      group.add(bodyMesh);

      if (def.kind === 'hangar') {
        const roofGeo = new THREE.CylinderGeometry(def.d * 0.48, def.d * 0.48, def.w + 4, 12, 1, false, 0, Math.PI);
        roofGeo.rotateZ(Math.PI * 0.5);
        const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.45 }));
        roof.position.y = def.h;
        group.add(roof);
      } else if (def.kind === 'tower') {
        const radome = new THREE.Mesh(
          new THREE.IcosahedronGeometry(Math.max(12, def.w * 0.42), 1),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.2 }),
        );
        radome.position.y = def.h + 12;
        group.add(radome);
      }

      const crackMat = new THREE.MeshBasicMaterial({
        color: 0xffb341,
        wireframe: true,
        transparent: true,
        opacity: 0.0,
      });
      const crackMesh = new THREE.Mesh(new THREE.BoxGeometry(def.w + 2, def.h + 2, def.d + 2), crackMat);
      crackMesh.position.y = def.h * 0.5;
      group.add(crackMesh);

      this.worldGroup.add(group);
      this.structures.push({
        id: `struct-${i}`,
        name: def.name,
        kind: def.kind,
        group,
        bodyMesh,
        crackMesh,
        baseMat,
        pos: new THREE.Vector3(def.x, baseY + def.h * 0.5, def.z),
        radius: Math.max(def.w, def.d) * 0.72,
        hp: def.hp,
        maxHp: def.hp,
        stage: 'INTACT',
        originalHeight: def.h,
      });
    }
  }

  private buildCombatants(): void {
    const modeDef = COMBAT_MODES[this.opts.modeId];
    const diff = BOT_DIFFICULTIES[this.opts.difficulty];
    const mode = this.opts.modeId;
    const shieldGeo = new THREE.SphereGeometry(9.5, 16, 12);

    const addFighter = (
      id: string,
      name: string,
      callsign: string,
      team: TeamId,
      ffaGroup: string,
      isPlayer: boolean,
      pos: THREE.Vector3,
      yaw: number,
      opts?: { hpMult?: number; scale?: number; livery?: string; isBoss?: boolean; isVip?: boolean },
    ) => {
      const mesh = new ProceduralAircraft(isPlayer ? this.opts.aircraftId : 'vayu-mk1', false);
      mesh.setLivery(opts?.livery ?? (team === 'garuda' ? 'royal-blue' : 'crimson-thunder'));
      mesh.group.scale.setScalar(opts?.scale ?? 1.68);
      if (isPlayer) {
        mesh.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.castShadow = true;
        });
      }

      const safeY = Math.max(pos.y, Math.max(0, this.arenaGroundY(pos.x, pos.z)) + 145);
      pos.y = safeY;

      const shieldMat = new THREE.MeshBasicMaterial({
        color: team === 'garuda' ? 0x43e99a : 0xff7b29,
        transparent: true,
        opacity: 0.0,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
      mesh.group.add(shieldMesh);

      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ'));
      mesh.group.position.copy(pos);
      mesh.group.quaternion.copy(quat);
      this.scene.add(mesh.group);

      const baseHp = Math.round((isPlayer ? 140 : diff.maxHp) * (opts?.hpMult ?? 1));
      const baseShield = Math.round((isPlayer ? 65 : 40) * (opts?.hpMult ? 0.5 : 1));
      this.combatants.push({
        id,
        name,
        callsign,
        team,
        ffaGroup,
        isPlayer,
        isBoss: opts?.isBoss,
        isVip: opts?.isVip,
        mesh,
        shieldMesh,
        pos,
        quat,
        speed: isPlayer ? 132 : diff.cruiseSpeed,
        throttle: 0.68,
        hp: baseHp,
        maxHp: baseHp,
        shield: baseShield,
        maxShield: baseShield,
        energy: 100,
        alive: true,
        respawnTimer: 0,
        spawnProtectTimer: mode === 'duel' ? 1.5 : 2.5,
        shieldActiveTimer: 0,
        decoyActiveTimer: 0,
        slowTimer: 0,
        fireCooldown: 0.9 + Math.random() * 0.5,
        aiState: 'patrol',
        aiTimer: 1.5,
        aiTargetId: null,
        patrolPoint: new THREE.Vector3((Math.random() - 0.5) * 1200, 290, (Math.random() - 0.5) * 1200),
        kills: 0,
        deaths: 0,
        assists: 0,
        damageDealt: 0,
        lastHitBy: null,
        lastHitTime: 0,
      });
    };

    if (mode === 'battle-royale') {
      const sq = this.opts.squadMode ?? 'solo';
      const allyCount = sq === 'squad' ? 4 : sq === 'duo' ? 2 : 1;
      for (let i = 0; i < 32; i += 1) {
        const ang = (i / 32) * Math.PI * 2;
        const rad = 1150 + (i % 3) * 140;
        const isAlly = i < allyCount;
        const isPlayer = i === 0;
        const groupIdx = isAlly ? 0 : sq === 'squad' ? Math.floor(i / 4) : sq === 'duo' ? Math.floor(i / 2) : i;
        addFighter(
          isPlayer ? 'player' : `br-pilot-${i}`,
          isPlayer ? this.opts.playerCallsign : `ACE-${String(i + 1).padStart(2, '0')}`,
          isPlayer ? this.opts.playerCallsign : `BR-${String(i + 1).padStart(2, '0')}`,
          isAlly ? 'garuda' : 'vajra',
          `br-sq-${groupIdx}`,
          isPlayer,
          new THREE.Vector3(Math.cos(ang) * rad, 320 + (i % 4) * 45, Math.sin(ang) * rad),
          ang + Math.PI * 0.5,
          { livery: isAlly ? 'royal-blue' : 'midnight-stealth', hpMult: 0.78 },
        );
      }
      return;
    }

    if (mode === 'ffa' || mode === 'gun-game' || mode === 'air-racing') {
      for (let i = 0; i < 8; i += 1) {
        const ang = (i / 8) * Math.PI * 2;
        const isPlayer = i === 0;
        addFighter(
          isPlayer ? 'player' : `ffa-pilot-${i}`,
          isPlayer ? this.opts.playerCallsign : `PILOT-0${i + 1}`,
          isPlayer ? this.opts.playerCallsign : `SKY-0${i + 1}`,
          isPlayer ? 'garuda' : 'vajra',
          `solo-${i}`,
          isPlayer,
          new THREE.Vector3(Math.cos(ang) * 920, 290 + (i % 2) * 50, Math.sin(ang) * 920),
          ang + Math.PI * 0.5,
        );
      }
      return;
    }

    if (mode === 'boss-battle') {
      for (let i = 0; i < 4; i += 1) {
        const isPlayer = i === 0;
        const botInfo = GARUDA_BOT_NAMES[Math.max(0, i - 1) % GARUDA_BOT_NAMES.length];
        addFighter(
          isPlayer ? 'player' : `garuda-bot-${i}`,
          isPlayer ? this.opts.playerCallsign : botInfo.name,
          isPlayer ? this.opts.playerCallsign : botInfo.callsign,
          'garuda',
          'garuda',
          isPlayer,
          new THREE.Vector3((i - 1.5) * 140, 300, 880),
          0,
        );
      }
      addFighter(
        'vortex-leviathan',
        'Black Vortex Leviathan',
        'LEVIATHAN-X',
        'vajra',
        'vajra',
        false,
        new THREE.Vector3(0, 420, -680),
        Math.PI,
        { hpMult: 11.5, scale: 3.4, livery: 'crimson-thunder', isBoss: true },
      );
      for (let d = 0; d < 3; d += 1) {
        addFighter(
          `boss-guard-${d}`,
          `Vortex Escort-${d + 1}`,
          `ESCORT-${d + 1}`,
          'vajra',
          'vajra',
          false,
          new THREE.Vector3((d - 1) * 260, 380, -820),
          Math.PI,
          { hpMult: 0.9 },
        );
      }
      return;
    }

    const allyCount = mode === 'raksha' ? 2 : modeDef.teamSize;
    const enemyCount =
      mode === 'jivana' ? 4 : mode === 'training' || mode === 'testing' ? 2 : modeDef.teamSize;

    const spawnTeam = (team: TeamId, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const isPlayer = team === 'garuda' && i === 0;
        const botInfo =
          team === 'garuda'
            ? GARUDA_BOT_NAMES[Math.max(0, i - 1) % GARUDA_BOT_NAMES.length]
            : VAJRA_BOT_NAMES[i % VAJRA_BOT_NAMES.length];
        const z = team === 'garuda' ? 880 : -880;
        const x = (i - (count - 1) / 2) * 125;
        const y = 260 + (i % 3) * 40;
        addFighter(
          isPlayer ? 'player' : `${team}-bot-${i}`,
          isPlayer ? this.opts.playerCallsign : `${botInfo.name}${i >= 4 ? `-${i + 1}` : ''}`,
          isPlayer ? this.opts.playerCallsign : `${botInfo.callsign}${i >= 4 ? `-${i + 1}` : ''}`,
          team,
          team,
          isPlayer,
          new THREE.Vector3(x, y, z),
          team === 'garuda' ? 0 : Math.PI,
        );
      }
    };

    spawnTeam('garuda', allyCount);
    spawnTeam('vajra', enemyCount);
    if (mode === 'vip-escort') {
      addFighter(
        'vip-presidential',
        'GARUDA-VIP AIR FORCE 01',
        'VIP-01',
        'garuda',
        'garuda',
        false,
        new THREE.Vector3(0, 340, 720),
        0,
        { hpMult: 5.5, scale: 2.2, livery: 'bharat-edition', isVip: true },
      );
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private readonly onContextMenu = (e: MouseEvent) => e.preventDefault();

  private readonly onPointerDown = (e: PointerEvent) => {
    if (this.paused || this.matchState !== 'IN_PROGRESS') return;
    if (e.button === 0) {
      this.firingPrimaryHeld = true;
      this.triggerAbility('primary');
    } else if (e.button === 2) {
      this.triggerAbility('secondary');
    }
  };

  private readonly onPointerUp = () => {
    this.firingPrimaryHeld = false;
  };

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.repeat) return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.togglePause();
      return;
    }
    if (e.code === 'Tab') {
      this.cycleTarget();
      return;
    }
    if (this.matchState === 'IN_PROGRESS' && !this.paused) {
      if (e.code === 'Space') this.triggerAbility('primary');
      if (e.code === 'KeyE') this.triggerAbility('secondary');
      if (e.code === 'KeyQ') this.triggerAbility('special');
      if (e.code === 'KeyF') this.triggerAbility('defensive');
      if (e.code === 'KeyR') this.triggerAbility('ultimate');
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  setTouchInput(bank: number, pitch: number, boost: boolean): void {
    this.touchBank = bank;
    this.touchPitch = pitch;
    this.touchBoost = boost;
  }

  togglePause(): void {
    this.paused = !this.paused;
    this.emitHud();
  }

  cycleTarget(): void {
    const player = this.combatants.find((c) => c.isPlayer);
    const candidates = this.combatants.filter(
      (c) => !c.isPlayer && c.alive && (!player || c.ffaGroup !== player.ffaGroup),
    );
    if (candidates.length === 0) {
      this.selectedTargetId = null;
      return;
    }
    const idx = candidates.findIndex((c) => c.id === this.selectedTargetId);
    this.selectedTargetId = candidates[(idx + 1) % candidates.length].id;
  }

  triggerAbility(slot: WeaponSlot): boolean {
    const player = this.combatants.find((c) => c.isPlayer);
    if (!player || !player.alive || this.paused || (this.matchState !== 'IN_PROGRESS' && this.matchState !== 'OVERTIME')) {
      return false;
    }
    if (this.cooldowns[slot] > 0) return false;
    const weapon = getWeaponById(this.opts.loadout[slot]);
    if (player.energy < weapon.energyCost) return false;

    player.energy = Math.max(0, player.energy - weapon.energyCost);
    this.cooldowns[slot] = weapon.cooldownSec;

    if (slot === 'defensive') {
      if (weapon.id === 'kavacha') {
        player.shieldActiveTimer = weapon.durationSec ?? 4.5;
        player.shield = Math.min(player.maxShield, player.shield + 45);
        this.spawnShockwave(player.pos, 0x43e99a, 34, 0.55);
        this.playTone(420, 880, 0.25, 0.1, 'sine');
      } else {
        player.decoyActiveTimer = weapon.durationSec ?? 4.0;
        _fwd.set(0, 0, -1).applyQuaternion(player.quat).normalize();
        _right.set(1, 0, 0).applyQuaternion(player.quat).normalize();
        _up.set(0, 1, 0).applyQuaternion(player.quat).normalize();
        this.flares.triggerSalvo(
          player.pos,
          _fwd.clone().multiplyScalar(player.speed),
          _right,
          _up,
          _fwd.clone().negate(),
          'flare-amber-std',
        );
        this.spawnBurst(player.pos, 0xc084fc, 16, 45);
        this.playTone(620, 320, 0.2, 0.08, 'triangle');
      }
      return true;
    }

    if (slot === 'ultimate') {
      this.cameraShake = 0.55;
      this.spawnShockwave(player.pos, new THREE.Color(weapon.color).getHex(), 320, 0.85);
      this.spawnBurst(player.pos, new THREE.Color(weapon.color).getHex(), 32, 95);
      this.playTone(180, 62, 0.45, 0.16, 'sawtooth');
      // Area wave affecting nearby rival aircraft and simulation structures
      for (const other of this.combatants) {
        if (other.team !== player.team && other.alive && other.pos.distanceTo(player.pos) < 520) {
          this.applyDamageToCombatant(other, weapon.damage * 0.72, player, weapon.name);
        }
      }
      for (const st of this.structures) {
        if (st.stage !== 'DESTROYED' && st.pos.distanceTo(player.pos) < 520) {
          this.applyDamageToStructure(st, weapon.damage * 0.8);
        }
      }
      return true;
    }

    // Projectile attack (primary / secondary / special)
    _fwd.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    const targetId = this.findAutoTargetId(player);
    this.fireProjectile(player, weapon, _fwd, targetId);
    this.playTone(slot === 'primary' ? 540 : 320, slot === 'primary' ? 190 : 120, 0.12, 0.06, 'sawtooth');
    return true;
  }

  private findAutoTargetId(owner: CombatantEntity): string | null {
    if (owner.isPlayer && this.selectedTargetId) {
      const sel = this.combatants.find((c) => c.id === this.selectedTargetId && c.alive);
      if (sel) return sel.id;
    }
    let bestId: string | null = null;
    let bestDist = 1800;
    for (const c of this.combatants) {
      if (c.ffaGroup === owner.ffaGroup || !c.alive || c.decoyActiveTimer > 0) continue;
      const d = c.pos.distanceTo(owner.pos);
      if (d < bestDist) {
        bestDist = d;
        bestId = c.id;
      }
    }
    return bestId;
  }

  private fireProjectile(
    owner: CombatantEntity,
    weapon: ReturnType<typeof getWeaponById>,
    dir: THREE.Vector3,
    guidedTargetId: string | null,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.ownerId = owner.id;
    slot.team = owner.team;
    slot.weaponName = weapon.name;
    const gunMult = this.opts.modeId === 'gun-game' && owner.isPlayer ? 1 + (this.gunTier - 1) * 0.14 : 1;
    slot.damage = weapon.damage * gunMult;
    slot.color.set(weapon.color);
    slot.pos.copy(owner.pos).addScaledVector(dir, owner.isBoss ? 28 : 14);
    slot.vel.copy(dir).multiplyScalar(weapon.speed);
    slot.life = 0;
    slot.maxLife = 2.6;
    slot.guidedTargetId = weapon.id === 'garudastra' || weapon.id === 'indrastra' ? guidedTargetId : null;
    slot.isFrost = weapon.id === 'chandrastra';
    slot.isSerpent = weapon.id === 'nagastra';
    slot.size = weapon.slot === 'special' ? 1.85 : weapon.slot === 'secondary' ? 1.35 : 0.95;
    // Muzzle / rocket ignition flash
    if (weapon.slot !== 'primary' || owner.isPlayer) {
      this.spawnBurst(slot.pos, new THREE.Color(weapon.color).getHex(), weapon.slot === 'primary' ? 2 : 5, 22);
    }
  }

  private spawnDebris(pos: THREE.Vector3, count: number, speed: number, fiery = true): void {
    let spawned = 0;
    for (const d of this.debris) {
      if (d.active) continue;
      d.active = true;
      d.age = 0;
      d.life = 1.4 + Math.random() * 1.1;
      d.pos.copy(pos);
      d.vel.set((Math.random() - 0.5) * 2, 0.35 + Math.random() * 1.2, (Math.random() - 0.5) * 2)
        .normalize()
        .multiplyScalar(speed * (0.45 + Math.random() * 0.75));
      d.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      d.size = 1.0 + Math.random() * 1.8;
      d.color.setHex(fiery && Math.random() > 0.45 ? 0xf97316 : 0x334155);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  private spawnBurst(pos: THREE.Vector3, hex: number, count: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.life = 0.45 + Math.random() * 0.55;
      p.pos.copy(pos);
      p.vel.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.8));
      p.color.setHex(hex);
      p.size = 1.4 + Math.random() * 2.2;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  private spawnShockwave(pos: THREE.Vector3, hex: number, maxScale: number, maxAge: number): void {
    const geo = new THREE.RingGeometry(0.75, 1.0, 28);
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(this.camera.position);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, age: 0, maxAge, maxScale });
  }

  private applyDamageToCombatant(
    target: CombatantEntity,
    rawDamage: number,
    attacker: CombatantEntity | undefined,
    weaponName: string,
    isFrost = false,
  ): void {
    if (!target.alive || target.spawnProtectTimer > 0) return;
    if (attacker && attacker.ffaGroup === target.ffaGroup) return;

    let dmg = rawDamage;
    if (target.shieldActiveTimer > 0) dmg *= 0.25;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp = Math.max(0, target.hp - dmg);
    if (isFrost) target.slowTimer = 3.2;

    if (attacker) {
      attacker.damageDealt += Math.round(rawDamage);
      target.lastHitBy = attacker.id;
      target.lastHitTime = this.simTime;
      if (attacker.isPlayer) {
        this.hitMarkerAlpha = 1.0;
        this.hitMarkerKill = target.hp <= 0;
        this.playTone(980, 680, 0.06, 0.05, 'sine');
      } else if (target.isPlayer) {
        this.damageFlashAlpha = 1.0;
        this.cameraShake = Math.max(this.cameraShake, 0.35);
        _fwd.set(0, 0, -1).applyQuaternion(target.quat).normalize();
        _right.set(1, 0, 0).applyQuaternion(target.quat).normalize();
        _toTarget.subVectors(attacker.pos, target.pos).normalize();
        this.lastDamageAngleDeg = Math.atan2(_toTarget.dot(_right), _toTarget.dot(_fwd)) * (180 / Math.PI);
      }
    }

    this.spawnBurst(target.pos, target.shield > 0 ? 0x43e99a : 0xffb341, 10, 38);

    if (target.hp <= 0) {
      const mode = this.opts.modeId;
      const singleLife = mode === 'battle-royale' || mode === 'snd' || mode === 'last-squadron';
      target.alive = false;
      target.deaths += 1;
      target.respawnTimer = singleLife ? 9999 : 4.5;
      target.aiState = 'eliminated';
      target.mesh.group.visible = false;

      // Multi-stage AAA explosion: fireball shader + shockwave + dynamic PointLight + black smoke + metal debris
      const redFlash = this.fullSettings?.accessibility.reducedMotion ?? false;
      this.explosions.trigger(target.pos, target.isBoss ? 58 : 30, redFlash);
      this.spawnShockwave(target.pos, target.team === 'garuda' ? 0x55e6ff : 0xff7b29, target.isBoss ? 190 : 88, 0.72);
      this.spawnShockwave(target.pos, 0xffe49a, target.isBoss ? 120 : 52, 0.45);
      this.spawnBurst(target.pos, 0xff7b29, 26, 78);
      this.spawnBurst(target.pos, 0x282d36, 18, 42);
      this.spawnDebris(target.pos, target.isBoss ? 36 : 16, 68, true);
      if (this.arenaGroundY(target.pos.x, target.pos.z) <= 2 && target.pos.y < 140) {
        this.spawnBurst(new THREE.Vector3(target.pos.x, 4, target.pos.z), 0xeaf8ff, 22, 65);
      }
      this.playTone(150, 48, 0.38, 0.15, 'sawtooth');

      if (this.ctfCarrierId === target.id && this.ctfFlagMesh) {
        this.ctfCarrierId = null;
        this.ctfFlagMesh.position.copy(target.pos);
        this.ctfFlagMesh.visible = true;
      }

      if (attacker) {
        attacker.kills += 1;
        if (attacker.isPlayer) {
          this.playerStreak += 1;
          if (mode === 'gun-game') this.gunTier = Math.min(10, this.gunTier + 1);
          const streakNames = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUADRA KILL', 'ACE UNSTOPPABLE!'];
          this.streakBanner = streakNames[Math.min(5, this.playerStreak)] || `${this.playerStreak}X STREAK!`;
          if (this.streakBanner) this.streakBannerTimer = 2.6;
        }
        if (mode === 'tdm' || mode === 'ffa' || mode === 'gun-game' || mode === 'wingman-2v2' || mode === 'squadron-4v4' || mode === 'warfare-8v8' || mode === 'jivana' || mode === 'training' || mode === 'testing') {
          if (attacker.isPlayer || attacker.team === 'garuda') this.garudaScore += 1;
          else this.vajraScore += 1;
        } else if (mode === 'battle-royale' && attacker.isPlayer) {
          this.garudaScore += 1;
        } else if (mode === 'duel') {
          if (attacker.team === 'garuda') this.garudaScore += 1;
          else this.vajraScore += 1;
          this.roundNumber += 1;
          this.roundResetTimer = 1.8;
          this.modeBanner = `ROUND ${Math.min(5, this.roundNumber - 1)} TO ${attacker.callsign}`;
          this.modeBannerTimer = 2.2;
        } else if (mode === 'boss-battle' && target.isBoss) {
          this.garudaScore = this.victoryScore;
        } else if (mode === 'vip-escort' && target.isVip) {
          this.vajraScore = this.victoryScore;
        }

        this.killFeed.unshift({
          id: this.killFeedSeq++,
          killer: attacker.callsign,
          killerTeam: attacker.team,
          victim: target.callsign,
          weapon: weaponName,
          timestamp: this.simTime,
        });
        if (this.killFeed.length > 5) this.killFeed.pop();
      }

      if (target.isPlayer) {
        this.playerStreak = 0;
        this.cameraShake = 0.72;
        if (singleLife) {
          this.matchState = 'DEFEAT';
          return;
        }
        this.matchState = 'RESPAWNING';
      }

      if (mode === 'battle-royale') {
        const player = this.combatants.find((c) => c.isPlayer);
        const enemiesAlive = this.combatants.filter((c) => c.alive && player && c.ffaGroup !== player.ffaGroup).length;
        if (enemiesAlive === 0 && player?.alive) {
          this.matchState = 'VICTORY';
        }
      } else if (mode === 'snd' || mode === 'last-squadron') {
        const garudaAlive = this.combatants.filter((c) => c.team === 'garuda' && c.alive).length;
        const vajraAlive = this.combatants.filter((c) => c.team === 'vajra' && c.alive).length;
        if (vajraAlive === 0) this.matchState = 'VICTORY';
        else if (garudaAlive === 0) this.matchState = 'DEFEAT';
      } else if (this.garudaScore >= this.victoryScore) {
        this.matchState = 'VICTORY';
      } else if (this.vajraScore >= this.victoryScore) {
        this.matchState = 'DEFEAT';
      }
    }
  }

  private applyDamageToStructure(st: DestructibleStructure, damage: number): void {
    if (st.stage === 'DESTROYED') return;
    st.hp = Math.max(0, st.hp - damage);
    const ratio = st.hp / st.maxHp;

    const prevStage = st.stage;
    if (ratio <= 0) st.stage = 'DESTROYED';
    else if (ratio < 0.25) st.stage = 'PARTIALLY_COLLAPSED';
    else if (ratio < 0.55) st.stage = 'CRACKED';
    else if (ratio < 0.85) st.stage = 'DAMAGED';

    const crackMat = st.crackMesh.material as THREE.MeshBasicMaterial;
    if (st.stage === 'DAMAGED') crackMat.opacity = 0.25;
    if (st.stage === 'CRACKED') crackMat.opacity = 0.52;
    if (st.stage === 'PARTIALLY_COLLAPSED') {
      st.bodyMesh.scale.y = 0.55;
      st.bodyMesh.position.y = st.originalHeight * 0.275;
      st.crackMesh.scale.y = 0.55;
      st.crackMesh.position.y = st.originalHeight * 0.275;
      crackMat.opacity = 0.78;
      this.spawnDebris(st.pos, 10, 42, true);
    }
    if (st.stage === 'DESTROYED') {
      st.bodyMesh.scale.y = 0.14;
      st.bodyMesh.position.y = st.originalHeight * 0.07;
      crackMat.opacity = 0;
      st.baseMat.color.setHex(0x1e293b);
      st.baseMat.emissiveIntensity = 0;
      this.garudaScore = Math.min(this.victoryScore, this.garudaScore + 1);
      this.explosions.trigger(st.pos, 46, this.fullSettings?.accessibility.reducedMotion ?? false);
      this.spawnShockwave(st.pos, 0xff9933, 145, 0.85);
      this.spawnBurst(st.pos, 0x94a3b8, 38, 92);
      this.spawnBurst(st.pos, 0xffb341, 24, 68);
      this.spawnDebris(st.pos, 24, 72, true);
      if ((this.opts.modeId === 'base-assault' || this.opts.modeId === 'snd') && this.structures.every((s) => s.stage === 'DESTROYED')) {
        this.matchState = 'VICTORY';
      } else if (this.garudaScore >= this.victoryScore) {
        this.matchState = 'VICTORY';
      }
    } else if (st.stage !== prevStage) {
      this.spawnBurst(st.pos, 0xcbd5e1, 16, 48);
    }
  }

  private respawnCombatant(c: CombatantEntity): void {
    const z = c.team === 'garuda' ? 880 : -880;
    const x = (Math.random() - 0.5) * 650;
    const safeY = Math.max(290 + Math.random() * 80, Math.max(0, this.arenaGroundY(x, z)) + 145);
    c.pos.set(x, safeY, z);
    c.quat.setFromEuler(new THREE.Euler(0, c.team === 'garuda' ? 0 : Math.PI, 0, 'YXZ'));
    c.hp = c.maxHp;
    c.shield = c.maxShield;
    c.energy = 100;
    c.alive = true;
    c.spawnProtectTimer = 3.0;
    c.slowTimer = 0;
    c.mesh.group.visible = true;
    c.aiState = 'patrol';
    if (c.isPlayer) {
      this.cameraCutPending = true;
    }
    if (c.isPlayer && this.matchState === 'RESPAWNING') {
      this.matchState = 'IN_PROGRESS';
    }
  }

  private updatePlayer(p: CombatantEntity, dt: number): void {
    if (!p.alive) return;
    const bankInput =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.touchBank;
    const pitchInput =
      (this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('ArrowDown') ? 1 : 0) +
      this.touchPitch;
    const thrDelta =
      (this.keys.has('KeyW') ? 1 : 0) -
      (this.keys.has('KeyS') ? 1 : 0);
    const boosting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoost;

    p.throttle = THREE.MathUtils.clamp(p.throttle + thrDelta * 0.65 * dt, 0.25, 1.0);
    const slowMult = p.slowTimer > 0 ? 0.65 : 1.0;
    const targetSpeed = (82 + p.throttle * 120 + (boosting ? 95 : 0)) * slowMult;
    p.speed = THREE.MathUtils.lerp(p.speed, targetSpeed, Math.min(1, dt * 3.5));

    _euler.setFromQuaternion(p.quat, 'YXZ');
    const rollRate = -THREE.MathUtils.clamp(bankInput, -1, 1) * 2.25;
    const pitchRate = THREE.MathUtils.clamp(pitchInput, -1, 1) * 1.45;
    const autoLevel = Math.abs(bankInput) < 0.05 ? -_euler.z * 0.75 : 0;
    const bankYaw = Math.sin(_euler.z) * 0.62;

    _incQuat.setFromEuler(_euler.set(pitchRate * dt, -bankYaw * dt, (rollRate + autoLevel) * dt, 'YXZ'));
    p.quat.multiply(_incQuat).normalize();

    _fwd.set(0, 0, -1).applyQuaternion(p.quat).normalize();
    p.pos.addScaledVector(_fwd, p.speed * dt);

    // Terrain & arena safety boundaries
    const dCenter = Math.hypot(p.pos.x, p.pos.z);
    if (dCenter > ARENA_RADIUS - 60) {
      const pull = (dCenter - (ARENA_RADIUS - 60)) * 0.15;
      p.pos.x -= (p.pos.x / dCenter) * pull;
      p.pos.z -= (p.pos.z / dCenter) * pull;
    }
    const gFloor = Math.max(0, this.arenaGroundY(p.pos.x, p.pos.z)) + 28;
    p.pos.y = THREE.MathUtils.clamp(p.pos.y, gFloor, 1280);

    if ((this.keys.has('Space') || this.firingPrimaryHeld) && this.cooldowns.primary <= 0) {
      this.triggerAbility('primary');
    }

    p.mesh.group.position.copy(p.pos);
    p.mesh.group.quaternion.copy(p.quat);
    const abLevel = boosting ? 1 : p.throttle > 0.85 ? 0.35 : 0;
    const mach = (p.speed * 3.6) / 1225;
    p.mesh.updateVisuals(this.simTime, p.throttle, boosting, bankInput, pitchInput, 0, 1, false, {
      afterburnerLevel: abLevel,
      transonicIntensity: THREE.MathUtils.clamp((mach - 0.82) * 3.0, 0, 1),
      heatDistortion: this.fullSettings?.graphics.heatDistortion ?? true,
      exhaustQuality: this.fullSettings?.graphics.exhaustQuality ?? 'high',
      speedMs: p.speed,
    });

    // Damage engine smoke & spark emission when HP is critical
    if (p.hp < p.maxHp * 0.45 && Math.random() < 0.38) {
      this.spawnBurst(p.pos, Math.random() < 0.25 ? 0xff7b29 : 0x262b34, 1, 14);
    }

    // World-space wingtip vapor ribbon & peripheral afterburner streaks
    const gfx = this.fullSettings?.graphics;
    const vaporOn = gfx?.vaporEffects ?? true;
    const particlesOn = gfx?.particleEffects ?? true;
    const redMotion = this.fullSettings?.accessibility.reducedMotion ?? false;
    p.mesh.group.updateWorldMatrix(true, false);
    p.mesh.leftWingTipSocket.getWorldPosition(_leftTip);
    p.mesh.rightWingTipSocket.getWorldPosition(_rightTip);
    _jetRight.set(1, 0, 0).applyQuaternion(p.quat).normalize();
    const gEst = 1 + Math.abs(bankInput) * 2.8 + Math.abs(pitchInput) * 2.2;
    this.wingVapor.update(
      dt,
      _leftTip,
      _rightTip,
      _jetRight,
      p.speed,
      gEst,
      Math.abs(pitchInput) * 9,
      0.55,
      vaporOn && p.alive,
    );
    const agl = Math.max(0, p.pos.y - Math.max(0, gFloor - 28));
    this.speedLines.update(
      dt,
      this.camera,
      p.speed * 3.6,
      boosting ? 1 : 0,
      THREE.MathUtils.clamp(1 - agl / 120, 0, 1),
      (gfx?.speedStreaks ?? true) && particlesOn,
      redMotion,
    );
  }

  private updateBot(b: CombatantEntity, dt: number): void {
    if (!b.alive) return;
    const diff = BOT_DIFFICULTIES[this.opts.difficulty];
    b.aiTimer -= dt;
    b.fireCooldown -= dt;

    const dCenter = Math.hypot(b.pos.x, b.pos.z);
    if (dCenter > ARENA_RADIUS - 180) {
      b.aiState = 'return_to_arena';
      _desiredPos.set(0, 320, 0);
    } else if (b.hp < b.maxHp * 0.28) {
      b.aiState = 'defensive';
      _desiredPos.copy(b.patrolPoint);
    } else {
      const target = this.combatants.find((c) => c.ffaGroup !== b.ffaGroup && c.alive && c.decoyActiveTimer <= 0);
      if (target) {
        b.aiTargetId = target.id;
        b.aiState = target.pos.distanceTo(b.pos) < 850 ? 'attack' : 'pursuit';
        _desiredPos.copy(target.pos);
      } else {
        b.aiState = 'patrol';
        _desiredPos.copy(b.patrolPoint);
      }
    }

    _toTarget.subVectors(_desiredPos, b.pos);
    const dist = _toTarget.length();
    if (dist > 1) {
      _toTarget.divideScalar(dist);
      _lookMat.lookAt(b.pos, _desiredPos, _up.set(0, 1, 0));
      _targetQuat.setFromRotationMatrix(_lookMat);
      b.quat.slerp(_targetQuat, Math.min(1, dt * (1.2 + diff.accuracy * 1.1)));
    }

    if (b.aiTimer <= 0) {
      b.aiTimer = 3.5 + Math.random() * 2.5;
      b.patrolPoint.set((Math.random() - 0.5) * 1400, 220 + Math.random() * 260, (Math.random() - 0.5) * 1400);
    }

    const slowMult = b.slowTimer > 0 ? 0.65 : 1.0;
    b.speed = THREE.MathUtils.lerp(b.speed, diff.cruiseSpeed * slowMult, Math.min(1, dt * 2.0));
    _fwd.set(0, 0, -1).applyQuaternion(b.quat).normalize();
    b.pos.addScaledVector(_fwd, b.speed * dt);
    const bFloor = Math.max(0, this.arenaGroundY(b.pos.x, b.pos.z)) + 48;
    b.pos.y = THREE.MathUtils.clamp(b.pos.y, bFloor, 1050);

    // Bot arcade firing during IN_PROGRESS only
    if (this.matchState === 'IN_PROGRESS' && b.aiState === 'attack' && b.fireCooldown <= 0 && b.aiTargetId) {
      const target = this.combatants.find((c) => c.id === b.aiTargetId && c.alive);
      if (target) {
        _toTarget.subVectors(target.pos, b.pos).normalize();
        if (_fwd.dot(_toTarget) > 0.72) {
          this.fireProjectile(b, getWeaponById(b.team === 'vajra' ? 'agneyastra' : 'vajra'), _toTarget, null);
          b.fireCooldown = diff.fireIntervalSec + Math.random() * 0.45;
        }
      }
    }

    b.mesh.group.position.copy(b.pos);
    b.mesh.group.quaternion.copy(b.quat);
    const playerRef = this.combatants.find((c) => c.isPlayer);
    const distToPlayer = playerRef ? b.pos.distanceTo(playerRef.pos) : 0;
    if (distToPlayer < 1900) {
      b.mesh.updateVisuals(this.simTime, 0.72, b.aiState === 'pursuit', 0, 0, 0, 1, false, {
        afterburnerLevel: b.aiState === 'pursuit' ? 0.55 : 0.25,
        heatDistortion: false,
        exhaustQuality: this.fullSettings?.graphics.exhaustQuality ?? 'medium',
        speedMs: b.speed,
      });
    }
    if (b.hp < b.maxHp * 0.4 && distToPlayer < 1400 && Math.random() < 0.25) {
      this.spawnBurst(b.pos, Math.random() < 0.25 ? 0xf97316 : 0x262b34, 1, 14);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = 0; i < MAX_PROJECTILES; i += 1) {
      const p = this.projectiles[i];
      if (!p.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.projInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }

      if (p.guidedTargetId) {
        const tgt = this.combatants.find((c) => c.id === p.guidedTargetId && c.alive);
        if (tgt) {
          _toTarget.subVectors(tgt.pos, p.pos).normalize();
          const spd = p.vel.length();
          p.vel.lerp(_toTarget.multiplyScalar(spd), Math.min(1, dt * 4.5));
        }
        // Rocket exhaust smoke & glow trail for guided missiles
        if (Math.random() < 0.55) {
          this.spawnBurst(p.pos, Math.random() < 0.35 ? p.color.getHex() : 0xcbd5e1, 1, 6);
        }
      }
      if (p.isSerpent) {
        p.pos.x += Math.sin(p.life * 22) * 1.4;
      }
      p.pos.addScaledVector(p.vel, dt);

      // Terrain / ocean surface splash if projectile hits water or cliffs
      const surfH = this.arenaGroundY(p.pos.x, p.pos.z);
      if (p.pos.y <= Math.max(0.5, surfH)) {
        this.spawnBurst(
          new THREE.Vector3(p.pos.x, Math.max(2, surfH + 1), p.pos.z),
          surfH < 1.5 ? 0xeaf8ff : 0xf97316,
          6,
          36,
        );
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.projInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      // Hit checks vs rival aircraft
      const owner = this.combatants.find((c) => c.id === p.ownerId);
      let hit = false;
      for (const c of this.combatants) {
        if (!c.alive || (owner ? c.ffaGroup === owner.ffaGroup : c.team === p.team)) continue;
        const hitRad = c.isBoss ? 64 : c.isVip ? 42 : 32;
        if (c.pos.distanceToSquared(p.pos) < hitRad * hitRad) {
          this.applyDamageToCombatant(c, p.damage, owner, p.weaponName, p.isFrost);
          hit = true;
          break;
        }
      }
      if (!hit) {
        // Hit checks vs destructible simulation structures
        for (const st of this.structures) {
          if (st.stage === 'DESTROYED') continue;
          if (st.pos.distanceToSquared(p.pos) < (st.radius + 14) ** 2) {
            this.applyDamageToStructure(st, p.damage);
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.projInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      _dummy.position.copy(p.pos);
      _dummy.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z);
      _dummy.scale.setScalar(p.size);
      _dummy.updateMatrix();
      this.projInst.setMatrixAt(i, _dummy.matrix);
      this.projInst.setColorAt(i, p.color);
    }
    this.projInst.instanceMatrix.needsUpdate = true;
    if (this.projInst.instanceColor) this.projInst.instanceColor.needsUpdate = true;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.particles[i];
      if (!p.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.exp(-dt * 2.2));
      const t = p.age / p.life;
      _dummy.position.copy(p.pos);
      _dummy.scale.setScalar(Math.max(0.01, p.size * (1 - t * 0.78)));
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
      this.particleInst.setColorAt(i, _tmpCol.copy(p.color));
    }
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;

    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      const d = this.debris[i];
      if (!d.active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        continue;
      }
      d.vel.y -= 34 * dt;
      d.pos.addScaledVector(d.vel, dt);
      d.rot.x += d.angVel.x * dt;
      d.rot.y += d.angVel.y * dt;
      d.rot.z += d.angVel.z * dt;
      const t = d.age / d.life;
      _dummy.position.copy(d.pos);
      _dummy.rotation.copy(d.rot);
      _dummy.scale.setScalar(Math.max(0.05, d.size * (1 - t * 0.65)));
      _dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, _dummy.matrix);
      this.debrisInst.setColorAt(i, _tmpCol.copy(d.color));
    }
    this.debrisInst.instanceMatrix.needsUpdate = true;
    if (this.debrisInst.instanceColor) this.debrisInst.instanceColor.needsUpdate = true;

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = sw.age / sw.maxAge;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        sw.mesh.scale.setScalar(1 + t * sw.maxScale);
        sw.mesh.lookAt(this.camera.position);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      }
    }
  }

  private updateCamera(dt: number): void {
    const player = this.combatants.find((c) => c.isPlayer);
    if (!player) return;

    _fwd.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    _up.set(0, 1, 0).applyQuaternion(player.quat).normalize();
    _right.set(1, 0, 0).applyQuaternion(player.quat).normalize();

    const boosting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoost;
    if (boosting !== this.prevBoostState) {
      this.prevBoostState = boosting;
    }
    const speedFactor = THREE.MathUtils.clamp((player.speed * 3.6 - 350) / 700, 0, 1);
    const targetFov = 64 + speedFactor * 5.5 + (boosting ? 8.5 : 0);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 6.5));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.04) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // 20-30% wingspan screen framing with jet positioned slightly below reticle
    const dist = player.alive ? (boosting ? 26.5 : 24.0) : 52;
    _camPos.copy(player.pos).addScaledVector(_fwd, -dist).addScaledVector(_up, 5.2);
    const groundCam = Math.max(0, this.arenaGroundY(_camPos.x, _camPos.z)) + 6.0;
    if (_camPos.y < groundCam) _camPos.y = groundCam;

    const vib = (speedFactor * 0.14 + (boosting ? 0.22 : 0)) * (this.fullSettings?.camera.shakeIntensity ?? 0.5);
    if (vib > 0.01 && !(this.fullSettings?.accessibility.reducedMotion ?? false)) {
      _camPos.x += Math.sin(this.simTime * 42) * vib * 0.35;
      _camPos.y += Math.cos(this.simTime * 37) * vib * 0.35;
    }
    if (this.cameraShake > 0.01) {
      _camPos.x += (Math.sin(this.simTime * 57) * this.cameraShake) * 2.0;
      _camPos.y += (Math.cos(this.simTime * 49) * this.cameraShake) * 2.0;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    }

    _prevCamPos.copy(this.camera.position);
    if (this.cameraCutPending) {
      this.camera.position.copy(_camPos);
      this.cameraCutPending = false;
    } else {
      this.camera.position.lerp(_camPos, Math.min(1, dt * 8.5));
    }
    _camLook.copy(player.pos).addScaledVector(_fwd, 95).addScaledVector(_up, 2.2);
    this.camera.lookAt(_camLook);
  }

  private readonly loop = (now: number) => {
    if (this.disposed) return;

    const fpsLimit = this.fullSettings?.graphics.fpsLimit ?? 60;
    if (fpsLimit > 0 && fpsLimit < 120) {
      const minStepMs = 1000 / fpsLimit - 1.5;
      if (now - this.lastFrameRenderMs < minStepMs) {
        this.rafId = requestAnimationFrame(this.loop);
        return;
      }
    }
    this.lastFrameRenderMs = now;

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.frameCounter += 1;

    this.fpsSamples += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    const gSet = this.fullSettings?.graphics;
    const dynRes = gSet?.dynamicResolution ?? true;
    const targetFps = gSet?.preset === 'low' ? 30 : 60;
    if (this.perf.sample(rawDt, targetFps, dynRes)) {
      this.resize();
    }

    const player = this.combatants.find((c) => c.isPlayer) ?? this.combatants[0];
    const pal = LIGHTING_PALETTES[this.anchor.tod] ?? LIGHTING_PALETTES['golden-hour'];
    const pTier = this.perf.qualityTier;
    const isLow = gSet?.preset === 'low' || gSet?.preset === 'battery-saver' || pTier === 0;
    const isHighPlus =
      !isLow &&
      gSet?.preset !== 'medium' &&
      gSet?.preset !== 'smooth';

    if (!this.paused) {
      this.simTime += rawDt;
      this.hitMarkerAlpha = Math.max(0, this.hitMarkerAlpha - rawDt * 4.5);
      this.damageFlashAlpha = Math.max(0, this.damageFlashAlpha - rawDt * 2.4);
      if (this.streakBannerTimer > 0) {
        this.streakBannerTimer -= rawDt;
        if (this.streakBannerTimer <= 0) this.streakBanner = null;
      }
      if (this.modeBannerTimer > 0) {
        this.modeBannerTimer -= rawDt;
        if (this.modeBannerTimer <= 0) this.modeBanner = null;
      }

      for (const slot of ['primary', 'secondary', 'special', 'defensive', 'ultimate'] as WeaponSlot[]) {
        this.cooldowns[slot] = Math.max(0, this.cooldowns[slot] - rawDt);
      }

      if (this.matchState === 'COUNTDOWN') {
        this.countdownSec -= rawDt;
        if (this.countdownSec <= 0) {
          this.matchState = 'IN_PROGRESS';
        }
      } else if (this.matchState === 'IN_PROGRESS' || this.matchState === 'RESPAWNING' || this.matchState === 'OVERTIME') {
        this.remainingSec = Math.max(0, this.remainingSec - rawDt);
        this.updateModeMechanics(rawDt);
      }
      if (
        this.remainingSec <= 0 &&
        (this.matchState === 'IN_PROGRESS' || this.matchState === 'RESPAWNING' || this.matchState === 'OVERTIME')
      ) {
        this.matchState = this.garudaScore >= this.vajraScore ? 'VICTORY' : 'DEFEAT';
      }

      for (const c of this.combatants) {
        c.energy = Math.min(100, c.energy + rawDt * 14);
        c.spawnProtectTimer = Math.max(0, c.spawnProtectTimer - rawDt);
        c.shieldActiveTimer = Math.max(0, c.shieldActiveTimer - rawDt);
        c.decoyActiveTimer = Math.max(0, c.decoyActiveTimer - rawDt);
        c.slowTimer = Math.max(0, c.slowTimer - rawDt);
        const shieldMat = c.shieldMesh.material as THREE.MeshBasicMaterial;
        shieldMat.opacity =
          c.shieldActiveTimer > 0
            ? 0.24 + 0.08 * Math.sin(this.simTime * 12)
            : c.spawnProtectTimer > 0
              ? 0.11 + 0.04 * Math.sin(this.simTime * 10)
              : 0;

        if (!c.alive) {
          c.respawnTimer -= rawDt;
          if (c.respawnTimer <= 0) {
            this.respawnCombatant(c);
          }
          continue;
        }

        if (c.isPlayer) this.updatePlayer(c, rawDt);
        else this.updateBot(c, rawDt);
      }

      this.updateProjectiles(rawDt);
      this.updateParticles(rawDt);
      this.explosions.update(rawDt);
      this.flares.update(rawDt, gSet?.particleEffects ?? true);
      this.updateCamera(rawDt);

      // Update incoming lock/missile proximity flag
      let incoming = false;
      if (player && player.alive) {
        for (const pr of this.projectiles) {
          if (pr.active && pr.guidedTargetId === player.id && pr.pos.distanceToSquared(player.pos) < 1200 * 1200) {
            incoming = true;
            break;
          }
        }
      }
      this.missileIncoming = incoming;

      // Update synchronized AAA open-world scenery layers
      const vegDensity = this.isMobileDevice
        ? Math.min(gSet?.vegetationDensity ?? 0.4, 0.4)
        : (gSet?.vegetationDensity ?? 0.85);
      this.world.update(this.simTime, !isLow, isLow, pal.isNight ? 0.15 : 0.0, vegDensity);
      const volClouds = (gSet?.cloudQuality ?? 'volumetric') === 'volumetric' && !isLow;
      const worldJetPos = player
        ? _desiredPos.set(player.pos.x + this.anchor.x, player.pos.y, player.pos.z + this.anchor.z)
        : _desiredPos.set(this.anchor.x, 300, this.anchor.z);
      const raySlab = volClouds && !this.isMobileDevice && (gSet?.preset === 'ultra' || gSet?.preset === 'ultra-hd' || gSet?.preset === 'cinematic');
      this.clouds.update(rawDt, this.simTime, worldJetPos, this.sunDir, this.sunColor, this.hemiLight.color, volClouds, 0.55, 1.0, raySlab);

      const cloudShadowStrength = volClouds && (gSet?.cloudShadows ?? true) ? 0.55 : 0.0;
      this.world.setCloudShadowParams(this.clouds.windOffsetX, this.clouds.windOffsetZ, cloudShadowStrength);

      if (this.anchor.hasOcean) {
        this.ocean.setShipWakes(this.transportNetwork.activeShips);
        this.ocean.update(
          this.simTime,
          this.sunDir,
          this.sunColor,
          this.horizonColor,
          this.zenithColor,
          (gSet?.waterQuality ?? 'spectrum') === 'spectrum' && !isLow,
          isHighPlus && (gSet?.reflectionQuality ?? 'high') !== 'off',
          0.35,
          0.0,
          this.clouds.windOffsetX,
          this.clouds.windOffsetZ,
          cloudShadowStrength,
        );
      }

      if (this.frameCounter % 2 === 0 || !this.isMobileDevice) {
        this.transportNetwork.update(rawDt, !isLow, pal.isNight);
        this.proceduralCities.update(!isLow, pal.isNight);
        this.landmarks.update(
          rawDt,
          this.simTime,
          -1,
          false,
          !isLow,
          false,
          pal.isNight,
          false,
          null,
          null,
          'clear',
          0.35,
          worldJetPos,
          false,
        );
      }
    }

    // Update sky dome, shadow frustum & post pipeline
    const altM = player ? player.pos.y : 300;
    const cloudVeil = this.clouds.cloudImmersion ?? 0;
    const baseVis = gSet?.drawDistance ?? 38000;
    const fogFar = THREE.MathUtils.lerp(baseVis, 3800, cloudVeil * 0.72);
    const fogNear = THREE.MathUtils.lerp(3200, 320, cloudVeil * 0.8);
    this.scene.fog = new THREE.Fog(this.horizonColor.getHex(), fogNear, Math.max(fogNear + 1200, fogFar));
    this.atmosphere.update(
      this.camera.position,
      altM,
      gSet?.atmosphericScattering ?? true,
      this.zenithColor,
      this.horizonColor,
      this.sunColor,
      this.sunDir,
      pal.mieStrength,
      pal.starVisibility,
    );

    if (player) {
      const gY = Math.max(0, this.arenaGroundY(player.pos.x, player.pos.z));
      this.shadowManager.update(
        player.pos,
        this.sunDir,
        pal.sunIntensity,
        this.sunColor,
        gY,
        Math.max(0, player.pos.y - gY),
      );
    }

    _sunWorld.copy(this.camera.position).addScaledVector(this.sunDir, 38000);
    _lightTmp.copy(this.sunColor);
    const boosting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoost;
    this.post.update(this.simTime, this.camera, player ? player.mesh.group : this.worldGroup, _sunWorld, _lightTmp, {
      dt: rawDt,
      paused: this.paused,
      reducedMotion: this.fullSettings?.accessibility.reducedMotion ?? false,
      usePost: !isLow,
      bloomEnabled:
        (gSet?.bloom ?? true) &&
        !this.isMobileDevice &&
        (gSet?.preset === 'high' || gSet?.preset === 'ultra' || gSet?.preset === 'ultra-hd' || gSet?.preset === 'cinematic' || pTier >= 3) &&
        this.fps >= 38,
      bloomStrength: 0.22,
      godRays:
        (gSet?.sunShafts ?? false) &&
        !this.isMobileDevice &&
        (gSet?.preset === 'high' || gSet?.preset === 'ultra' || gSet?.preset === 'ultra-hd' || gSet?.preset === 'cinematic') &&
        pTier >= 3,
      anamorphic:
        (gSet?.lensFlare ?? false) &&
        !this.isMobileDevice &&
        (gSet?.preset === 'ultra' || gSet?.preset === 'ultra-hd' || gSet?.preset === 'cinematic') &&
        pTier >= 3,
      ssr: false,
      cloudImmersion: cloudVeil,
      sunOcclusion: this.clouds.sunOcclusion ?? 0,
      antiAliasing: gSet?.antiAliasing ?? true,
      motionBlurEnabled: (gSet?.motionBlur ?? true) && !isLow && !this.isMobileDevice,
      motionBlurQuality: gSet?.motionBlurQuality ?? 'medium',
      motionBlurIntensity: (gSet?.motionBlurIntensity ?? 0.5) * 0.75,
      peripheralBlur: gSet?.peripheralBlur ?? true,
      cameraMotionBlur: gSet?.cameraMotionBlur ?? true,
      speedKmh: player ? player.speed * 3.6 : 500,
      afterburnerLevel: boosting ? 1 : 0,
      accelMs2: 0,
      isCockpit: false,
      cameraCut: false,
      chromaticAberration: gSet?.chromaticAberration ?? false,
      colorGrading: gSet?.colorGrading ?? true,
      visualFilter: gSet?.visualFilter ?? 'original',
      colorCorrection: gSet?.colorCorrection,
    });
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera);

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateModeMechanics(dt: number): void {
    const mode = this.opts.modeId;

    // 1v1 Dogfight Bo5 round reset
    if (mode === 'duel' && this.roundResetTimer > 0 && this.matchState !== 'VICTORY' && this.matchState !== 'DEFEAT') {
      this.roundResetTimer -= dt;
      if (this.roundResetTimer <= 0) {
        for (const c of this.combatants) {
          this.respawnCombatant(c);
        }
      }
    }

    // Air Domination (A/B/C zones) & Hardpoint (moving zone)
    if (mode === 'domination' || mode === 'hardpoint') {
      if (mode === 'hardpoint' && this.zones.length > 0) {
        this.hardpointTimer += dt;
        if (this.hardpointTimer >= 35) {
          this.hardpointTimer = 0;
          this.hardpointIdx = (this.hardpointIdx + 1) % 4;
          const pts = [
            [0, 340, 0],
            [-680, 310, -240],
            [680, 350, 220],
            [0, 380, -560],
          ];
          const [hx, hy, hz] = pts[this.hardpointIdx];
          this.zones[0].pos.set(hx, hy, hz);
          this.zones[0].ringMesh.position.copy(this.zones[0].pos);
          this.zones[0].beamMesh.position.copy(this.zones[0].pos);
          this.modeBanner = 'HARDPOINT ZONE RELOCATED';
          this.modeBannerTimer = 2.5;
        }
      }

      for (const z of this.zones) {
        z.ringMesh.rotation.y += dt * 0.7;
        let netPresence = 0;
        for (const c of this.combatants) {
          if (!c.alive) continue;
          if (c.pos.distanceTo(z.pos) <= z.radius + 35) {
            netPresence += c.team === 'garuda' ? 1 : -1;
          }
        }
        if (netPresence !== 0) {
          z.control = THREE.MathUtils.clamp(z.control + netPresence * dt * 42, -100, 100);
        }
        if (z.control >= 60) z.owner = 'garuda';
        else if (z.control <= -60) z.owner = 'vajra';
        else if (Math.abs(z.control) < 25) z.owner = 'neutral';

        z.mat.color.setHex(
          z.owner === 'garuda' ? 0x42e8ff : z.owner === 'vajra' ? 0xf97316 : 0x94a3b8,
        );
      }

      this.domTickTimer += dt;
      if (this.domTickTimer >= 1.0) {
        this.domTickTimer = 0;
        for (const z of this.zones) {
          if (z.owner === 'garuda') this.garudaScore += 2;
          else if (z.owner === 'vajra') this.vajraScore += 2;
        }
        if (this.garudaScore >= this.victoryScore) this.matchState = 'VICTORY';
        else if (this.vajraScore >= this.victoryScore) this.matchState = 'DEFEAT';
      }
    }

    // Battle Royale 32-Jet shrinking storm circle
    if (mode === 'battle-royale') {
      this.stormRadiusM = Math.max(240, this.stormRadiusM - dt * 13);
      if (this.stormMesh) {
        this.stormMesh.scale.set(this.stormRadiusM, 1, this.stormRadiusM);
      }
      for (const c of this.combatants) {
        if (!c.alive) continue;
        if (Math.hypot(c.pos.x, c.pos.z) > this.stormRadiusM) {
          c.hp = Math.max(0, c.hp - dt * 9);
          if (c.hp <= 0) {
            this.applyDamageToCombatant(c, 999, undefined, 'STORM');
          }
        }
      }
    }

    // Capture The Flag
    if (mode === 'ctf' && this.ctfFlagMesh) {
      this.ctfFlagMesh.rotation.y += dt * 2.2;
      const player = this.combatants.find((c) => c.isPlayer);
      if (!this.ctfCarrierId && player?.alive && player.pos.distanceTo(this.ctfFlagMesh.position) < 120) {
        this.ctfCarrierId = player.id;
        this.modeBanner = 'INTEL ACQUIRED · RETURN TO SOUTH BASE';
        this.modeBannerTimer = 2.8;
      } else if (this.ctfCarrierId === player?.id && player?.alive) {
        this.ctfFlagMesh.position.copy(player.pos).add(new THREE.Vector3(0, 12, 0));
        if (player.pos.z > 680) {
          this.garudaScore += 1;
          this.ctfCarrierId = null;
          this.ctfFlagMesh.position.set(0, 320, -760);
          this.modeBanner = 'INTEL CAPTURED! +1 POINT';
          this.modeBannerTimer = 2.6;
          if (this.garudaScore >= this.victoryScore) this.matchState = 'VICTORY';
        }
      }
    }

    // Air Racing
    if (mode === 'air-racing' && this.raceGates.length > 0) {
      const player = this.combatants.find((c) => c.isPlayer);
      const gate = this.raceGates[this.playerRaceIdx % this.raceGates.length];
      if (player?.alive && gate && player.pos.distanceTo(gate.pos) < 140) {
        this.playerRaceIdx += 1;
        this.garudaScore = Math.min(this.victoryScore, this.playerRaceIdx);
        this.playTone(680, 1120, 0.14, 0.08, 'sine');
        if (this.garudaScore >= this.victoryScore) this.matchState = 'VICTORY';
      }
    }

    // Survival escalating wave indicator
    if (mode === 'jivana') {
      const nextWave = 1 + Math.floor(this.garudaScore / 5);
      if (nextWave > this.survivalWave) {
        this.survivalWave = nextWave;
        this.modeBanner = `SURVIVAL WAVE ${this.survivalWave}`;
        this.modeBannerTimer = 2.8;
      }
    }
  }

  private projectTargets(player: CombatantEntity): TargetProjection[] {
    const out: TargetProjection[] = [];
    for (const c of this.combatants) {
      if (c.isPlayer || !c.alive || c.ffaGroup === player.ffaGroup) continue;
      _projVec.copy(c.pos).project(this.camera);
      const inFront = _projVec.z < 1;
      const xPct = (_projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct >= 4 && xPct <= 96 && yPct >= 8 && yPct <= 84;
      out.push({
        id: c.id,
        name: c.callsign,
        kind: 'aircraft',
        team: c.team,
        hpPct: Math.round((c.hp / c.maxHp) * 100),
        distanceM: Math.round(c.pos.distanceTo(player.pos)),
        xPct: THREE.MathUtils.clamp(inFront ? xPct : 100 - xPct, 6, 94),
        yPct: THREE.MathUtils.clamp(inFront ? yPct : 80, 12, 82),
        onScreen,
        edgeAngleDeg: Math.atan2(_projVec.y, _projVec.x) * (180 / Math.PI),
        selected: c.id === this.selectedTargetId,
      });
    }
    // Sort by selected + proximity and resolve screen-space overlaps cleanly
    out.sort((a, b) => (a.selected === b.selected ? a.distanceM - b.distanceM : a.selected ? -1 : 1));
    const minDx = this.isMobileDevice ? 14.5 : 12.0;
    const minDy = this.isMobileDevice ? 11.0 : 7.6;
    const capped = out.slice(0, 6);
    for (let i = 0; i < capped.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        const cur = capped[i];
        const prev = capped[j];
        if (Math.abs(cur.xPct - prev.xPct) < minDx && Math.abs(cur.yPct - prev.yPct) < minDy) {
          cur.yPct = THREE.MathUtils.clamp(prev.yPct - minDy, 14, 78);
          if (Math.abs(cur.yPct - prev.yPct) < minDy * 0.75) {
            cur.xPct = THREE.MathUtils.clamp(cur.xPct + (i % 2 === 0 ? minDx : -minDx), 8, 92);
          }
        }
      }
    }
    return capped;
  }

  private emitHud(): void {
    const player = this.combatants.find((c) => c.isPlayer) ?? this.combatants[0];
    if (!player) return;

    _fwd.set(0, 0, -1).applyQuaternion(player.quat);
    const headingDeg = (Math.round(Math.atan2(_fwd.x, -_fwd.z) * (180 / Math.PI)) + 360) % 360;

    const sorted = [...this.combatants].sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt);
    const mvp = sorted[0];
    const aliveCount = this.combatants.filter((c) => c.alive).length;
    const outsideStorm =
      this.opts.modeId === 'battle-royale' && Math.hypot(player.pos.x, player.pos.z) > this.stormRadiusM;

    this.onHud({
      modeId: this.opts.modeId,
      mapId: this.opts.mapId,
      difficulty: this.opts.difficulty,
      matchState: this.matchState,
      countdownSec: Math.max(0, Math.ceil(this.countdownSec)),
      remainingSec: Math.ceil(this.remainingSec),
      victoryScore: this.victoryScore,
      garudaScore: this.garudaScore,
      vajraScore: this.vajraScore,
      playerHp: Math.round(player.hp),
      playerMaxHp: player.maxHp,
      playerShield: Math.round(player.shield),
      playerMaxShield: player.maxShield,
      playerEnergy: Math.round(player.energy),
      playerSpeedKmh: Math.round(player.speed * 3.6),
      playerAltM: Math.round(player.pos.y),
      playerHeadingDeg: headingDeg,
      throttlePct: Math.round(player.throttle * 100),
      respawnSec: Math.max(0, Math.ceil(player.respawnTimer)),
      spawnProtected: player.spawnProtectTimer > 0,
      shieldActive: player.shieldActiveTimer > 0,
      decoyActive: player.decoyActiveTimer > 0,
      hitMarkerAlpha: this.hitMarkerAlpha,
      hitMarkerKill: this.hitMarkerKill,
      missileIncoming: this.missileIncoming,
      damageFlashAlpha: this.damageFlashAlpha,
      lastDamageAngleDeg: this.lastDamageAngleDeg,
      streakBanner: this.streakBanner,
      modeBanner: this.modeBanner,
      aliveCount,
      totalCombatants: this.combatants.length,
      stormRadiusM: Math.round(this.stormRadiusM),
      outsideStorm,
      roundNumber: this.roundNumber,
      gunTier: this.gunTier,
      zones: this.zones.map((z) => ({
        id: z.id,
        label: z.label,
        x: z.pos.x,
        z: z.pos.z,
        radius: z.radius,
        owner: z.owner,
        progressPct: Math.round(Math.abs(z.control)),
      })),
      radarBlips: this.combatants
        .filter((c) => c.alive)
        .slice(0, 32)
        .map((c) => ({
          id: c.id,
          x: c.pos.x,
          z: c.pos.z,
          team: c.isBoss ? 'boss' : c.isVip ? 'vip' : c.team,
          isPlayer: c.isPlayer,
        })),
      arenaRadiusM: ARENA_RADIUS,
      playerX: player.pos.x,
      playerZ: player.pos.z,
      cooldowns: { ...this.cooldowns },
      maxCooldowns: { ...this.maxCooldowns },
      structuresAlive: this.structures.filter((s) => s.stage !== 'DESTROYED').length,
      structuresTotal: this.structures.length,
      combatants: this.combatants.map((c) => ({
        id: c.id,
        name: c.name,
        callsign: c.callsign,
        team: c.team,
        isPlayer: c.isPlayer,
        hp: Math.round(c.hp),
        maxHp: c.maxHp,
        shield: Math.round(c.shield),
        maxShield: c.maxShield,
        kills: c.kills,
        deaths: c.deaths,
        assists: c.assists,
        damageDealt: c.damageDealt,
        alive: c.alive,
        aiState: c.aiState,
        respawnSec: Math.max(0, Math.ceil(c.respawnTimer)),
      })),
      targets: this.projectTargets(player),
      selectedTargetId: this.selectedTargetId,
      killFeed: [...this.killFeed],
      mvpName: mvp?.callsign ?? player.callsign,
      mvpKills: mvp?.kills ?? 0,
      fps: this.fps,
      paused: this.paused,
    });

    const info = this.renderer.info;
    (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__ = {
      frame: this.frameCounter,
      elapsed: this.simTime,
      score: this.garudaScore,
      targetScore: this.victoryScore,
      complete: this.matchState === 'VICTORY' || this.matchState === 'DEFEAT',
      player: {
        position: { x: player.pos.x, y: player.pos.y, z: player.pos.z },
        speed: player.speed,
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

  private readonly resize = () => {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const userScale = this.fullSettings?.graphics.resolutionScale ?? 1.0;
    const scale = userScale * this.perf.resolutionScale;
    const maxDpr = this.isMobileDevice ? Math.min(1.4, scale * 1.15) : Math.min(1.75, scale * 1.35);
    resizeRenderer(this.renderer, this.camera, Math.max(0.65, maxDpr));
    this.post.resize(w, h, Math.min(window.devicePixelRatio || 1, Math.max(0.65, maxDpr)));
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    for (const c of this.combatants) {
      c.mesh.dispose();
    }
    this.world.dispose();
    this.ocean.dispose();
    this.clouds.dispose();
    this.landmarks.dispose();
    this.proceduralCities.dispose();
    this.transportNetwork.dispose();
    this.wingVapor.dispose();
    this.speedLines.dispose();
    this.explosions.dispose();
    this.flares.dispose();
    this.atmosphere.dispose();
    this.shadowManager.dispose();
    this.post.dispose();
    this.envMapTex?.dispose();
    this.projInst.geometry.dispose();
    (this.projInst.material as THREE.Material).dispose();
    this.particleInst.geometry.dispose();
    (this.particleInst.material as THREE.Material).dispose();
    this.debrisInst.geometry.dispose();
    (this.debrisInst.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.audioCtx) void this.audioCtx.close().catch(() => {});
  }
}
