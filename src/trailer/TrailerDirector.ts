import * as THREE from 'three';
import type { EngineUiSnapshot, NabhoyoddhaEngine } from '../game/NabhoyoddhaEngine';
import { AircraftFlightPathController } from './AircraftFlightPathController';
import { AudioSyncManager, type AudioSyncMetrics } from './AudioSyncManager';
import { CinematicCameraController } from './CinematicCameraController';
import { CinematicEffects } from './CinematicEffects';
import { EnvironmentController } from './EnvironmentController';
import { mapReelTime, REEL_DURATION_SEC } from './ReelTimeline';
import {
  getActiveTextCues,
  getSceneAtTime,
  TRAILER_DURATION_SEC,
  TRAILER_HERO_AIRCRAFT_ID,
  type TrailerSceneDef,
  type TrailerTextCue,
} from './SceneTimeline';

export type TrailerPreviewQuality = '720p' | '1080p' | '4k';

export interface TrailerDirectorState {
  masterTimeSec: number;
  textTimeSec?: number;
  portrait?: boolean;
  durationSec: number;
  playing: boolean;
  audioReady: boolean;
  scene: TrailerSceneDef;
  textCues: TrailerTextCue[];
  showGameplayHud: boolean;
  hudRevealAlpha: number;
  blackFadeOpacity: number;
  beatPulse: number;
  missionBannerText: string | null;
  audioMetrics: AudioSyncMetrics;
  engineSnap: EngineUiSnapshot | null;
}

const _atcPos = new THREE.Vector3();

/**
 * Coordinates the master audio clock, 18-scene timeline, real-time 3D world/aircraft,
 * cinematography, atmospheric lighting, post-FX, and HUD/typography state.
 */
export class TrailerDirector {
  readonly audio = new AudioSyncManager();
  readonly flightPath = new AircraftFlightPathController();
  readonly cameraCtrl = new CinematicCameraController();
  readonly envCtrl = new EnvironmentController();
  readonly effects = new CinematicEffects();

  private rafId = 0;
  private lastPerfNow = 0;
  private latestEngineSnap: EngineUiSnapshot | null = null;
  private previewQuality: TrailerPreviewQuality = '1080p';
  private lastFrameTimeSec = 0;

  onState?: (state: TrailerDirectorState) => void;
  onEngineReady?: () => void;

  constructor(private readonly engine: NabhoyoddhaEngine) {
    this.engine.setTrailerMode(true);
    this.engine.setSelectedAircraft(TRAILER_HERO_AIRCRAFT_ID);
    this.effects.attach(this.engine.getThreeScene());
  }

  async init(): Promise<{ audioLoaded: boolean; error?: string }> {
    try {
      await this.audio.preload();
      this.applyQualityResolution(this.previewQuality);
      this.renderAtTime(0, 1 / 60);
      this.onEngineReady?.();
      return { audioLoaded: true };
    } catch (err) {
      this.applyQualityResolution(this.previewQuality);
      this.renderAtTime(0, 1 / 60);
      return {
        audioLoaded: false,
        error: err instanceof Error ? err.message : 'Failed to preload NABHOYODDHA.mp3',
      };
    }
  }

  setPreviewQuality(q: TrailerPreviewQuality): void {
    this.previewQuality = q;
    this.applyQualityResolution(q);
    this.renderAtTime(this.audio.getMasterTimeSec(), 1 / 60);
  }

  getPreviewQuality(): TrailerPreviewQuality {
    return this.previewQuality;
  }

  private applyQualityResolution(q: TrailerPreviewQuality): void {
    if (q === '4k') {
      this.engine.setTrailerFixedResolution(3840, 2160);
    } else if (q === '1080p') {
      this.engine.setTrailerFixedResolution(1920, 1080);
    } else {
      this.engine.setTrailerFixedResolution(1280, 720);
    }
  }

  setExportResolution(width: number, height: number): void {
    this.engine.setTrailerFixedResolution(width, height);
  }

  notifyEngineSnapshot(snap: EngineUiSnapshot): void {
    this.latestEngineSnap = snap;
  }

