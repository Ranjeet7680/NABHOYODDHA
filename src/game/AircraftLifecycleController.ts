import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../data/worldData';
import type { FlightLifecycleState, FlightTelemetry } from '../physics/FlightModel';
import { sampleTerrainHeight } from '../world/TerrainHeight';

export interface LifecycleHudInfo {
  state: FlightLifecycleState;
  statusBanner: string;
  startupProgress: number; // 0..1
  canStartEngine: boolean;
  canSkipStartup: boolean;
  canTakeoff: boolean;
  canLandAssist: boolean;
  approachActive: boolean;
  runwayDistanceKm: number;
  runwayAlignmentDeg: number;
  glideStatus: 'GREEN' | 'AMBER' | 'RED';
  landingScoreText: string | null;
}

/**
 * 16-state flight lifecycle state machine managing Hangar Parking, Engine Startup
 * sequence (10-12s), Taxi, Runway Takeoff, Airborne Phases, Interactive Landing
 * Approach, Touchdown Grading, Braking, and Engine Shutdown.
 */
export class AircraftLifecycleController {
  state: FlightLifecycleState = 'CRUISING';
  startupElapsed = 0;
  approachActive = false;
  autoLandingAssist = false;
  landingScoreText: string | null = null;
  private statusBanner = '';

  resetForAirborne(): void {
    this.state = 'CRUISING';
    this.startupElapsed = 0;
    this.approachActive = false;
    this.autoLandingAssist = false;
    this.landingScoreText = null;
    this.statusBanner = '';
  }

  resetForRunway(): void {
    this.state = 'RUNWAY_READY';
    this.startupElapsed = 12;
    this.approachActive = false;
    this.autoLandingAssist = false;
    this.landingScoreText = null;
    this.statusBanner = 'RUNWAY READY — TAKEOFF AUTHORIZED';
  }

  resetForHangar(): void {
    this.state = 'PARKED';
    this.startupElapsed = 0;
    this.approachActive = false;
    this.autoLandingAssist = false;
    this.landingScoreText = null;
    this.statusBanner = 'PARKED IN HANGAR — PRESS START ENGINE';
  }

  beginStartup(): void {
    if (this.state !== 'PARKED') return;
    this.state = 'STARTING';
    this.startupElapsed = 0;
    this.statusBanner = 'SYSTEMS ONLINE';
  }

  skipStartup(): void {
    this.state = 'RUNWAY_READY';
    this.startupElapsed = 12;
    this.statusBanner = 'RUNWAY READY — TAKEOFF AUTHORIZED';
  }

  toggleApproach(): boolean {
    this.approachActive = !this.approachActive;
    if (this.approachActive) {
      this.state = 'APPROACH';
      this.statusBanner = 'APPROACH ACTIVE — ALIGN WITH RUNWAY';
    } else {
      this.autoLandingAssist = false;
      this.state = 'CRUISING';
      this.statusBanner = '';
    }
    return this.approachActive;
  }

