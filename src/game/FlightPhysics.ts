import * as THREE from 'three';
import { sampleTerrainHeight } from '../world/TerrainHeight';

export const FIXED_TIMESTEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;

export const MS_TO_KMH = 3.6;
export const KMH_TO_MS = 1 / 3.6;

export const GRAVITY_MS2 = 9.81;

// Configurable arcade speed targets (Section 02)
export interface FlightTuning {
  minSpeedKmh: number; // 200 km/h
  stallSpeedKmh: number; // 235 km/h
  cruiseMinKmh: number; // 420 km/h
  cruiseMaxKmh: number; // 750 km/h
  highSpeedMaxKmh: number; // 1000 km/h
  afterburnerCruiseKmh: number; // 1500 km/h
  maxArcadeSpeedKmh: number; // 1800 km/h
  maxAltitudeM: number; // 7500 m
}

export const DEFAULT_FLIGHT_TUNING: FlightTuning = {
  minSpeedKmh: 200,
  stallSpeedKmh: 235,
  cruiseMinKmh: 420,
  cruiseMaxKmh: 750,
  highSpeedMaxKmh: 1000,
  afterburnerCruiseKmh: 1500,
  maxArcadeSpeedKmh: 1800,
  maxAltitudeM: 7500,
};

export function kmhToMs(kmh: number): number {
  return kmh * KMH_TO_MS;
}

export function msToKmh(ms: number): number {
  return ms * MS_TO_KMH;
}

/**
 * Standard ISA troposphere speed of sound (m/s) as a function of altitude (m MSL).
 */
export function getLocalSpeedOfSoundMs(altitudeM: number): number {
  const clampedAlt = Math.max(0, Math.min(11000, altitudeM));
  const tempK = 288.15 - 0.0065 * clampedAlt;
  return Math.sqrt(1.4 * 287.058 * tempK);
}

/**
 * Normalized atmospheric air density ratio (1.0 at sea level).
 */
export function getAirDensityRatio(altitudeM: number): number {
  const h = Math.max(0, altitudeM);
  return Math.exp(-h / 9200);
}

/**
 * Swept line-segment vs terrain heightmap check to prevent high-speed clipping.
 * Returns null if clear, or the impact point + terrain height if crossed.
 */
export function sweepTerrainCollision(
  prevPos: THREE.Vector3,
  nextPos: THREE.Vector3,
  clearanceM = 4.5,
  ridged = true,
  outHit?: THREE.Vector3,
): { hit: boolean; groundY: number } {
  const dist = prevPos.distanceTo(nextPos);
  const steps = Math.max(1, Math.min(12, Math.ceil(dist / 12)));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const sx = prevPos.x + (nextPos.x - prevPos.x) * t;
    const sy = prevPos.y + (nextPos.y - prevPos.y) * t;
    const sz = prevPos.z + (nextPos.z - prevPos.z) * t;
    const groundY = Math.max(0, sampleTerrainHeight(sx, sz, ridged));
    if (sy <= groundY + clearanceM) {
      if (outHit) outHit.set(sx, groundY + clearanceM, sz);
      return { hit: true, groundY };
    }
  }
  return { hit: false, groundY: Math.max(0, sampleTerrainHeight(nextPos.x, nextPos.z, ridged)) };
}

/**
 * Swept segment-to-sphere minimum distance for high-speed checkpoint detection.
 */
export function segmentToPointDistance(
  a: THREE.Vector3,
  b: THREE.Vector3,
  p: THREE.Vector3,
): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const apz = p.z - a.z;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq <= 1e-6) return Math.hypot(apx, apy, apz);
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq));
  const cx = a.x + abx * t - p.x;
  const cy = a.y + aby * t - p.y;
  const cz = a.z + abz * t - p.z;
  return Math.hypot(cx, cy, cz);
}

export interface GateCrossingResult {
  crossed: boolean;
  wrongWay: boolean;
  nearMiss: boolean;
  fraction: number;
  localU: number;
  localV: number;
}

const _relPrev = new THREE.Vector3();
const _relNext = new THREE.Vector3();
const _crossPt = new THREE.Vector3();
const _crossOffset = new THREE.Vector3();

/**
 * Oriented swept-plane gate intersection test (WO-02).
 * Computes signed plane distances along `gateForward`, resolves crossing fraction `t`,
 * validates radial/elliptical aperture containment, and detects wrong-way or near-miss passes.
 */
export function intersectOrientedGate(
  prevPos: THREE.Vector3,
  nextPos: THREE.Vector3,
  gateCenter: THREE.Vector3,
  gateForward: THREE.Vector3,
  gateRight: THREE.Vector3,
  gateUp: THREE.Vector3,
  halfWidth: number,
  halfHeight = halfWidth,
): GateCrossingResult {
  _relPrev.subVectors(prevPos, gateCenter);
  _relNext.subVectors(nextPos, gateCenter);

  const d0 = _relPrev.dot(gateForward);
  const d1 = _relNext.dot(gateForward);
  const delta = d1 - d0;

  // Forward crossing across the oriented plane
  if (Math.abs(delta) > 1e-4 && d0 <= 0.5 && d1 > 0) {
    const t = Math.max(0, Math.min(1, d0 / (d0 - d1)));
    _crossPt.lerpVectors(prevPos, nextPos, t);
    _crossOffset.subVectors(_crossPt, gateCenter);
    const localU = _crossOffset.dot(gateRight);
    const localV = _crossOffset.dot(gateUp);
    const normR2 = (localU / Math.max(1, halfWidth)) ** 2 + (localV / Math.max(1, halfHeight)) ** 2;
    if (normR2 <= 1.0) {
      return { crossed: true, wrongWay: false, nearMiss: false, fraction: t, localU, localV };
    }
    if (normR2 <= 5.76) {
      return { crossed: false, wrongWay: false, nearMiss: true, fraction: t, localU, localV };
    }
  }

  // Wrong-way pass through or beside the gate plane
  if (Math.abs(delta) > 1e-4 && d0 >= -0.5 && d1 < 0) {
    const t = Math.max(0, Math.min(1, d0 / (d0 - d1)));
    _crossPt.lerpVectors(prevPos, nextPos, t);
    _crossOffset.subVectors(_crossPt, gateCenter);
    const localU = _crossOffset.dot(gateRight);
    const localV = _crossOffset.dot(gateUp);
    const normR2 = (localU / Math.max(1, halfWidth)) ** 2 + (localV / Math.max(1, halfHeight)) ** 2;
    if (normR2 <= 3.24) {
      return { crossed: false, wrongWay: true, nearMiss: false, fraction: t, localU, localV };
    }
  }

  return { crossed: false, wrongWay: false, nearMiss: false, fraction: 0, localU: 0, localV: 0 };
}
