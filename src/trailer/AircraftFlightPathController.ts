import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';
import { sampleTerrainHeight } from '../world/TerrainHeight';
import { TRAILER_DURATION_SEC } from './SceneTimeline';

export interface AircraftPathState {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  velocity: THREE.Vector3;
  speedMs: number;
  throttle: number;
  afterburner: boolean;
  afterburnerLevel: number;
  transonicIntensity: number;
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
  canopyOpen: boolean;
  hideJet: boolean;
  triggerFlares: boolean;
  triggerTakeoffDust: boolean;
  showRouteGates: boolean;
  routeWaypoints: string[];
  routeColor: string;
  activeGateIndex: number;
  triggerGateBurstIndex: number;
  missionBannerText: string | null;
}

const COS52 = 0.615661475;
const SIN52 = 0.788010754;
const RUNWAY_FWD = new THREE.Vector3(COS52, 0, SIN52).normalize();

function vayuRunwayPoint(localX: number, localZ = 115, extraY = 1.65): THREE.Vector3 {
  const vayu = WAYPOINT_BY_ID['01'];
  const x = vayu.x + localX * COS52 - localZ * SIN52;
  const z = vayu.z + localX * SIN52 + localZ * COS52;
  const gy = Math.max(35.0, sampleTerrainHeight(x, z, true));
  return new THREE.Vector3(x, gy + extraY, z);
}

function wp(id: string, altOffset = 220): THREE.Vector3 {
  const w = WAYPOINT_BY_ID[id];
  const g = Math.max(0, sampleTerrainHeight(w.x, w.z, true));
  return new THREE.Vector3(w.x, g + altOffset, w.z);
}

function smoothstep01(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function smootherstep(a: number, b: number, x: number): number {
  return smoothstep01((x - a) / Math.max(0.0001, b - a));
}

interface FlightSegment {
  startSec: number;
  endSec: number;
  curve: THREE.CatmullRomCurve3;
  minAgl: number;
  rollFn?: (u: number, t: number) => number;
  speedFn: (u: number, t: number) => number;
  throttleFn: (u: number, t: number) => number;
  abFn: (u: number, t: number) => number;
  gearFn?: (u: number, t: number) => boolean;
  flapsFn?: (u: number, t: number) => boolean;
}

const _pos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _prevFwd = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _rollQuat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, -1);

/**
 * Deterministic spline + physics-derived flight trajectory director across all 18 trailer scenes.
 * Anchored directly to NilaCoastWorld landmarks so every timestamp/scrub produces accurate
 * airspeed, G-load, bank angle, gear animation, flares, and swept checkpoint crossings.
 */
export class AircraftFlightPathController {
  private readonly segments: FlightSegment[] = [];
  private lastFlareTime = -10;
  private readonly checkpointRoute = ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

