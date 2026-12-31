import { WAYPOINT_BY_ID, WORLD_SIZE_M } from '../data/worldData';

// Deterministic hash + value/ridged noise matching Nila Coast 48x48 km map
function fract(n: number): number {
  return n - Math.floor(n);
}

function hash2(ix: number, iz: number): number {
  return fract(Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * valueNoise(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export function ridgedFbm2(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < octaves; i += 1) {
    let n = valueNoise(x * freq, z * freq);
    n = 1.0 - Math.abs(n * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.max(0.15, Math.min(1.0, n * 1.8));
    sum += n * amp;
    freq *= 2.1;
    amp *= 0.48;
  }
  return sum;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return Math.hypot(dx, dz);
}

// Key river spine matching the Nila Coast World Map (from Hima foothills -> Rudra Bend -> Jal Falls -> Setu Bridge mouth)
export const RIVER_POINTS: [number, number][] = [
  [16000, 6200],
  [21500, 12500],
  [20800, 16800],
  [19600, 18880], // Rudra Bend 08
  [23600, 20400],
  [27440, 21040], // Jal Falls 09
  [24200, 25800],
  [21800, 30500],
  [19680, 35680], // Setu Bridge 02
  [18500, 38800],
];

export function distanceToRiver(x: number, z: number): number {
  let minD = Infinity;
  for (let i = 0; i < RIVER_POINTS.length - 1; i += 1) {
    const [ax, az] = RIVER_POINTS[i];
    const [bx, bz] = RIVER_POINTS[i + 1];
    const d = distToSegment(x, z, ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

const MAJOR_ROAD_SEGMENTS: [[number, number], [number, number]][] = [
  // Coastal Highway connecting Vayu Field -> Setu Bridge -> Maya City -> Surya Cliffs
  [[11200, 35680], [19680, 35680]],
  [[19680, 35680], [28400, 29120]],
  [[28400, 29120], [34200, 21000]],
  [[34200, 21000], [37840, 12800]],
  // Inland Highway connecting Maya City -> Jal Falls -> Rudra Bend -> Indraprastha
  [[28400, 29120], [27440, 21040]],
  [[27440, 21040], [19600, 18880]],
  [[19600, 18880], [11600, 10800]],
];

/** Minimum horizontal distance in meters from (x, z) to any major highway spline. */
export function distanceToMajorRoads(x: number, z: number): number {
  let minD = Infinity;
  for (const [a, b] of MAJOR_ROAD_SEGMENTS) {
    const d = distToSegment(x, z, a[0], a[1], b[0], b[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

/** Minimum distance in meters from (x, z) to primary airfields & runways (Vayu Field / Surya Airbase / Garuda Strip). */
export function distanceToRunways(x: number, z: number): number {
  const vayu = WAYPOINT_BY_ID['01'];
  let minD = distToSegment(x, z, vayu.x - 1400, vayu.z - 800, vayu.x + 1400, vayu.z + 800);
  const surya = WAYPOINT_BY_ID['37'];
  if (surya) {
    minD = Math.min(minD, Math.hypot(x - surya.x, z - surya.z));
  }
  const garuda = WAYPOINT_BY_ID['39'];
  if (garuda) {
    minD = Math.min(minD, Math.hypot(x - garuda.x, z - garuda.z));
  }
  return minD;
}

/**
 * Deterministic height in meters above Mean Sea Level (MSL = 0).
 * Sea floor goes down to -60m; Hima Peak rises to ~1,950m.
 * When `ridgedDetail` is false (Basic preview / pre-upgrade 02), uses smooth base slopes.
 */
export function sampleTerrainHeight(x: number, z: number, ridgedDetail = true): number {
  const nx = x / WORLD_SIZE_M; // 0..1 west -> east
  const nz = z / WORLD_SIZE_M; // 0..1 north -> south

  // Coastline boundary: landmass covers NW, West, Central, North; sea in SE, S, East Sound
  // Smoothly extends into the 96x96 km outer ring (-24 km to +72 km) while preserving the 0..48 km coastline
  const coastlineNoise = (fbm2(nx * 4.5 + 1.3, nz * 4.5 + 2.7, 3) - 0.5) * 0.11;
  const eastSound = smoothstep(0.76, 0.52, nx + coastlineNoise + (nz - 0.35) * 0.42);
  const southSea = smoothstep(0.84, 0.64, nz + coastlineNoise * 0.8 + Math.max(0, nx - 0.35) * 0.16);
  const westEdge = smoothstep(-0.48, -0.32, nx + coastlineNoise * 0.4);
  const northEdge = smoothstep(-0.48, -0.32, nz + coastlineNoise * 0.3);

  let landMask = eastSound * southSea * westEdge * northEdge;

  // Tara Isles (05) archipelago at (43.60, 36.40) + nearby islets
  const taraCenter = WAYPOINT_BY_ID['05'];
  const dTara = Math.hypot(x - taraCenter.x, z - taraCenter.z);
  const taraIsland = smoothstep(4200, 1400, dTara) * (0.65 + 0.35 * fbm2(nx * 14, nz * 14, 3));
  const dTaraNorth = Math.hypot(x - 41800, z - 31800);
  const taraNorth = smoothstep(2600, 800, dTaraNorth) * 0.72;
  const dTaraWest = Math.hypot(x - 36500, z - 38400);
  const taraWest = smoothstep(3200, 1000, dTaraWest) * 0.65;

  // Deep Beacon (06) rocky lighthouse islet at (28.40, 44.40)
  const deepBeacon = WAYPOINT_BY_ID['06'];
  const dBeacon = Math.hypot(x - deepBeacon.x, z - deepBeacon.z);
  const beaconIsland = smoothstep(1900, 500, dBeacon) * 0.78;

  // Southern island near Setu/Vayu mouth
  const dSouthShoal = Math.hypot(x - 24500, z - 39200);
  const southShoal = smoothstep(2400, 750, dSouthShoal) * 0.55;

  // Outer 96x96 km islands & plateaus (Agni Dweep, Neel Coral Lagoon, Dakshin Atoll, Vajra Nagari Arena)
  const dAgni = Math.hypot(x - 62500, z - 55000);
  const agniIsland = smoothstep(4800, 1400, dAgni) * 0.92;
  const dNeelLagoon = Math.hypot(x - 47200, z - 51400);
  const neelIsland = smoothstep(3400, 1000, dNeelLagoon) * 0.68;
  const dDakshin = Math.hypot(x - 16400, z - 57600);
  const dakshinIsland = smoothstep(3200, 1000, dDakshin) * 0.72;
  const dVajraArena = Math.hypot(x - 52400, z - 6400);
  const vajraArenaIsland = smoothstep(5200, 1800, dVajraArena) * 0.85;

  landMask = Math.max(
    landMask,
    taraIsland,
    taraNorth,
    taraWest,
    beaconIsland,
    southShoal,
    agniIsland,
    neelIsland,
    dakshinIsland,
    vajraArenaIsland,
  );

  // Base elevation across the continent
  let elevation = -55;
  if (landMask > 0.02) {
    const continentBase = 40 + landMask * 170;
    // Northern mountain range (Hima Peak B1, Shaila Pass D2, Surya Cliffs E2)
    const dHima = Math.hypot(x - 12160, z - 4320);
    const himaMassif = Math.exp(-(dHima * dHima) / (2 * 7600 * 7600)) * 1480;

    const dNorthRidge = Math.hypot(x - 22000, z - 7200);
    const northRidge = Math.exp(-(dNorthRidge * dNorthRidge) / (2 * 8800 * 8800)) * 880;

    const dSurya = Math.hypot(x - 35500, z - 12400);
    const suryaMassif = Math.exp(-(dSurya * dSurya) / (2 * 5200 * 5200)) * 680;

    // West foothills around Aranya Wood (07)
    const dAranya = Math.hypot(x - 10200, z - 21000);
    const aranyaHills = Math.exp(-(dAranya * dAranya) / (2 * 6400 * 6400)) * 280;

    // Central plateau near Jal Falls
    const jalDrop = smoothstep(24000, 17500, z) * smoothstep(32000, 21000, x) * 260;

    // Outer 96x96 km peaks (Kailash Ridge, Nanda Glacier, Agni Dweep volcano)
    const dKailash = Math.hypot(x - 4800, z - -16400);
    const kailashMassif = Math.exp(-(dKailash * dKailash) / (2 * 8200 * 8200)) * 1650;
    const dNanda = Math.hypot(x - 46200, z - -6800);
    const nandaMassif = Math.exp(-(dNanda * dNanda) / (2 * 7400 * 7400)) * 1380;
    const dAgniPeak = Math.hypot(x - 62500, z - 55000);
    const agniCone = Math.exp(-(dAgniPeak * dAgniPeak) / (2 * 2200 * 2200)) * 780;

    const ridgeStrength = ridgedDetail ? 1.0 : 0.28;
    const ridges =
      ridgedFbm2(nx * 9.5 + 4.1, nz * 9.5 + 1.9, 4) *
      (140 + himaMassif * 0.45 + northRidge * 0.35 + suryaMassif * 0.45 + kailashMassif * 0.35) *
      ridgeStrength;
    const fineNoise = ridgedDetail
      ? (fbm2(nx * 28, nz * 28, 3) - 0.5) * 45 * landMask
      : 0;

    const rawLand =
      continentBase +
      himaMassif +
      northRidge +
      suryaMassif +
      aranyaHills +
      jalDrop +
      kailashMassif +
      nandaMassif +
      agniCone +
      ridges +
      fbm2(nx * 11.0 + 2.3, nz * 11.0 + 5.1, 3) * 85 * landMask +
      fineNoise;

    elevation = -55 + (rawLand + 55) * smoothstep(0.02, 0.22, landMask);
  }

  // Carve river canyon & coastal inlet at Setu Bridge
  const dRiver = distanceToRiver(x, z);
  if (dRiver < 1650) {
    const riverProfile = smoothstep(1650, 260, dRiver);
    // Upper river stays elevated above sea level, dropping dramatically at Jal Falls (z ~ 21040)
    const riverFloor = z < 21040 ? 110 + (21040 - z) * 0.018 : Math.max(-8, 42 - (z - 21040) * 0.0045);
    elevation = elevation * (1 - riverProfile * 0.82) + riverFloor * (riverProfile * 0.82);
  }

  // Flatten Vayu Field (01) airbase plateau (11200, 35680) at 34m MSL
  const vayu = WAYPOINT_BY_ID['01'];
  const dVayu = Math.hypot(x - vayu.x, z - vayu.z);
  if (dVayu < 2600) {
    const flatten = smoothstep(2600, 1250, dVayu);
    elevation = elevation * (1 - flatten) + 34 * flatten;
  }

  // Carve Setu Bridge channel (02) around (19680, 35680) so twin spans cross open water!
  const setu = WAYPOINT_BY_ID['02'];
  const dSetuX = Math.abs(x - setu.x);
  const dSetuZ = Math.abs(z - setu.z);
  if (dSetuX < 1800 && dSetuZ < 1900) {
    const channel = smoothstep(1800, 900, dSetuX) * smoothstep(1900, 650, dSetuZ);
    elevation = elevation * (1 - channel) + -12 * channel;
  }

  // Flatten Maya City (03) coastal plain (28400, 29120) at ~26m MSL
  const maya = WAYPOINT_BY_ID['03'];
  const dMaya = Math.hypot(x - maya.x, z - maya.z);
  if (dMaya < 2800) {
    const cityFlat = smoothstep(2800, 1300, dMaya);
    elevation = elevation * (1 - cityFlat) + 26 * cityFlat;
  }

  // Flatten additional major cities & airfields across 96x96 km world
  const cityPads: [string, number, number][] = [
    ['13', 2800, 82], // Indraprastha
    ['14', 2600, 44], // Vajrapura
    ['15', 2500, 28], // Garuda Nagar
    ['16', 2200, 18], // Ratnapura
    ['17', 2400, 56], // Chandrapura
    ['25', 2400, 38], // Vikram Airbase
  ];
  for (const [id, rad, targetH] of cityPads) {
    const w = WAYPOINT_BY_ID[id];
    if (!w) continue;
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < rad) {
      const f = smoothstep(rad, rad * 0.45, d);
      elevation = elevation * (1 - f) + targetH * f;
    }
  }

  // Flatten Shaila Pass saddle (10) slightly so the canyon route threads cleanly
  const shaila = WAYPOINT_BY_ID['10'];
  const dShaila = Math.hypot(x - shaila.x, z - shaila.z);
  if (dShaila < 1800) {
    const saddle = smoothstep(1800, 600, dShaila);
    elevation = Math.min(elevation, elevation * (1 - saddle * 0.4) + 740 * (saddle * 0.4));
  }

  return elevation;
}

export function sampleTerrainNormal(x: number, z: number, step = 45): [number, number, number] {
  const hL = sampleTerrainHeight(x - step, z);
  const hR = sampleTerrainHeight(x + step, z);
  const hD = sampleTerrainHeight(x, z - step);
  const hU = sampleTerrainHeight(x, z + step);
  const nx = hL - hR;
  const ny = 2 * step;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function getWaypointWorldPos(id: string): { x: number; y: number; z: number } {
  const wp = WAYPOINT_BY_ID[id];
  const ground = Math.max(0, sampleTerrainHeight(wp.x, wp.z));
  return {
    x: wp.x,
    y: ground + wp.gateAgl,
    z: wp.z,
  };
}
