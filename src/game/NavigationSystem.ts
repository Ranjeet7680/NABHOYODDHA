import * as THREE from 'three';
import { ROUTES, WAYPOINT_BY_ID, type RouteId } from '../data/worldData';
import { getWaypointWorldPos } from '../world/TerrainHeight';

export interface NavigationState {
  activeWaypointId: string;
  activeWaypointName: string;
  activeWaypointFeature: string;
  prevWaypointId: string;
  routeId: RouteId;
  routeName: string;
  routeColor: string;
  /** Straight-line horizontal distance from aircraft live position to target (metres & km). */
  horizontalDistanceM: number;
  horizontalDistanceKm: number;
  /** 3D slant distance from aircraft live position to target gate center (metres & km). */
  slantDistanceM: number;
  slantDistanceKm: number;
  /** Fixed leg distance between previous/origin waypoint and target waypoint (km). */
  legDistanceKm: number;
  /** Bearing from aircraft to target in degrees [0, 360). */
  bearingDeg: number;
  /** Relative bearing error from aircraft heading [-180, +180]. */
  headingErrorDeg: number;
  /** Estimated time to arrival in seconds based on live closing speed. */
  etaSec: number | null;
  /** Screen-space projection + off-screen edge arrow info. */
  screenVisible: boolean;
  onScreen: boolean;
  xPct: number;
  yPct: number;
  edgeAngleDeg: number;
}

const _targetWorld = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camToTarget = new THREE.Vector3();

export class NavigationSystem {
  private prevHorizDistM = 0;
  private closingSpeedMs = 150;

  reset(): void {
    this.prevHorizDistM = 0;
    this.closingSpeedMs = 150;
  }

  compute(
    dt: number,
    aircraftPos: THREE.Vector3,
    aircraftVel: THREE.Vector3,
    aircraftHeadingDeg: number,
    camera: THREE.PerspectiveCamera,
    routeId: RouteId,
    activeGateIndex: number,
    overrideTargetWpId?: string,
    overrideWorldPos?: THREE.Vector3,
    overrideLabel?: string,
  ): NavigationState {
    const route = ROUTES.find((r) => r.id === routeId) ?? ROUTES[0];
    const safeIdx = Math.max(0, Math.min(activeGateIndex, route.waypointIds.length - 1));
    const wpId = overrideTargetWpId ?? route.waypointIds[safeIdx];
    const prevWpId = route.waypointIds[Math.max(0, safeIdx - 1)];
    const wp = WAYPOINT_BY_ID[wpId];
    const prevWp = WAYPOINT_BY_ID[prevWpId];

    if (overrideWorldPos) {
      _targetWorld.copy(overrideWorldPos);
    } else {
      const worldPos = getWaypointWorldPos(wpId);
      _targetWorld.set(worldPos.x, worldPos.y, worldPos.z);
    }

    // Exact horizontal distance per Section 20
    const dx = _targetWorld.x - aircraftPos.x;
    const dz = _targetWorld.z - aircraftPos.z;
    const horizontalDistanceM = Math.hypot(dx, dz);
    const horizontalDistanceKm = Number((horizontalDistanceM / 1000).toFixed(1));

    const slantDistanceM = aircraftPos.distanceTo(_targetWorld);
    const slantDistanceKm = Number((slantDistanceM / 1000).toFixed(1));

    const legDistanceKm = Number(
      (Math.hypot(wp.x - prevWp.x, wp.z - prevWp.z) / 1000).toFixed(1),
    );

    // Bearing: North = -Z (0 deg), East = +X (90 deg)
    const bearingDeg = Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360) % 360;
    let headingErrorDeg = bearingDeg - aircraftHeadingDeg;
    while (headingErrorDeg > 180) headingErrorDeg -= 360;
    while (headingErrorDeg < -180) headingErrorDeg += 360;

    // Closing speed for ETA
    if (horizontalDistanceM > 1) {
      _toTarget.set(dx, 0, dz).normalize();
      const instantClosing = aircraftVel.x * _toTarget.x + aircraftVel.z * _toTarget.z;
      this.closingSpeedMs = THREE.MathUtils.lerp(
        this.closingSpeedMs,
        instantClosing,
        dt > 0 ? Math.min(1, dt * 4) : 1,
      );
    }
    this.prevHorizDistM = horizontalDistanceM;
    void this.prevHorizDistM;
    const etaSec =
      this.closingSpeedMs > 15 ? Math.round(horizontalDistanceM / this.closingSpeedMs) : null;

    // Ensure camera world matrix inverse is fresh for exact 3D->2D projection
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    // Project target 3D point into camera NDC
    _proj.copy(_targetWorld).project(camera);
    _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _camToTarget.subVectors(_targetWorld, camera.position);
    const inFront = _camToTarget.dot(_camForward) > 0;

    let sx = _proj.x;
    let sy = _proj.y;
    if (!inFront) {
      sx = -sx;
      sy = -sy;
    }

    const onScreen = inFront && Math.abs(sx) <= 0.92 && Math.abs(sy) <= 0.88;

    let xPct = (sx * 0.5 + 0.5) * 100;
    let yPct = (-sy * 0.5 + 0.5) * 100;

    // Clamp onto screen perimeter when off-screen and compute directional arrow angle
    const edgeAngleDeg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(-sy, sx)));
    if (!onScreen) {
      const len = Math.max(0.001, Math.hypot(sx, sy));
      const nx = sx / len;
      const ny = sy / len;
      xPct = 50 + nx * 41;
      yPct = 50 - ny * 40;
    }
    xPct = THREE.MathUtils.clamp(xPct, 10, 82);
    yPct = THREE.MathUtils.clamp(yPct, 10, 86);
    // Keep marker clear of left SpeedTape and right AltitudeTape vertical zones
    if (yPct >= 22 && yPct <= 64) {
      if (xPct < 19) xPct = 19;
      else if (xPct > 76) xPct = 76;
    }

    return {
      activeWaypointId: wp.id,
      activeWaypointName: overrideLabel ?? wp.name.toUpperCase(),
      activeWaypointFeature: wp.feature,
      prevWaypointId: prevWp.id,
      routeId,
      routeName: route.name,
      routeColor: route.color,
      horizontalDistanceM,
      horizontalDistanceKm,
      slantDistanceM,
      slantDistanceKm,
      legDistanceKm,
      bearingDeg,
      headingErrorDeg: Math.round(headingErrorDeg),
      etaSec,
      screenVisible: true,
      onScreen,
      xPct,
      yPct,
      edgeAngleDeg,
    };
  }
}