  constructor() {
    const rStart = vayuRunwayPoint(-1050, 115, 1.65);
    const rMid = vayuRunwayPoint(150, 115, 1.65);
    const rLift = vayuRunwayPoint(780, 115, 6);
    const climb1 = vayuRunwayPoint(1900, 115, 290);
    const climb2 = vayuRunwayPoint(3600, -300, 980);
    const climb3 = new THREE.Vector3(16500, 1580, 38500);

    // S04-S05: Climb -> overhead pass -> 90deg ocean bank -> Maya City approach
    this.segments.push({
      startSec: 24,
      endSec: 35,
      curve: new THREE.CatmullRomCurve3([rLift, climb1, climb2, climb3]),
      minAgl: 18,
      rollFn: (u) => Math.sin(u * Math.PI) * -0.22,
      speedFn: (u) => THREE.MathUtils.lerp(135, 315, smoothstep01(u)),
      throttleFn: () => 1.0,
      abFn: (u) => (u < 0.72 ? 1.0 : 0.78),
      gearFn: (u) => u < 0.28,
      flapsFn: (u) => u < 0.38,
    });

    // S05 Drop 1 (35..38.4): Head-on overhead high-speed pass near coast
    this.segments.push({
      startSec: 35,
      endSec: 38.4,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(33400, 380, 33600),
        new THREE.Vector3(34600, 330, 32600),
        new THREE.Vector3(35800, 310, 31500),
      ]),
      minAgl: 140,
      rollFn: (u) => Math.sin(u * Math.PI) * 0.14,
      speedFn: () => 365,
      throttleFn: () => 0.96,
      abFn: () => 0.92,
    });

    // S05 Drop 2 (38.4..41.7): Dramatic 90-degree ocean banking manoeuvre
    this.segments.push({
      startSec: 38.4,
      endSec: 41.7,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(39800, 290, 28200),
        new THREE.Vector3(41000, 260, 29300),
        new THREE.Vector3(41900, 285, 30700),
      ]),
      minAgl: 120,
      rollFn: (u) => Math.sin(u * Math.PI) * 1.54, // ~88-90 deg knife-edge ocean bank
      speedFn: () => 340,
      throttleFn: () => 0.94,
      abFn: () => 0.85,
    });

    // S05 Drop 3 (41.7..45.0): Approach Maya City with full afterburner
    this.segments.push({
      startSec: 41.7,
      endSec: 45.0,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(26200, 340, 30900),
        new THREE.Vector3(27600, 310, 29800),
        new THREE.Vector3(29100, 340, 28500),
      ]),
      minAgl: 240,
      rollFn: (u) => -0.35 + u * 0.55,
      speedFn: () => 395,
      throttleFn: () => 1.0,
      abFn: () => 1.0,
    });

    // S06 (45..55): 6 beat-synced locations across Nila Coast (Maya, Highways, Hima, Aranya, Tara/Coast, Setu/Vajrapura)
    const s06Spots: Array<[number, number, THREE.Vector3, THREE.Vector3, number]> = [
      [45.0, 46.7, new THREE.Vector3(27500, 330, 29900), new THREE.Vector3(29200, 340, 28400), 0.25], // Maya City
      [46.7, 48.4, new THREE.Vector3(17800, 240, 36000), new THREE.Vector3(21200, 225, 35300), -0.2], // Coastal highway + Setu Bridge
      [48.4, 50.0, wp('11', 360), wp('10', 340), 0.42], // Hima Mountains
      [50.0, 51.7, wp('07', 280), wp('08', 290), -0.45], // Aranya Forest Valley & Rudra Gorge
      [51.7, 53.3, wp('05', 220), wp('04', 240), 0.35], // Tara Isles & Ocean Coastline
      [53.3, 55.0, wp('14', 320), wp('01', 260), -0.18], // Vajrapura Industrial & Vayu Runway
    ];
    for (const [a, b, p0, p1, roll] of s06Spots) {
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y += 45;
      this.segments.push({
        startSec: a,
        endSec: b,
        curve: new THREE.CatmullRomCurve3([p0, mid, p1]),
        minAgl: 160,
        rollFn: (u) => roll * Math.sin(u * Math.PI),
        speedFn: () => 340,
        throttleFn: () => 0.9,
        abFn: () => 0.55,
      });
    }

    // S07 (55..68): Real Gameplay Reveal (HUD ON) — sweeping turns, climb, dive, approaching Setu Bridge ring (02)
    this.segments.push({
      startSec: 55,
      endSec: 68,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(14800, 340, 34800),
        new THREE.Vector3(16300, 480, 35600),
        new THREE.Vector3(17700, 360, 36200),
        new THREE.Vector3(19050, 290, 35740), // lining up on Setu Bridge gate (02)
      ]),
      minAgl: 160,
      rollFn: (u) => Math.sin(u * Math.PI * 2.1) * 0.62,
      speedFn: (u) => THREE.MathUtils.lerp(245, 315, u),
      throttleFn: () => 0.88,
      abFn: (u) => (u > 0.6 ? 0.65 : 0.2),
    });

    // S08 (68..76): Checkpoint Challenge — crossing Ring 02 (Setu), Ring 03 (Maya), Ring 04 (Varna coastal)
    const g02 = wp('02', 240);
    const g03 = wp('03', 320);
    const g04 = wp('04', 260);
    this.segments.push({
      startSec: 68,
      endSec: 76,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(19050, 290, 35740),
        g02,
        new THREE.Vector3(24200, 360, 32600),
        g03,
        new THREE.Vector3(33200, 295, 28200),
        g04,
      ]),
      minAgl: 130,
      rollFn: (u) => (u < 0.3 ? 0.08 : u < 0.65 ? -0.95 : 0.45),
      speedFn: () => 390,
      throttleFn: () => 1.0,
      abFn: () => 0.95,
    });

    // S09 (76..95): Powerful Chorus — vertical climb toward sun, cloud roll, coastal dive
    this.segments.push({
      startSec: 76,
      endSec: 95,
      curve: new THREE.CatmullRomCurve3([
        g04,
        new THREE.Vector3(39400, 720, 25400),
        new THREE.Vector3(41200, 1680, 23200),
        new THREE.Vector3(42500, 1950, 26500),
        new THREE.Vector3(43600, 820, 31800),
        wp('05', 250),
      ]),
      minAgl: 160,
      rollFn: (u) => Math.sin(u * Math.PI * 3.0) * 1.15,
      speedFn: (u) => 330 + Math.sin(u * Math.PI) * 95,
      throttleFn: () => 0.96,
      abFn: (u) => (u < 0.55 ? 0.95 : 0.65),
    });

    // S10 (95..120): 5x5s Instrumental Gameplay Montage
    // 95..100 Low-altitude ocean flight + flares
    this.segments.push({
      startSec: 95,
      endSec: 100,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(43200, 110, 37600),
        new THREE.Vector3(39500, 72, 41200),
        new THREE.Vector3(35200, 95, 43400),
      ]),
      minAgl: 45,
      rollFn: (u) => Math.sin(u * Math.PI) * 0.42,
      speedFn: () => 375,
      throttleFn: () => 0.94,
      abFn: () => 0.78,
    });
    // 100..105 High-speed Maya City flyover
    this.segments.push({
      startSec: 100,
      endSec: 105,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(26900, 310, 30600),
        new THREE.Vector3(28400, 285, 29120),
        new THREE.Vector3(29900, 325, 27600),
      ]),
      minAgl: 245,
      rollFn: (u) => -0.35 * Math.sin(u * Math.PI),
      speedFn: () => 405,
      throttleFn: () => 1.0,
      abFn: () => 0.92,
    });
    // 105..110 Mountain valley manoeuvres (Aranya / Rudra / Jal Falls)
    this.segments.push({
      startSec: 105,
      endSec: 110,
      curve: new THREE.CatmullRomCurve3([
        wp('07', 260),
        wp('08', 250),
        wp('09', 270),
      ]),
      minAgl: 180,
      rollFn: (u) => Math.sin(u * Math.PI * 2) * 0.85,
      speedFn: () => 360,
      throttleFn: () => 0.95,
      abFn: () => 0.82,
    });
    // 110..115 Barrel roll and controlled recovery
    this.segments.push({
      startSec: 110,
      endSec: 115,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(31000, 620, 21000),
        new THREE.Vector3(33600, 680, 18500),
        new THREE.Vector3(36200, 640, 16000),
      ]),
      minAgl: 220,
      rollFn: (u) => smootherstep(0.12, 0.82, u) * Math.PI * 2, // full 360 barrel roll + crisp recovery
      speedFn: () => 355,
      throttleFn: () => 0.92,
      abFn: () => 0.72,
    });
    // 115..120 High-altitude afterburner acceleration
    this.segments.push({
      startSec: 115,
      endSec: 120,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(24000, 1450, 15000),
        new THREE.Vector3(26400, 1780, 12800),
        wp('10', 480),
      ]),
      minAgl: 260,
      rollFn: (u) => -0.18 * Math.sin(u * Math.PI),
      speedFn: (u) => THREE.MathUtils.lerp(360, 485, u),
      throttleFn: () => 1.0,
      abFn: () => 1.0,
    });

    // S11 (120..142): Rap & Extreme Speed rapid cuts across world highlights
    const rapSpots: Array<[number, number, THREE.Vector3, THREE.Vector3, number, number]> = [
      [120.0, 121.4, new THREE.Vector3(27600, 310, 29400), new THREE.Vector3(28600, 300, 28700), 0.75, 430], // Engine ECU / Maya bank
      [121.4, 122.8, new THREE.Vector3(28600, 300, 28700), new THREE.Vector3(29700, 340, 27900), -0.82, 455], // Banking above buildings
      [122.8, 124.5, new THREE.Vector3(23000, 1420, 16500), new THREE.Vector3(25200, 1540, 14800), 0.3, 470], // Cloud penetration
      [124.5, 126.0, new THREE.Vector3(41000, 62, 39000), new THREE.Vector3(42900, 58, 37600), -0.25, 465], // Ocean surface flyby
      [126.0, 127.6, new THREE.Vector3(18700, 260, 35800), new THREE.Vector3(20300, 250, 35500), 0.12, 475], // Precision checkpoint crossing (02)
      [127.6, 129.2, new THREE.Vector3(12200, 860, 7400), new THREE.Vector3(12160, 1520, 5200), 0.35, 440], // Mountain climb (Hima)
      [129.2, 130.8, new THREE.Vector3(12160, 1650, 4600), new THREE.Vector3(13800, 1850, 3400), -0.55, 450], // Cockpit instrument move
      [130.8, 132.4, new THREE.Vector3(34500, 420, 28600), new THREE.Vector3(36800, 460, 27900), 0.85, 485], // Afterburner activation
      [132.4, 134.5, new THREE.Vector3(37000, 520, 13200), new THREE.Vector3(38800, 680, 11400), -0.35, 490], // Surya Cliffs pass
      [134.5, 136.5, new THREE.Vector3(26000, 340, 22400), new THREE.Vector3(28200, 380, 20600), 0.6, 465], // Jal Falls sweep
      [136.5, 138.8, new THREE.Vector3(19000, 280, 19500), new THREE.Vector3(20500, 310, 18200), -0.7, 475], // Rudra Gorge
      [138.8, 142.0, new THREE.Vector3(36000, 1150, 33000), new THREE.Vector3(39500, 1520, 30500), 0.25, 485], // Sun silhouette transition
    ];
    for (const [a, b, p0, p1, roll, spd] of rapSpots) {
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y += 28;
      this.segments.push({
        startSec: a,
        endSec: b,
        curve: new THREE.CatmullRomCurve3([p0, mid, p1]),
        minAgl: 42,
        rollFn: (u) => roll * Math.sin(u * Math.PI * 0.85),
        speedFn: () => spd,
        throttleFn: () => 1.0,
        abFn: () => 1.0,
      });
    }

    // S12 (142..163): Emotional Golden Sunset Sequence — solitary cruise above clouds -> dramatic upward climb silhouette
    this.segments.push({
      startSec: 142,
      endSec: 163,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(32000, 1550, 40500),
        new THREE.Vector3(34600, 1580, 39200),
        new THREE.Vector3(37200, 1620, 37800),
        new THREE.Vector3(39500, 1850, 36200), // "Udne walon ko zameen ki zaroorat nahi!" (~154s) -> climb!
        new THREE.Vector3(41200, 2650, 34400),
      ]),
      minAgl: 400,
      rollFn: (u) => (u < 0.55 ? 0.14 : -0.18 * (u - 0.55) * 2),
      speedFn: (u) => THREE.MathUtils.lerp(245, 340, smoothstep01((u - 0.5) * 2)),
      throttleFn: (u) => THREE.MathUtils.lerp(0.66, 0.96, smoothstep01((u - 0.5) * 2)),
      abFn: (u) => (u > 0.68 ? smoothstep01((u - 0.68) / 0.25) * 0.65 : 0),
    });

    // S13 (163..171): Afterburner Authorization (cockpit / nozzle tension -> "Ud chal!" ignition at 170.8s)
    this.segments.push({
      startSec: 163,
      endSec: 171,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(30000, 1480, 32000),
        new THREE.Vector3(31600, 1500, 30600),
        new THREE.Vector3(33400, 1540, 29000),
      ]),
      minAgl: 300,
      rollFn: () => 0.04,
      speedFn: (u, t) => (t < 170.75 ? THREE.MathUtils.lerp(255, 290, u) : 445),
      throttleFn: (_u, t) => (t < 167 ? 0.55 : t < 170.75 ? THREE.MathUtils.lerp(0.55, 1.0, (t - 167) / 3.75) : 1.0),
      abFn: (_u, t) => (t >= 170.75 ? 1.0 : t >= 168.5 ? (t - 168.5) * 0.14 : 0),
    });

    // S14 (171..184): Maximum Velocity — cloud pierce, side tracking, rapid bank & checkpoint cross
    this.segments.push({
      startSec: 171,
      endSec: 184,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(24600, 1450, 33600),
        new THREE.Vector3(26500, 720, 31400),
        g03, // Maya City checkpoint cross (~178s)
        new THREE.Vector3(31500, 310, 27800),
        new THREE.Vector3(35200, 880, 26000),
      ]),
      minAgl: 140,
      rollFn: (u) => Math.sin(u * Math.PI * 2.2) * 0.92,
      speedFn: () => 495,
      throttleFn: () => 1.0,
      abFn: () => 1.0,
    });

    // S15 (184..204): Final Heroic Chorus — Maya City, climb, flyby, final checkpoint approach
    this.segments.push({
      startSec: 184,
      endSec: 204,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(24000, 380, 33200),
        new THREE.Vector3(28200, 340, 29400),
        new THREE.Vector3(31600, 920, 27200),
        new THREE.Vector3(34600, 1480, 26600), // "Itihaas badalna hai!" climb
        new THREE.Vector3(36100, 420, 27400),
        new THREE.Vector3(36800, 280, 27680), // Final approach toward Varna Bay gate (04)
      ]),
      minAgl: 150,
      rollFn: (u) => Math.sin(u * Math.PI * 2.8) * 0.78,
      speedFn: () => 450,
      throttleFn: () => 1.0,
      abFn: () => 0.95,
    });

    // S16 (204..220): The Legend — 3 Heroic Chant Shots + Final Checkpoint Completion
    // Shot 1 (204..208.8): Front-facing cloud break
    this.segments.push({
      startSec: 204,
      endSec: 208.8,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(33000, 1420, 24000),
        new THREE.Vector3(34800, 1460, 25200),
        new THREE.Vector3(36200, 1490, 26300),
      ]),
      minAgl: 300,
      rollFn: (u) => 0.16 * Math.sin(u * Math.PI),
      speedFn: () => 430,
      throttleFn: () => 1.0,
      abFn: () => 0.85,
    });
    // Shot 2 (208.8..212.2): Side profile against golden sunset
    this.segments.push({
      startSec: 208.8,
      endSec: 212.2,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(37200, 820, 26200),
        new THREE.Vector3(38800, 800, 26900),
        new THREE.Vector3(40400, 820, 27600),
      ]),
      minAgl: 240,
      rollFn: () => -0.18,
      speedFn: () => 440,
      throttleFn: () => 1.0,
      abFn: () => 0.92,
    });
    // Shot 3 (212.2..220): Rear twin afterburners crossing final checkpoint (04)
    this.segments.push({
      startSec: 212.2,
      endSec: 220,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(35200, 310, 28100),
        g04, // cross checkpoint around 216.0s!
        new THREE.Vector3(39400, 420, 27100),
      ]),
      minAgl: 140,
      rollFn: (u) => Math.sin(u * Math.PI) * -0.45,
      speedFn: () => 475,
      throttleFn: () => 1.0,
      abFn: () => 1.0,
    });

    // S17-S18 (220..243.6135): Overhead flyby into dark-navy logo reveal + silhouette behind end card
    this.segments.push({
      startSec: 220,
      endSec: TRAILER_DURATION_SEC,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(40200, 620, 26800),
        new THREE.Vector3(42200, 740, 25200),
        new THREE.Vector3(44800, 960, 23400),
        new THREE.Vector3(47500, 1180, 21400),
      ]),
      minAgl: 300,
      rollFn: (u) => (u < 0.25 ? 0.22 : -0.12),
      speedFn: (_u, t) => (t >= 235 ? 240 : 420),
      throttleFn: (_u, t) => (t >= 235 ? 0.52 : 0.95),
      abFn: (_u, t) => (t >= 235 ? 0.12 : 0.9),
    });

    // Keep unused helper references cleanly used in S01-S03 below
    void rStart;
    void rMid;
  }

  evaluate(tMaster: number): AircraftPathState {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, tMaster));

    // Base defaults
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const vel = new THREE.Vector3();
    let speedMs = 0;
    let throttle = 0.2;
    let ab = false;
    let abLevel = 0;
    let rollRad = 0;
    let pitchInput = 0;
    let rollInput = 0;
    let yawInput = 0;
    let gLoad = 1.0;
    let aoaDeg = 1.2;
    let gearDeployed = false;
    let flapsDeployed = false;
    let landingLights = false;
    const wheelCompression = { nose: 0, left: 0, right: 0 };
    let cockpitPower = 1.0;
    let cockpitAlertAmber = false;
    let navLightsEnabled = true;
    let canopyOpen = false;
    let hideJet = false;
    let triggerFlares = false;
    let triggerTakeoffDust = false;
    let showRouteGates = false;
    let activeGateIndex = 0;
    let triggerGateBurstIndex = -1;
    let missionBannerText: string | null = null;

    if (t < 24) {
      // Scenes 01, 02, 03 on Vayu Field Runway 14R
      gearDeployed = true;
      flapsDeployed = t >= 13.0;
      landingLights = t >= 16.1;
      wheelCompression.nose = t < 23.2 ? 0.45 : THREE.MathUtils.lerp(0.45, 0.1, (t - 23.2) / 0.8);
      wheelCompression.left = t < 23.6 ? 0.48 : THREE.MathUtils.lerp(0.48, 0.15, (t - 23.6) / 0.4);
      wheelCompression.right = wheelCompression.left;

      if (t < 8) {
        // S01: Parked silhouette on runway at sunrise
        pos.copy(vayuRunwayPoint(-1050, 115, 1.65));
        throttle = 0.05;
        cockpitPower = 0.08;
        navLightsEnabled = false;
      } else if (t < 18) {
        // S02: Systems startup sequence (cockpit activates at 13.0s, turbine at 15.0s, nav lights at 16.1s, exhaust glow at 17.0s)
        pos.copy(vayuRunwayPoint(-1050, 115, 1.65));
        cockpitPower = smootherstep(12.8, 14.4, t);
        navLightsEnabled = t >= 16.1;
        throttle = t < 15.0 ? 0.08 : t < 17.0 ? THREE.MathUtils.lerp(0.12, 0.48, (t - 15) / 2) : 0.62;
        abLevel = t >= 17.0 ? smootherstep(17.0, 18.0, t) * 0.25 : 0;
      } else {
        // S03: 18..24 Takeoff countdown & full afterburner acceleration
        cockpitPower = 1.0;
        navLightsEnabled = true;
        if (t < 22.0) {
          pos.copy(vayuRunwayPoint(-1050, 115, 1.65));
          throttle = THREE.MathUtils.lerp(0.65, 0.92, (t - 18) / 4);
          ab = t >= 21.0;
          abLevel = t < 21.0 ? 0.28 : THREE.MathUtils.lerp(0.35, 0.72, t - 21.0);
        } else {
          // 22.0..24.0: Full afterburner acceleration roll down Runway 14R -> rotation pitch-up at 23.6s
          const u = (t - 22.0) / 2.0;
          const distM = 1830 * (u * u * 0.88 + u * 0.12); // accelerating roll from -1050 to +780
          const rotateLift = smootherstep(23.55, 24.0, t);
          pos.copy(vayuRunwayPoint(-1050 + distM, 115, 1.65 + rotateLift * 4.5));
          speedMs = THREE.MathUtils.lerp(18, 135, u);
          throttle = 1.0;
          ab = true;
          abLevel = 1.0;
          pitchInput = rotateLift * 0.75;
          aoaDeg = 1.5 + rotateLift * 9.5;
          triggerTakeoffDust = u > 0.15;
        }
      }

      const pitchRad = pitchInput * 0.18;
      _fwd.copy(RUNWAY_FWD);
      _fwd.y = Math.sin(pitchRad);
      _fwd.normalize();
      _lookMat.lookAt(pos, _nextPos.copy(pos).add(_fwd), _up);
      quat.setFromRotationMatrix(_lookMat);
      vel.copy(_fwd).multiplyScalar(speedMs);
    } else {
      // Airborne spline evaluation
      const seg =
        this.segments.find((s) => t >= s.startSec && t < s.endSec) ??
        this.segments[this.segments.length - 1];
      const dur = Math.max(0.001, seg.endSec - seg.startSec);
      const u = Math.max(0, Math.min(1, (t - seg.startSec) / dur));
      const du = 0.01;
      const uPrev = Math.max(0, u - du);
      const uNext = Math.min(1, u + du);

      seg.curve.getPointAt(u, _pos);
      seg.curve.getPointAt(uPrev, _prevPos);
      seg.curve.getPointAt(uNext, _nextPos);

      // Terrain clearance floor
      const groundH = Math.max(0, sampleTerrainHeight(_pos.x, _pos.z, true));
      _pos.y = Math.max(_pos.y, groundH + seg.minAgl);
      const groundNext = Math.max(0, sampleTerrainHeight(_nextPos.x, _nextPos.z, true));
      _nextPos.y = Math.max(_nextPos.y, groundNext + seg.minAgl);
      const groundPrev = Math.max(0, sampleTerrainHeight(_prevPos.x, _prevPos.z, true));
      _prevPos.y = Math.max(_prevPos.y, groundPrev + seg.minAgl);

      pos.copy(_pos);
      _fwd.subVectors(_nextPos, _pos).normalize();
      _prevFwd.subVectors(_pos, _prevPos).normalize();
      if (_fwd.lengthSq() < 0.001) _fwd.set(0, 0, -1);
      if (_prevFwd.lengthSq() < 0.001) _prevFwd.copy(_fwd);

      speedMs = seg.speedFn(u, t);
      throttle = seg.throttleFn(u, t);
      abLevel = seg.abFn(u, t);
      ab = abLevel > 0.35;
      gearDeployed = seg.gearFn ? seg.gearFn(u, t) : false;
      flapsDeployed = seg.flapsFn ? seg.flapsFn(u, t) : false;
      landingLights = gearDeployed;

      // Curvature -> authentic centripetal G-load & control surface deflections
      const turnRate = _fwd.distanceTo(_prevFwd) / Math.max(0.01, (uNext - uPrev) * dur);
      const centripetalG = (speedMs * turnRate) / 9.81;
      gLoad = THREE.MathUtils.clamp(1.0 + centripetalG * 1.15, 0.5, 8.2);
      aoaDeg = THREE.MathUtils.clamp(1.5 + gLoad * 1.35 + Math.max(0, _fwd.y) * 4.5, 0.5, 16);

      rollRad = seg.rollFn ? seg.rollFn(u, t) : 0;
      const rollPrev = seg.rollFn ? seg.rollFn(uPrev, t - du * dur) : 0;
      rollInput = THREE.MathUtils.clamp((rollRad - rollPrev) * 8, -1, 1);
      pitchInput = THREE.MathUtils.clamp((_fwd.y - _prevFwd.y) * 14, -1, 1);
      yawInput = THREE.MathUtils.clamp((_fwd.x - _prevFwd.x) * 4, -0.6, 0.6);

      _lookMat.lookAt(_pos, _nextPos, _up);
      quat.setFromRotationMatrix(_lookMat);
      _rollQuat.setFromAxisAngle(_zAxis, rollRad);
      quat.multiply(_rollQuat);
      vel.copy(_fwd).multiplyScalar(speedMs);
    }

    // Scene 13 red/amber afterburner authorization cockpit glow
    if (t >= 163 && t < 171) {
      cockpitAlertAmber = true;
      cockpitPower = 1.0;
    }

    // Hide real jet during dark-navy logo/endcard reveal (after flyby overhead transition at 223.4s)
    if (t >= 223.4 && t < 235.0) {
      hideJet = true;
    }

    // Flare triggers at beat peaks in S09, S10, S14, S15
    const flareTimes = [86.0, 97.4, 179.8, 198.2];
    for (const ft of flareTimes) {
      if (Math.abs(t - ft) < 0.045 && Math.abs(t - this.lastFlareTime) > 1.2) {
        this.lastFlareTime = t;
        triggerFlares = true;
      }
    }

    // Real Checkpoint Ring visibility & synchronized completion bursts
    if ((t >= 60 && t < 76) || (t >= 125 && t < 129) || (t >= 175 && t < 220)) {
      showRouteGates = true;
      if (t < 69.9) {
        activeGateIndex = 0; // Approaching Setu Bridge (02)
      } else if (t < 72.5) {
        activeGateIndex = 1; // Setu Bridge cleared -> Maya City (03)
        if (t < 70.6) triggerGateBurstIndex = 0;
      } else if (t < 75.0) {
        activeGateIndex = 2; // Maya City cleared -> Varna Bay (04)
        if (t < 73.2) triggerGateBurstIndex = 1;
      } else if (t < 76.0) {
        activeGateIndex = 3; // Varna Bay cleared -> Tara Isles (05)
        if (t < 75.6) triggerGateBurstIndex = 2;
      } else if (t < 129) {
        activeGateIndex = 0;
        if (t >= 126.8 && t < 127.4) triggerGateBurstIndex = 0;
      } else if (t < 184) {
        activeGateIndex = 1; // Maya City cross in S14
        if (t >= 177.8 && t < 178.4) triggerGateBurstIndex = 1;
      } else if (t < 216.0) {
        activeGateIndex = 2; // Final Varna Bay checkpoint approach
      } else {
        activeGateIndex = 3;
        if (t < 217.0) triggerGateBurstIndex = 2;
        missionBannerText = 'MISSION COMPLETE • ALL CHECKPOINTS CLEARED';
      }
    }

    const transonicIntensity = speedMs > 310 ? smootherstep(310, 440, speedMs) : 0;

    return {
      position: pos,
      quaternion: quat,
      velocity: vel,
      speedMs,
      throttle,
      afterburner: ab,
      afterburnerLevel: abLevel,
      transonicIntensity,
      rollInput,
      pitchInput,
      yawInput,
      gLoad,
      aoaDeg,
      gearDeployed,
      flapsDeployed,
      landingLights,
      wheelCompression,
      cockpitPower,
      cockpitAlertAmber,
      navLightsEnabled,
      canopyOpen,
      hideJet,
      triggerFlares,
      triggerTakeoffDust,
      showRouteGates,
      routeWaypoints: this.checkpointRoute,
      routeColor: '#FFB341',
      activeGateIndex,
      triggerGateBurstIndex,
      missionBannerText,
    };
  }
}
