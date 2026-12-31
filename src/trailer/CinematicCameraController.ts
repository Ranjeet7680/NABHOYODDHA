import * as THREE from 'three';
import type { ProceduralAircraft } from '../game/aircraft/AircraftBuilder';
import { WAYPOINT_BY_ID } from '../data/worldData';
import { sampleTerrainHeight } from '../world/TerrainHeight';
import type { AircraftPathState } from './AircraftFlightPathController';
import { TRAILER_DURATION_SEC } from './SceneTimeline';

export interface CameraShotState {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  fov: number;
  isCockpit: boolean;
  cameraCut: boolean;
  shakeAmount: number;
}

const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _nozzle = new THREE.Vector3();
const _cockpit = new THREE.Vector3();
const _flybyAnchor = new THREE.Vector3();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Evaluates deterministic, shot-by-shot cinematography across all 18 scenes.
 * Every shot derives from masterTimeSec so timeline scrubbing and 4K60 offline
 * frame export yield identical framing with clean cut boundaries.
 */
export class CinematicCameraController {
  private lastShotId = '';

  evaluate(
    tMaster: number,
    path: AircraftPathState,
    jet: ProceduralAircraft,
    atcTowerPos: THREE.Vector3,
  ): CameraShotState {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, tMaster));

    _fwd.set(0, 0, -1).applyQuaternion(path.quaternion).normalize();
    _up.set(0, 1, 0).applyQuaternion(path.quaternion).normalize();
    _right.set(1, 0, 0).applyQuaternion(path.quaternion).normalize();

    let shotId = 'chase';
    let fov = 56;
    let isCockpit = false;
    let shakeAmount = 0;

    // Helper for aircraft-local camera placement looking at aircraft-local target
    const placeLocal = (
      offsetR: number,
      offsetU: number,
      offsetF: number,
      targetR = 0,
      targetU = 0.2,
      targetF = 0,
      useJetUp = false,
    ) => {
      _camPos
        .copy(path.position)
        .addScaledVector(_right, offsetR)
        .addScaledVector(_up, offsetU)
        .addScaledVector(_fwd, offsetF);
      _lookAt
        .copy(path.position)
        .addScaledVector(_right, targetR)
        .addScaledVector(_up, targetU)
        .addScaledVector(_fwd, targetF);
      _mat.lookAt(_camPos, _lookAt, useJetUp ? _up : _worldUp);
      _quat.setFromRotationMatrix(_mat);
    };

    // ==================== SCENE 01 (00:00 - 00:08) THE AWAKENING ====================
    if (t < 8) {
      shotId = 's01-runway-dolly';
      const u = easeInOut(Math.max(0, (t - 4.0) / 4.0));
      placeLocal(
        THREE.MathUtils.lerp(-18, -10, u),
        THREE.MathUtils.lerp(2.2, 2.8, u),
        THREE.MathUtils.lerp(42, 21, u),
        0,
        0.5,
        -2,
      );
      fov = THREE.MathUtils.lerp(48, 42, u);
    }

    // ==================== SCENE 02 (00:08 - 00:18) MISSION IS LIVE ====================
    else if (t < 10) {
      shotId = 's02-atc';
      const u = (t - 8) / 2;
      _camPos.copy(atcTowerPos).add(new THREE.Vector3(-42 + u * 16, 12 - u * 4, 48 - u * 10));
      _lookAt.copy(atcTowerPos).add(new THREE.Vector3(0, 4, 0));
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 38;
    } else if (t < 12) {
      shotId = 's02-cockpit-glass';
      const u = (t - 10) / 2;
      jet.getCockpitWorldPos(_cockpit);
      _camPos.copy(_cockpit).addScaledVector(_right, 2.6 - u * 0.8).addScaledVector(_up, 0.9).addScaledVector(_fwd, 2.4 - u * 0.7);
      _lookAt.copy(_cockpit).addScaledVector(_fwd, -0.3);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 34;
    } else if (t < 13.6) {
      shotId = 's02-nose-body';
      const u = (t - 12) / 1.6;
      placeLocal(-4.5 + u * 2.2, 0.9, 13.5 - u * 3.0, 0, 0.1, 2.0);
      fov = 40;
    } else if (t < 15.0) {
      shotId = 's02-instruments';
      const u = (t - 13.6) / 1.4;
      jet.getCockpitWorldPos(_cockpit);
      _camPos.copy(_cockpit).addScaledVector(_right, 0.35 - u * 0.2).addScaledVector(_up, 0.25).addScaledVector(_fwd, -0.25);
      _lookAt.copy(_cockpit).addScaledVector(_fwd, 1.4).addScaledVector(_up, -0.18);
      _mat.lookAt(_camPos, _lookAt, _up);
      _quat.setFromRotationMatrix(_mat);
      fov = 44;
    } else if (t < 16.1) {
      shotId = 's02-turbine';
      const u = (t - 15.0) / 1.1;
      jet.getNozzleWorldPos(_nozzle);
      _camPos.copy(_nozzle).addScaledVector(_right, 1.2 - u * 0.4).addScaledVector(_up, 0.35).addScaledVector(_fwd, -3.6);
      _lookAt.copy(_nozzle);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 34;
    } else if (t < 17.0) {
      shotId = 's02-nav-lights';
      const u = (t - 16.1) / 0.9;
      placeLocal(-7.8 + u * 1.4, 1.1, 2.4 - u * 1.6, -4.5, 0.1, -2.5);
      fov = 42;
    } else if (t < 18.0) {
      shotId = 's02-exhaust-glow';
      const u = (t - 17.0) / 1.0;
      placeLocal(1.4 - u * 0.5, 0.25, -10.4 + u * 0.8, 0, -0.1, -6.4);
      fov = 40;
    }

    // ==================== SCENE 03 (00:18 - 00:24) TAKEOFF ====================
    else if (t < 19.35) {
      shotId = 's03-three';
      const u = (t - 18.0) / 1.35;
      placeLocal(-1.1 + u * 0.4, -0.1, -9.2, 0, -0.12, -6.2);
      fov = 36;
      shakeAmount = 0.08;
    } else if (t < 20.95) {
      shotId = 's03-two';
      const u = (t - 19.35) / 1.6;
      placeLocal(-4.2 + u * 0.9, -1.1, -0.8 + u * 1.4, 0, -1.0, 0.6);
      fov = 42;
      shakeAmount = 0.14;
    } else if (t < 22.0) {
      shotId = 's03-one';
      const u = (t - 20.95) / 1.05;
      placeLocal(0, 0.5, -11.5 + u * 1.2, 0, 0, -3.0);
      fov = 46;
      shakeAmount = 0.25;
    } else if (t < 23.05) {
      shotId = 's03-takeoff-track';
      const u = (t - 22.0) / 1.05;
      placeLocal(-9.5 + u * 2.5, -0.4, 8.0 - u * 12.0, 0, 0.2, 0);
      fov = 58 + u * 10;
      shakeAmount = 0.45 + u * 0.3;
    } else if (t < 24.0) {
      shotId = 's03-takeoff-chase';
      const u = (t - 23.05) / 0.95;
      placeLocal(0, 2.8, -19.5 - u * 3.0, 0, 0.6, 12);
      fov = 68 + u * 8;
      shakeAmount = 0.72;
    }

    // ==================== SCENE 04 (00:24 - 00:35) BORN TO FLY ====================
    else if (t < 29.0) {
      shotId = 's04-belly-climb';
      const u = (t - 24.0) / 5.0;
      placeLocal(THREE.MathUtils.lerp(4, -6, u), THREE.MathUtils.lerp(-5.2, -7.8, u), THREE.MathUtils.lerp(-14, -22, u), 0, 1.5, 18);
      fov = 62;
      shakeAmount = 0.35;
    } else if (t < 35.0) {
      shotId = 's04-landscape-cloud-break';
      const u = (t - 29.0) / 6.0;
      placeLocal(THREE.MathUtils.lerp(-12, 14, u), THREE.MathUtils.lerp(5.5, 3.2, u), THREE.MathUtils.lerp(-24, -18, u), 0, 0.5, 25);
      fov = 64;
      shakeAmount = 0.22;
    }

    // ==================== SCENE 05 (00:35 - 00:45) FIRST NABHOYODDHA DROP ====================
    else if (t < 38.4) {
      shotId = 's05-drop1-overhead';
      const u = (t - 35.0) / 3.4;
      // Stationary ahead of jet as jet blasts directly overhead camera
      const midPos = new THREE.Vector3(34650, 318, 32550);
      _camPos.copy(midPos).add(new THREE.Vector3(0, -14, 0));
      _lookAt.copy(path.position);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 58 - Math.sin(u * Math.PI) * 8;
      shakeAmount = Math.exp(-Math.abs(u - 0.5) * 6) * 0.65;
    } else if (t < 41.7) {
      shotId = 's05-drop2-bank';
      const u = (t - 38.4) / 3.3;
      placeLocal(THREE.MathUtils.lerp(13, 18, u), THREE.MathUtils.lerp(3, -3, u), THREE.MathUtils.lerp(-14, 8, u), 0, 0, 4);
      fov = 56;
      shakeAmount = 0.3;
    } else if (t < 45.0) {
      shotId = 's05-drop3-maya';
      const u = (t - 41.7) / 3.3;
      placeLocal(THREE.MathUtils.lerp(-6, 0, u), THREE.MathUtils.lerp(3.2, 2.2, u), THREE.MathUtils.lerp(-22, -13, u), 0, 0.4, 24);
      fov = 66 + u * 8;
      shakeAmount = 0.45;
    }

    // ==================== SCENE 06 (00:45 - 00:55) EXPLORE THE WORLD ====================
    else if (t < 46.7) {
      shotId = 's06-maya-wide';
      placeLocal(24, 16, -28, 0, -2, 14);
      fov = 60;
    } else if (t < 48.4) {
      shotId = 's06-highway-flyby';
      const u = (t - 46.7) / 1.7;
      placeLocal(-20 + u * 8, 5.5, 16 - u * 26, 0, 0, 0);
      fov = 54;
    } else if (t < 50.0) {
      shotId = 's06-hima-wing';
      placeLocal(7.2, 1.2, -3.5, -2.0, 0.1, 18, true);
      fov = 62;
    } else if (t < 51.7) {
      shotId = 's06-aranya-chase';
      placeLocal(4.5, 4.8, -21, 0, 0, 14);
      fov = 58;
    } else if (t < 53.3) {
      shotId = 's06-tara-orbit';
      const u = (t - 51.7) / 1.6;
      placeLocal(-18 + u * 36, 7.5, -16, 0, 0, 4);
      fov = 55;
    } else if (t < 55.0) {
      shotId = 's06-industrial-vayu';
      placeLocal(12, 6, 22, 0, 0, -4);
      fov = 56;
    }

    // ==================== SCENE 07 (00:55 - 01:08) REAL GAMEPLAY REVEAL ====================
    else if (t < 68.0) {
      shotId = 's07-gameplay-chase';
      const u = (t - 55.0) / 13.0;
      const trans = easeInOut(Math.min(1, u * 4));
      placeLocal(
        THREE.MathUtils.lerp(8, 0, trans),
        THREE.MathUtils.lerp(7.5, 4.6, trans),
        THREE.MathUtils.lerp(-28, -22, trans),
        0,
        1.1,
        24,
      );
      fov = 60 + path.afterburnerLevel * 6;
      shakeAmount = 0.22;
    }

    // ==================== SCENE 08 (01:08 - 01:16) CHECKPOINT CHALLENGE ====================
    else if (t < 76.0) {
      shotId = t < 72.5 ? 's08-ring-chase' : 's08-ring-close';
      placeLocal(t < 72.5 ? 0 : -2.2, 4.2, t < 72.5 ? -21 : -17, 0, 1.0, 26);
      fov = 65 + path.afterburnerLevel * 6;
      shakeAmount = 0.35;
    }

    // ==================== SCENE 09 (01:16 - 01:35) POWERFUL CHORUS ====================
    else if (t < 80.5) {
      shotId = 's09-dynamic-chase';
      placeLocal(3.5, 4.4, -22, 0, 0.8, 22);
      fov = 64;
      shakeAmount = 0.32;
    } else if (t < 84.5) {
      shotId = 's09-cockpit';
      isCockpit = true;
      jet.getCockpitWorldPos(_cockpit);
      _camPos.copy(_cockpit);
      _lookAt.copy(_cockpit).addScaledVector(_fwd, 60).addScaledVector(_up, 2);
      _mat.lookAt(_camPos, _lookAt, _up);
      _quat.setFromRotationMatrix(_mat);
      fov = 70;
      shakeAmount = 0.18;
    } else if (t < 88.5) {
      shotId = 's09-wing';
      placeLocal(-6.8, 0.9, -2.5, 1.2, 0, 18, true);
      fov = 62;
      shakeAmount = 0.26;
    } else if (t < 91.5) {
      shotId = 's09-ground-flyby';
      const u = (t - 88.5) / 3.0;
      _flybyAnchor.set(42950, 560, 29400);
      _camPos.copy(_flybyAnchor);
      _lookAt.copy(path.position);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 48 - u * 6;
      shakeAmount = 0.4;
    } else if (t < 95.0) {
      shotId = 's09-orbit';
      const u = (t - 91.5) / 3.5;
      const ang = u * Math.PI * 1.1;
      placeLocal(Math.sin(ang) * 24, 5.5, -Math.cos(ang) * 24, 0, 0, 4);
      fov = 56;
    }

    // ==================== SCENE 10 (01:35 - 02:00) INSTRUMENTAL MONTAGE ====================
    else if (t < 100) {
      shotId = 's10-ocean-low';
      placeLocal(-4.5, 3.2, -19, 0, 0.5, 22);
      fov = 64;
      shakeAmount = 0.35;
    } else if (t < 105) {
      shotId = 's10-maya-over';
      placeLocal(8.5, 6.2, -20, 0, -1, 18);
      fov = 62;
      shakeAmount = 0.28;
    } else if (t < 110) {
      shotId = 's10-mountain-valley';
      placeLocal(0, 4.4, -20, 0, 0.8, 22);
      fov = 65;
      shakeAmount = 0.32;
    } else if (t < 115) {
      shotId = 's10-barrel-roll';
      placeLocal(2.8, 4.0, -21, 0, 0.3, 18, false);
      fov = 60;
      shakeAmount = 0.25;
    } else if (t < 120) {
      shotId = 's10-high-ab';
      placeLocal(-2.2, 2.8, -17, 0, 0.4, 24);
      fov = 68 + ((t - 115) / 5) * 8;
      shakeAmount = 0.48;
    }

    // ==================== SCENE 11 (02:00 - 02:22) RAP & EXTREME SPEED ====================
    else if (t < 142) {
      if (t < 121.4) {
        shotId = 's11-engine-ecu';
        placeLocal(1.8, 0.4, -10.5, 0, -0.1, -5.5);
        fov = 42;
        shakeAmount = 0.5;
      } else if (t < 122.8) {
        shotId = 's11-buildings-bank';
        placeLocal(-10, 4.5, -16, 0, 0, 12);
        fov = 68;
        shakeAmount = 0.45;
      } else if (t < 124.5) {
        shotId = 's11-cloud-pierce';
        placeLocal(0, 2.8, -17, 0, 0.5, 22);
        fov = 72;
        shakeAmount = 0.55;
      } else if (t < 126.0) {
        shotId = 's11-ocean-skim';
        placeLocal(11, -1.8, 12, 0, 0, -2);
        fov = 60;
        shakeAmount = 0.5;
      } else if (t < 127.6) {
        shotId = 's11-gate-cross';
        placeLocal(0, 3.6, -18, 0, 0.6, 26);
        fov = 70;
        shakeAmount = 0.48;
      } else if (t < 129.2) {
        shotId = 's11-mountain-climb';
        placeLocal(-14, -4.5, -18, 0, 1.5, 10);
        fov = 60;
        shakeAmount = 0.38;
      } else if (t < 130.8) {
        shotId = 's11-cockpit-mfd';
        isCockpit = true;
        jet.getCockpitWorldPos(_cockpit);
        _camPos.copy(_cockpit);
        _lookAt.copy(_cockpit).addScaledVector(_fwd, 45).addScaledVector(_up, 1);
        _mat.lookAt(_camPos, _lookAt, _up);
        _quat.setFromRotationMatrix(_mat);
        fov = 68;
        shakeAmount = 0.35;
      } else if (t < 132.4) {
        shotId = 's11-ab-side';
        placeLocal(13, 1.6, -8, 0, 0, 2);
        fov = 56;
        shakeAmount = 0.5;
      } else if (t < 134.5) {
        shotId = 's11-surya-wing';
        placeLocal(6.8, 1.1, -2.5, -1, 0, 18, true);
        fov = 66;
        shakeAmount = 0.42;
      } else if (t < 136.5) {
        shotId = 's11-jal-chase';
        placeLocal(-3.2, 4.2, -19, 0, 0.6, 20);
        fov = 68;
        shakeAmount = 0.45;
      } else if (t < 138.8) {
        shotId = 's11-rudra-front';
        placeLocal(4.8, 2.2, 21, 0, 0, -4);
        fov = 54;
        shakeAmount = 0.4;
      } else {
        shotId = 's11-sun-silhouette';
        placeLocal(-16, -2.5, -20, 0, 1.0, 12);
        fov = 52;
        shakeAmount = 0.25;
      }
    }

    // ==================== SCENE 12 (02:22 - 02:43) EMOTIONAL SEQUENCE ====================
    else if (t < 154.0) {
      shotId = 's12-sunset-orbit';
      const u = (t - 142.0) / 12.0;
      const ang = -0.7 + u * 2.1;
      placeLocal(Math.sin(ang) * 26, 6.5 - u * 1.5, Math.cos(ang) * 26, 0, 0, 2);
      fov = 48;
      shakeAmount = 0.02;
    } else if (t < 163.0) {
      shotId = 's12-silhouette-climb';
      const u = (t - 154.0) / 9.0;
      placeLocal(THREE.MathUtils.lerp(4, 0, u), -6.5 - u * 4.5, -22 - u * 6, 0, 2.5, 22);
      fov = 50;
      shakeAmount = 0.04;
    }

    // ==================== SCENE 13 (02:43 - 02:51) AFTERBURNER AUTHORIZATION ====================
    else if (t < 166.0) {
      shotId = 's13-cockpit-ecu';
      jet.getCockpitWorldPos(_cockpit);
      _camPos.copy(_cockpit).addScaledVector(_right, 0.36).addScaledVector(_up, 0.24).addScaledVector(_fwd, -0.2);
      _lookAt.copy(_cockpit).addScaledVector(_fwd, 1.2).addScaledVector(_up, -0.15);
      _mat.lookAt(_camPos, _lookAt, _up);
      _quat.setFromRotationMatrix(_mat);
      fov = 40;
    } else if (t < 168.4) {
      shotId = 's13-nozzles-ecu';
      const u = (t - 166.0) / 2.4;
      placeLocal(1.4 - u * 0.4, -0.1, -9.8, 0, -0.12, -6.2);
      fov = 34;
    } else if (t < 170.75) {
      shotId = 's13-throttle-ecu';
      const u = (t - 168.4) / 2.35;
      jet.getCockpitWorldPos(_cockpit);
      _camPos.copy(_cockpit).addScaledVector(_right, -0.05).addScaledVector(_up, 0.18).addScaledVector(_fwd, -0.02);
      _lookAt.copy(_cockpit).addScaledVector(_right, -0.28).addScaledVector(_up, -0.25).addScaledVector(_fwd, 0.45 + u * 0.2);
      _mat.lookAt(_camPos, _lookAt, _up);
      _quat.setFromRotationMatrix(_mat);
      fov = 38;
    } else if (t < 171.0) {
      shotId = 's13-ud-chal';
      const u = (t - 170.75) / 0.25;
      placeLocal(0, 2.5, -14.5 - u * 9.0, 0, 0.4, 20);
      fov = 56 + u * 22;
      shakeAmount = 0.85;
    }

    // ==================== SCENE 14 (02:51 - 03:04) MAXIMUM VELOCITY ====================
    else if (t < 176.5) {
      shotId = 's14-rear-chase';
      placeLocal(0, 3.6, -21, 0, 0.6, 26);
      fov = 74;
      shakeAmount = 0.58;
    } else if (t < 181.0) {
      shotId = 's14-side-track';
      const u = (t - 176.5) / 4.5;
      placeLocal(THREE.MathUtils.lerp(18, -16, u), 3.0, THREE.MathUtils.lerp(-14, 6, u), 0, 0, 4);
      fov = 66;
      shakeAmount = 0.48;
    } else if (t < 184.0) {
      shotId = 's14-climb-surge';
      placeLocal(-4.5, 4.0, -20, 0, 0.8, 24);
      fov = 72;
      shakeAmount = 0.52;
    }

    // ==================== SCENE 15 (03:04 - 03:24) FINAL HEROIC CHORUS ====================
    else if (t < 190.0) {
      shotId = 's15-city-explore';
      placeLocal(0, 4.6, -22, 0, 1.0, 24);
      fov = 64;
      shakeAmount = 0.34;
    } else if (t < 197.0) {
      shotId = 's15-vertical-climb';
      const u = (t - 190.0) / 7.0;
      placeLocal(-10 + u * 16, -4.5 + u * 9, -20, 0, 0.5, 20);
      fov = 66;
      shakeAmount = 0.42;
    } else if (t < 201.0) {
      shotId = 's15-flyby';
      _flybyAnchor.set(35500, 620, 27250);
      _camPos.copy(_flybyAnchor);
      _lookAt.copy(path.position);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 52;
      shakeAmount = 0.48;
    } else if (t < 204.0) {
      shotId = 's15-final-approach';
      placeLocal(2.2, 3.8, -19, 0, 0.8, 24);
      fov = 68;
      shakeAmount = 0.36;
    }

    // ==================== SCENE 16 (03:24 - 03:40) THE LEGEND ====================
    else if (t < 208.8) {
      shotId = 's16-front-clouds';
      const u = (t - 204.0) / 4.8;
      placeLocal(-3.2 + u * 6.4, 2.1, 21 - u * 4, 0, 0.2, -4);
      fov = 48;
      shakeAmount = 0.2;
    } else if (t < 212.2) {
      shotId = 's16-side-sunset';
      const u = (t - 208.8) / 3.4;
      placeLocal(21 - u * 3, 1.4, -2 + u * 5, 0, 0, 0);
      fov = 44;
      shakeAmount = 0.16;
    } else if (t < 220.0) {
      shotId = 's16-rear-ab-finish';
      const u = (t - 212.2) / 7.8;
      placeLocal(0, 2.6 + u * 1.4, -18 - u * 4, 0, 0.5, 22);
      fov = 68;
      shakeAmount = 0.45;
    }

    // ==================== SCENE 17 (03:40 - 03:55) LOGO REVEAL ====================
    else if (t < 223.4) {
      shotId = 's17-overhead-transition';
      const u = (t - 220.0) / 3.4;
      _camPos.set(41900, 650, 25400);
      _lookAt.copy(path.position).addScaledVector(_fwd, u * -8);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 52 + u * 12;
      shakeAmount = 0.5;
    } else if (t < 235.0) {
      shotId = 's17-logo-pushin';
      const u = (t - 223.4) / 11.6;
      const wp04 = WAYPOINT_BY_ID['04'];
      _camPos.set(wp04.x, 1200, wp04.z + 200 - u * 180);
      _lookAt.set(wp04.x, 1220, wp04.z - 2000);
      _mat.lookAt(_camPos, _lookAt, _worldUp);
      _quat.setFromRotationMatrix(_mat);
      fov = 46 - u * 4;
    }

    // ==================== SCENE 18 (03:55 - 04:03.6135) END CARD ====================
    else {
      shotId = 's18-endcard-silhouette';
      const u = (t - 235.0) / 8.6135;
      placeLocal(-22 + u * 18, 6 - u * 3, 28 - u * 14, 0, 0, 0);
      fov = 44;
    }

    // Subtle deterministic camera vibration (no random screen-shake jumps)
    if (shakeAmount > 0.01) {
      const vibX = Math.sin(t * 53.1) * 0.06 * shakeAmount;
      const vibY = Math.cos(t * 67.3) * 0.05 * shakeAmount;
      _camPos.addScaledVector(_right, vibX).addScaledVector(_up, vibY);
    }

    // Ensure airborne cameras stay cleanly above terrain/water
    if (t >= 24 && !isCockpit && shotId !== 's17-logo-pushin') {
      const minCamGround = Math.max(0, sampleTerrainHeight(_camPos.x, _camPos.z, true)) + 14;
      if (_camPos.y < minCamGround) _camPos.y = minCamGround;
    }

    const cameraCut = shotId !== this.lastShotId;
    this.lastShotId = shotId;

    return {
      position: _camPos.clone(),
      quaternion: _quat.clone(),
      fov,
      isCockpit,
      cameraCut,
      shakeAmount,
    };
  }
}
