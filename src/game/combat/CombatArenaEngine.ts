import * as THREE from 'three';
import { ProceduralAircraft } from '../aircraft/AircraftBuilder';
import {
  ARENA_MAPS,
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
  isPlayer: boolean;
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
const MAX_PARTICLES = 260;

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

export interface CombatEngineOptions {
  modeId: CombatModeId;
  mapId: ArenaMapId;
  difficulty: BotDifficultyId;
  loadout: WeaponLoadout;
  aircraftId: string;
  playerCallsign: string;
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
  private readonly shockwaves: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }> = [];
  private readonly worldGroup = new THREE.Group();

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

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 1, 6500);
    this.scene.add(this.worldGroup);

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

    this.buildEnvironment();
    this.buildStructures();
    this.buildCombatants();
    this.bindEvents();
    this.resize();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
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
    const map = ARENA_MAPS.find((m) => m.id === this.opts.mapId) ?? ARENA_MAPS[0];
    this.scene.fog = new THREE.FogExp2(map.fogColor, 0.00028);

    const skyGeo = new THREE.SphereGeometry(5200, 28, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(map.skyTop) },
        uMid: { value: new THREE.Color(map.skyMid) },
        uHoriz: { value: new THREE.Color(map.skyHorizon) },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHoriz; varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uHoriz, uMid, smoothstep(0.49, 0.65, h));
          col = mix(col, uTop, smoothstep(0.64, 0.92, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.worldGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35);
    const sun = new THREE.DirectionalLight(map.sunColor, 2.5);
    sun.position.set(1400, 1100, -1200);
    this.worldGroup.add(hemi, sun);

    // Arena ground / ocean floor
    const groundGeo = new THREE.PlaneGeometry(9200, 9200, 48, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const gPos = groundGeo.attributes.position;
    for (let i = 0; i < gPos.count; i += 1) {
      const x = gPos.getX(i);
      const z = gPos.getZ(i);
      const dist = Math.hypot(x, z);
      const outerRim = Math.max(0, (dist - 1550) * 0.14);
      const hill = (Math.sin(x * 0.0022) * Math.cos(z * 0.0024) + 0.5 * Math.sin((x + z) * 0.0014)) * (dist > 700 ? 110 : 12);
      gPos.setY(i, map.hasWater && dist > 1100 ? -24 + outerRim * 0.7 : Math.max(-10, hill + outerRim));
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({
      color: map.groundColor,
      roughness: 0.92,
      metalness: 0.04,
    });
    this.worldGroup.add(new THREE.Mesh(groundGeo, groundMat));

    if (map.hasWater) {
      const waterGeo = new THREE.PlaneGeometry(9600, 9600);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshStandardMaterial({
        color: map.waterColor,
        roughness: 0.22,
        metalness: 0.72,
        transparent: true,
        opacity: 0.9,
      });
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.position.y = -4;
      this.worldGroup.add(water);
    }

    // Soft floating volumetric-style cloud banks
    const cloudGeo = new THREE.SphereGeometry(95, 10, 8);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.98,
      metalness: 0.0,
      transparent: true,
      opacity: 0.52,
    });
    for (let i = 0; i < 28; i += 1) {
      const ang = (i / 28) * Math.PI * 2;
      const rad = 520 + (i % 5) * 390;
      const c = new THREE.Mesh(cloudGeo, cloudMat);
      c.position.set(Math.cos(ang) * rad, 340 + (i % 4) * 145, Math.sin(ang) * rad);
      c.scale.set(2.2 + (i % 3) * 0.9, 0.55 + (i % 2) * 0.25, 1.8 + (i % 4) * 0.5);
      this.worldGroup.add(c);
    }

    // Arena boundary ring
    const ringGeo = new THREE.RingGeometry(ARENA_RADIUS - 12, ARENA_RADIUS + 12, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x55e6ff,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 8;
    this.worldGroup.add(ring);
  }

  private buildStructures(): void {
    const layout: Array<{ kind: DestructibleStructure['kind']; name: string; x: number; z: number; w: number; h: number; d: number; hp: number }> = [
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
      const group = new THREE.Group();
      group.position.set(def.x, 0, def.z);

      const baseMat = new THREE.MeshStandardMaterial({
        color: def.kind === 'generator' ? 0x22d3ee : def.kind === 'tower' ? 0x475569 : 0x334155,
        emissive: def.kind === 'generator' ? 0x0891b2 : 0x000000,
        emissiveIntensity: def.kind === 'generator' ? 0.65 : 0,
        roughness: 0.55,
        metalness: 0.45,
      });
      const bodyGeo = new THREE.BoxGeometry(def.w, def.h, def.d);
      const bodyMesh = new THREE.Mesh(bodyGeo, baseMat);
      bodyMesh.position.y = def.h * 0.5;
      group.add(bodyMesh);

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
        pos: new THREE.Vector3(def.x, def.h * 0.5, def.z),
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

    const shieldGeo = new THREE.SphereGeometry(9.5, 16, 12);
    const spawnTeam = (team: TeamId, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const isPlayer = team === 'garuda' && i === 0;
        const botInfo = team === 'garuda'
          ? GARUDA_BOT_NAMES[Math.max(0, i - 1) % GARUDA_BOT_NAMES.length]
          : VAJRA_BOT_NAMES[i % VAJRA_BOT_NAMES.length];

        const mesh = new ProceduralAircraft(isPlayer ? this.opts.aircraftId : 'vayu-mk1', false);
        mesh.setLivery(team === 'garuda' ? 'royal-blue' : 'crimson-thunder');
        mesh.group.scale.setScalar(1.35);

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

        const z = team === 'garuda' ? 880 : -880;
        const x = (i - (count - 1) / 2) * 145;
        const y = 260 + (i % 2) * 45;
        const pos = new THREE.Vector3(x, y, z);
        const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, team === 'garuda' ? 0 : Math.PI, 0, 'YXZ'));

        mesh.group.position.copy(pos);
        mesh.group.quaternion.copy(quat);
        this.scene.add(mesh.group);

        this.combatants.push({
          id: isPlayer ? 'player' : `${team}-bot-${i}`,
          name: isPlayer ? this.opts.playerCallsign : botInfo.name,
          callsign: isPlayer ? this.opts.playerCallsign : botInfo.callsign,
          team,
          isPlayer,
          mesh,
          shieldMesh,
          pos,
          quat,
          speed: isPlayer ? 132 : diff.cruiseSpeed,
          throttle: 0.68,
          hp: isPlayer ? 130 : diff.maxHp,
          maxHp: isPlayer ? 130 : diff.maxHp,
          shield: isPlayer ? 60 : 40,
          maxShield: isPlayer ? 60 : 40,
          energy: 100,
          alive: true,
          respawnTimer: 0,
          spawnProtectTimer: 2.5,
          shieldActiveTimer: 0,
          decoyActiveTimer: 0,
          slowTimer: 0,
          fireCooldown: 0.8 + i * 0.2,
          aiState: 'patrol',
          aiTimer: 1.5,
          aiTargetId: null,
          patrolPoint: new THREE.Vector3(Math.sin(i * 2.1) * 650, 290, Math.cos(i * 2.1) * 650),
          kills: 0,
          deaths: 0,
          assists: 0,
          damageDealt: 0,
          lastHitBy: null,
          lastHitTime: 0,
        });
      }
    };

    const allyCount = this.opts.modeId === 'raksha' ? 2 : modeDef.teamSize;
    const enemyCount = this.opts.modeId === 'jivana' ? 4 : this.opts.modeId === 'training' || this.opts.modeId === 'testing' ? 2 : modeDef.teamSize;
    spawnTeam('garuda', allyCount);
    spawnTeam('vajra', enemyCount);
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
    const candidates = this.combatants.filter((c) => c.team === 'vajra' && c.alive);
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
        this.spawnBurst(player.pos, 0xc084fc, 18, 45);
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
      if (c.team === owner.team || !c.alive || c.decoyActiveTimer > 0) continue;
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
    slot.damage = weapon.damage;
    slot.color.set(weapon.color);
    slot.pos.copy(owner.pos).addScaledVector(dir, 14);
    slot.vel.copy(dir).multiplyScalar(weapon.speed);
    slot.life = 0;
    slot.maxLife = 2.6;
    slot.guidedTargetId = weapon.id === 'garudastra' || weapon.id === 'indrastra' ? guidedTargetId : null;
    slot.isFrost = weapon.id === 'chandrastra';
    slot.isSerpent = weapon.id === 'nagastra';
    slot.size = weapon.slot === 'special' ? 1.85 : weapon.slot === 'secondary' ? 1.35 : 0.95;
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
    if (attacker && attacker.team === target.team) return; // Friendly fire disabled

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
        this.playTone(980, 680, 0.06, 0.05, 'sine');
      }
    }

    this.spawnBurst(target.pos, target.shield > 0 ? 0x43e99a : 0xffb341, 8, 35);

    if (target.hp <= 0) {
      target.alive = false;
      target.deaths += 1;
      target.respawnTimer = 5.0;
      target.aiState = 'eliminated';
      target.mesh.group.visible = false;
      this.spawnShockwave(target.pos, target.team === 'garuda' ? 0x55e6ff : 0xff7b29, 78, 0.65);
      this.spawnBurst(target.pos, 0xff9933, 28, 72);
      this.playTone(160, 52, 0.35, 0.14, 'sawtooth');

      if (attacker) {
        attacker.kills += 1;
        if (attacker.team === 'garuda') this.garudaScore += 1;
        else this.vajraScore += 1;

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
        this.matchState = 'RESPAWNING';
        this.cameraShake = 0.65;
      }

      if (this.garudaScore >= this.victoryScore) {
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
    }
    if (st.stage === 'DESTROYED') {
      st.bodyMesh.scale.y = 0.14;
      st.bodyMesh.position.y = st.originalHeight * 0.07;
      crackMat.opacity = 0;
      st.baseMat.color.setHex(0x1e293b);
      st.baseMat.emissiveIntensity = 0;
      this.garudaScore = Math.min(this.victoryScore, this.garudaScore + 1);
      this.spawnShockwave(st.pos, 0xff9933, 120, 0.75);
      this.spawnBurst(st.pos, 0x94a3b8, 34, 85);
      this.spawnBurst(st.pos, 0xffb341, 20, 62);
    } else if (st.stage !== prevStage) {
      this.spawnBurst(st.pos, 0xcbd5e1, 16, 48);
    }
  }

  private respawnCombatant(c: CombatantEntity): void {
    const z = c.team === 'garuda' ? 880 : -880;
    c.pos.set((Math.random() - 0.5) * 650, 290 + Math.random() * 80, z);
    c.quat.setFromEuler(new THREE.Euler(0, c.team === 'garuda' ? 0 : Math.PI, 0, 'YXZ'));
    c.hp = c.maxHp;
    c.shield = c.maxShield;
    c.energy = 100;
    c.alive = true;
    c.spawnProtectTimer = 3.0;
    c.slowTimer = 0;
    c.mesh.group.visible = true;
    c.aiState = 'patrol';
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

    // Arena safety boundaries
    const dCenter = Math.hypot(p.pos.x, p.pos.z);
    if (dCenter > ARENA_RADIUS - 60) {
      const pull = (dCenter - (ARENA_RADIUS - 60)) * 0.15;
      p.pos.x -= (p.pos.x / dCenter) * pull;
      p.pos.z -= (p.pos.z / dCenter) * pull;
    }
    p.pos.y = THREE.MathUtils.clamp(p.pos.y, 45, 980);

    if ((this.keys.has('Space') || this.firingPrimaryHeld) && this.cooldowns.primary <= 0) {
      this.triggerAbility('primary');
    }

    p.mesh.group.position.copy(p.pos);
    p.mesh.group.quaternion.copy(p.quat);
    p.mesh.updateVisuals(this.simTime, p.throttle, boosting, bankInput, pitchInput, 0, 1, false, {
      afterburnerLevel: boosting ? 1 : 0,
    });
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
      const target = this.combatants.find((c) => c.team !== b.team && c.alive && c.decoyActiveTimer <= 0);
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
    b.pos.y = THREE.MathUtils.clamp(b.pos.y, 95, 760);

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
    b.mesh.updateVisuals(this.simTime, 0.72, b.aiState === 'pursuit', 0, 0, 0, 1, false, { afterburnerLevel: 0.25 });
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
      }
      if (p.isSerpent) {
        p.pos.x += Math.sin(p.life * 22) * 1.4;
      }
      p.pos.addScaledVector(p.vel, dt);

      // Hit checks vs rival aircraft
      const owner = this.combatants.find((c) => c.id === p.ownerId);
      let hit = false;
      for (const c of this.combatants) {
        if (!c.alive || c.team === p.team) continue;
        if (c.pos.distanceToSquared(p.pos) < 32 * 32) {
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

    const dist = player.alive ? 34 : 58;
    _camPos.copy(player.pos).addScaledVector(_fwd, -dist).addScaledVector(_up, 8.5);
    if (this.cameraShake > 0.01) {
      _camPos.x += (Math.sin(this.simTime * 57) * this.cameraShake) * 2.2;
      _camPos.y += (Math.cos(this.simTime * 49) * this.cameraShake) * 2.2;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    }

    this.camera.position.lerp(_camPos, Math.min(1, dt * 7.2));
    _camLook.copy(player.pos).addScaledVector(_fwd, 95);
    this.camera.lookAt(_camLook);
  }

  private readonly loop = (now: number) => {
    if (this.disposed) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    this.fpsSamples += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    if (!this.paused) {
      this.simTime += rawDt;
      this.hitMarkerAlpha = Math.max(0, this.hitMarkerAlpha - rawDt * 4.5);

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
        if (this.remainingSec <= 0) {
          this.matchState = this.garudaScore >= this.vajraScore ? 'VICTORY' : 'DEFEAT';
        }
      }

      for (const c of this.combatants) {
        c.energy = Math.min(100, c.energy + rawDt * 14);
        c.spawnProtectTimer = Math.max(0, c.spawnProtectTimer - rawDt);
        c.shieldActiveTimer = Math.max(0, c.shieldActiveTimer - rawDt);
        c.decoyActiveTimer = Math.max(0, c.decoyActiveTimer - rawDt);
        c.slowTimer = Math.max(0, c.slowTimer - rawDt);
        const shieldMat = c.shieldMesh.material as THREE.MeshBasicMaterial;
        shieldMat.opacity = c.shieldActiveTimer > 0 || c.spawnProtectTimer > 0 ? 0.34 + 0.1 * Math.sin(this.simTime * 12) : 0;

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
      this.updateCamera(rawDt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private projectTargets(player: CombatantEntity): TargetProjection[] {
    const out: TargetProjection[] = [];
    for (const c of this.combatants) {
      if (c.isPlayer || !c.alive || c.team === player.team) continue;
      _projVec.copy(c.pos).project(this.camera);
      const inFront = _projVec.z < 1;
      const xPct = (_projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct >= 4 && xPct <= 96 && yPct >= 4 && yPct <= 96;
      out.push({
        id: c.id,
        name: c.callsign,
        kind: 'aircraft',
        team: c.team,
        hpPct: Math.round((c.hp / c.maxHp) * 100),
        distanceM: Math.round(c.pos.distanceTo(player.pos)),
        xPct: THREE.MathUtils.clamp(inFront ? xPct : 100 - xPct, 4, 96),
        yPct: THREE.MathUtils.clamp(inFront ? yPct : 92, 6, 94),
        onScreen,
        edgeAngleDeg: Math.atan2(_projVec.y, _projVec.x) * (180 / Math.PI),
        selected: c.id === this.selectedTargetId,
      });
    }
    return out.slice(0, 6);
  }

  private emitHud(): void {
    const player = this.combatants.find((c) => c.isPlayer) ?? this.combatants[0];
    if (!player) return;

    _fwd.set(0, 0, -1).applyQuaternion(player.quat);
    const headingDeg = (Math.round(Math.atan2(_fwd.x, -_fwd.z) * (180 / Math.PI)) + 360) % 360;

    const sorted = [...this.combatants].sort((a, b) => b.kills - a.kills || b.damageDealt - a.damageDealt);
    const mvp = sorted[0];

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
  }

  private readonly resize = () => {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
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
    this.projInst.geometry.dispose();
    (this.projInst.material as THREE.Material).dispose();
    this.particleInst.geometry.dispose();
    (this.particleInst.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.audioCtx) void this.audioCtx.close().catch(() => {});
  }
}