  update(
    dt: number,
    pos: THREE.Vector3,
    tel: FlightTelemetry,
  ): {
    cockpitPower: number;
    canopyOpen: boolean;
    navLights: boolean;
    turbineFactor: number;
    controlSweep: number;
    hudInfo: LifecycleHudInfo;
  } {
    let cockpitPower = 1;
    let canopyOpen = false;
    let navLights = true;
    let turbineFactor = 1;
    let controlSweep = 0;

    if (this.state === 'PARKED') {
      cockpitPower = 0;
      canopyOpen = true;
      navLights = false;
      turbineFactor = 0;
      this.statusBanner = 'PARKED IN HANGAR — PRESS START ENGINE (E)';
    } else if (this.state === 'STARTING') {
      this.startupElapsed += dt;
      const t = this.startupElapsed;
      canopyOpen = t < 1.6;
      cockpitPower = THREE.MathUtils.clamp((t - 0.6) / 2.2, 0, 1);
      navLights = t >= 2.2;
      turbineFactor = THREE.MathUtils.clamp((t - 2.0) / 6.0, 0, 0.55);

      if (t < 2.2) this.statusBanner = 'SYSTEMS ONLINE — CLOSING CANOPY';
      else if (t < 5.2) this.statusBanner = 'ENGINE STARTING — SPOOLING TURBINES';
      else if (t < 8.5) this.statusBanner = 'ENGINE IGNITION — STABILIZING';
      else {
        this.statusBanner = 'ENGINE STABLE — READY TO TAXI';
        controlSweep = Math.sin((t - 8.5) * 4.5) * 0.45;
      }

      if (t >= 11.0) {
        this.state = 'ENGINE_IDLE';
        this.statusBanner = 'READY TO TAXI';
      }
    } else if (this.state === 'ENGINE_IDLE') {
      turbineFactor = 0.45;
      if (tel.speedKmh > 12) this.state = 'TAXIING';
    } else if (this.state === 'TAXIING') {
      this.statusBanner = 'TAXIING TO RUNWAY';
      if (tel.speedKmh > 65) this.state = 'TAKEOFF_ROLL';
      else if (tel.speedKmh < 5) this.state = 'RUNWAY_READY';
    } else if (this.state === 'RUNWAY_READY') {
      this.statusBanner = 'RUNWAY READY — TAKEOFF AUTHORIZED';
      if (!tel.onGround) this.state = 'AIRBORNE';
      else if (tel.speedKmh > 40) this.state = 'TAKEOFF_ROLL';
    } else if (this.state === 'TAKEOFF_ROLL') {
      this.statusBanner = 'RUNWAY ACCELERATION';
      if (tel.speedKmh > 190 && tel.pitchDeg > 4 && tel.onGround) this.state = 'ROTATION';
      else if (!tel.onGround) this.state = 'AIRBORNE';
    } else if (this.state === 'ROTATION') {
      this.statusBanner = 'ROTATE — POSITIVE CLIMB';
      if (!tel.onGround) this.state = 'AIRBORNE';
    } else if (this.approachActive) {
      if (tel.onGround) {
        this.state = tel.speedKmh > 35 ? 'BRAKING' : 'TAXI_TO_HANGAR';
        this.landingScoreText = tel.landingGrade ?? 'Smooth Touchdown';
        this.statusBanner =
          tel.speedKmh < 35 ? 'LANDING SUCCESSFUL — RETURN TO HANGAR' : 'BRAKING ON RUNWAY';
      } else if (tel.aglM < 65) {
        this.state = 'LANDING';
        this.statusBanner = 'FINAL LANDING — FLARE GENTLY';
      } else {
        this.state = 'APPROACH';
        this.statusBanner = 'APPROACH ACTIVE';
      }
    } else if (!tel.onGround) {
      if (tel.verticalSpeedMs > 12) this.state = 'CLIMBING';
      else if (tel.aglM < 80 && tel.gearDeployed) this.state = 'LANDING';
      else this.state = 'CRUISING';
      this.statusBanner = '';
    } else if (tel.onGround) {
      this.state = tel.speedKmh > 20 ? 'BRAKING' : 'RUNWAY_READY';
      if (tel.landingGrade) {
        this.landingScoreText = tel.landingGrade;
      }
    }

    // Nearest Runway guidance (Vayu Field / Surya Airbase at 01)
    const rwy = WAYPOINT_BY_ID['01'];
    const rwyY = Math.max(35, sampleTerrainHeight(rwy.x, rwy.z, true));
    const dx = rwy.x - pos.x;
    const dz = rwy.z - pos.z;
    const distKm = Number((Math.hypot(dx, dz) / 1000).toFixed(1));
    const brgDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    let alignErr = Math.abs(brgDeg - tel.headingDeg);
    if (alignErr > 180) alignErr = 360 - alignErr;

    const idealAlt = rwyY + Math.min(900, distKm * 65);
    const altErr = Math.abs(pos.y - idealAlt);
    const glideStatus: 'GREEN' | 'AMBER' | 'RED' =
      alignErr < 18 && altErr < 140 && tel.gearDeployed
        ? 'GREEN'
        : alignErr < 38 && altErr < 280
          ? 'AMBER'
          : 'RED';

    return {
      cockpitPower,
      canopyOpen,
      navLights,
      turbineFactor,
      controlSweep,
      hudInfo: {
        state: this.state,
        statusBanner: this.statusBanner,
        startupProgress: Math.min(1, this.startupElapsed / 11.0),
        canStartEngine: this.state === 'PARKED',
        canSkipStartup: this.state === 'STARTING',
        canTakeoff: this.state === 'RUNWAY_READY' || this.state === 'ENGINE_IDLE',
        canLandAssist: !tel.onGround,
        approachActive: this.approachActive,
        runwayDistanceKm: distKm,
        runwayAlignmentDeg: Math.round(alignErr),
        glideStatus,
        landingScoreText: this.landingScoreText,
      },
    };
  }
}