  startLoop(): void {
    if (this.rafId) return;
    this.lastPerfNow = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastPerfNow) / 1000));
      this.lastPerfNow = now;
      const t = this.audio.getMasterTimeSec();
      this.renderAtTime(t, this.audio.isPlaying() ? dt : 0);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  async play(): Promise<void> {
    await this.audio.play();
    this.startLoop();
  }

  pause(): void {
    this.audio.pause();
    this.renderAtTime(this.audio.getMasterTimeSec(), 0);
  }

  async togglePlayPause(): Promise<void> {
    if (this.audio.isPlaying()) {
      this.pause();
    } else {
      await this.play();
    }
  }

  async restart(): Promise<void> {
    await this.audio.restart();
    this.renderAtTime(0, 1 / 60);
  }

  async seek(sec: number): Promise<void> {
    await this.audio.seek(sec);
    this.renderAtTime(this.audio.getMasterTimeSec(), 1 / 60);
  }

  renderReelAtTime(reelSec: number, dtOverride?: number): TrailerDirectorState {
    const r = Math.max(0, Math.min(REEL_DURATION_SEC, reelSec));
    const mapped = mapReelTime(r);
    return this.renderAtTime(mapped.masterTimeSec, dtOverride, {
      portrait: true,
      hudOverride: mapped.hudActive,
      fadeOverride: mapped.fadeOpacityOverride,
      overrideTextCues: mapped.overrideTextCues,
      textTimeSec: r,
    });
  }

  /**
   * Renders one exact deterministic frame at `masterTimeSec` (used by both live RAF and FFmpeg export).
   */
  renderAtTime(
    masterTimeSec: number,
    dtOverride?: number,
    opts?: {
      portrait?: boolean;
      hudOverride?: boolean;
      fadeOverride?: number;
      overrideTextCues?: TrailerTextCue[];
      textTimeSec?: number;
    },
  ): TrailerDirectorState {
    const t = Math.max(0, Math.min(TRAILER_DURATION_SEC, masterTimeSec));
    const dt =
      dtOverride !== undefined
        ? dtOverride
        : Math.max(0, Math.min(0.05, Math.abs(t - this.lastFrameTimeSec)));
    this.lastFrameTimeSec = t;

    const scene = getSceneAtTime(t);
    const textCues = opts?.overrideTextCues ?? getActiveTextCues(t);
    const path = this.flightPath.evaluate(t);
    const env = this.envCtrl.evaluate(t);
    const jet = this.engine.getHeroJet();

    // Update hero jet world transform before camera queries cockpit/nozzle sockets
    jet.group.position.copy(path.position);
    jet.group.quaternion.copy(path.quaternion);
    jet.group.updateMatrixWorld(true);
    this.engine.getVayuAtcTowerPos(_atcPos);

    const cam = this.cameraCtrl.evaluate(t, path, jet, _atcPos);
    const effectiveFov = opts?.portrait ? Math.min(86, cam.fov + 12) : cam.fov;
    const post = this.effects.evaluatePost(t, path.speedMs, path.afterburnerLevel);
    this.effects.update3DParticles(t, cam.position, cam.quaternion);

    const audioMetrics = this.audio.sampleMetrics();
    this.audio.updateSubtleAircraftSfx(path.throttle, path.afterburnerLevel, !path.hideJet && t >= 15);
    const showHud = opts?.hudOverride !== undefined ? opts.hudOverride : scene.showGameplayHud;

    this.engine.stepTrailerFrame({
      dt,
      simTime: t,
      aircraftId: TRAILER_HERO_AIRCRAFT_ID,
      jetPosition: path.position,
      jetQuaternion: path.quaternion,
      jetVelocity: path.velocity,
      speedMs: path.speedMs,
      throttle: path.throttle,
      afterburner: path.afterburner,
      afterburnerLevel: path.afterburnerLevel,
      transonicIntensity: path.transonicIntensity,
      rollInput: path.rollInput,
      pitchInput: path.pitchInput,
      yawInput: path.yawInput,
      gLoad: path.gLoad,
      aoaDeg: path.aoaDeg,
      gearDeployed: path.gearDeployed,
      flapsDeployed: path.flapsDeployed,
      landingLights: path.landingLights,
      wheelCompression: path.wheelCompression,
      cockpitPower: path.cockpitPower,
      cockpitAlertAmber: path.cockpitAlertAmber,
      navLightsEnabled: path.navLightsEnabled,
      canopyOpen: path.canopyOpen,
      hideJet: path.hideJet,
      cameraPosition: cam.position,
      cameraQuaternion: cam.quaternion,
      cameraFov: effectiveFov,
      cameraCut: cam.cameraCut,
      isCockpit: cam.isCockpit,
      timeOfDay: env.timeOfDay,
      weather: env.weather,
      sunElevOverrideDeg: env.sunElevOverrideDeg,
      sunAzimuthOverrideDeg: env.sunAzimuthOverrideDeg,
      exposureOverride: env.exposureOverride,
      cloudDensityOverride: env.cloudDensityOverride,
      showRouteGates: path.showRouteGates,
      routeWaypoints: path.routeWaypoints,
      routeColor: path.routeColor,
      activeGateIndex: path.activeGateIndex,
      triggerGateBurstIndex: path.triggerGateBurstIndex,
      triggerFlares: path.triggerFlares,
      triggerTakeoffDust: path.triggerTakeoffDust,
      postOverrides: {
        bloomStrength: post.bloomStrength,
        godRays: post.godRays,
        anamorphic: post.anamorphic,
        ssr: post.ssr,
        motionBlurIntensity: post.motionBlurIntensity,
        chromaticAberration: post.chromaticAberration,
        warmth: post.warmth,
        contrast: post.contrast,
        saturation: post.saturation,
        vignette: post.vignette,
        speedVignette: post.speedVignette,
      },
      emitHudSnapshot: showHud,
    });

    // Smooth HUD fade-in at Scene 07 (00:55..00:56.8) and clean removal at Scene 12 / 17
    let hudRevealAlpha = 0;
    if (showHud) {
      if (opts?.hudOverride !== undefined) {
        hudRevealAlpha = 1;
      } else if (t >= 55 && t < 56.8) {
        hudRevealAlpha = (t - 55) / 1.8;
      } else if (t >= 171 && t < 172.0) {
        hudRevealAlpha = t - 171;
      } else {
        hudRevealAlpha = 1;
      }
    }

    const state: TrailerDirectorState = {
      masterTimeSec: t,
      textTimeSec: opts?.textTimeSec ?? t,
      portrait: Boolean(opts?.portrait),
      durationSec: TRAILER_DURATION_SEC,
      playing: this.audio.isPlaying(),
      audioReady: this.audio.isReady(),
      scene,
      textCues,
      showGameplayHud: showHud,
      hudRevealAlpha,
      blackFadeOpacity: opts?.fadeOverride !== undefined ? opts.fadeOverride : post.blackFadeOpacity,
      beatPulse: audioMetrics.beatPulse,
      missionBannerText: path.missionBannerText,
      audioMetrics,
      engineSnap: this.latestEngineSnap,
    };

    this.onState?.(state);
    return state;
  }

  dispose(): void {
    this.stopLoop();
    this.audio.dispose();
    this.effects.dispose();
    this.engine.setTrailerMode(false);
  }
}
