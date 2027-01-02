import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Compass,
  Eye,
  EyeOff,
  Film,
  Gamepad2,
  LogOut,
  Map,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CAMERA_MODES,
  GAME_MODES,
  TIME_OF_DAY_OPTIONS,
  WEATHER_OPTIONS,
  type GameModeId,
  type TimeOfDayId,
  type WeatherId,
} from '../../data/worldData';
import { NabhoyoddhaEngine, type EngineUiSnapshot } from '../../game/NabhoyoddhaEngine';
import { preloadInterstitialAd } from '../../services/adsService';
import {
  acquireScreenWakeLock,
  enforceNativeLandscape,
  releaseScreenWakeLock,
  requestLandscapeFullscreen,
} from '../../services/permissionsService';
import { useGameStore } from '../../store/useGameStore';
import { FlightDeckLoader } from '../../components/ui/FlightDeckLoader';
import { FlightHud } from '../../ui/FlightHud';
import { TouchControls } from '../../ui/TouchControls';

export const GameplayPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const modeParam = (params.get('mode') || '') as GameModeId;
  const wpParam = params.get('wp') || '';
  const runwayStart = params.get('start') === 'runway';

  const {
    profile,
    activeAircraftConfig,
    lobbyState,
    settings,
    selectedMission,
    customRouteWaypoints,
    updateSettings,
    recordFlight,
    discoverWaypoint,
    pushNotification,
  } = useGameStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NabhoyoddhaEngine | null>(null);
  const [snap, setSnap] = useState<EngineUiSnapshot | null>(null);
  const [slowMo, setSlowMo] = useState(false);
  const [showControlsHint, setShowControlsHint] = useState(false);
  const [photoUiHidden, setPhotoUiHidden] = useState(false);
  const [showRotatePrompt, setShowRotatePrompt] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    return isCoarse && window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    void acquireScreenWakeLock();
    void enforceNativeLandscape();
    const onOrientCheck = () => {
      if (window.innerWidth > window.innerHeight) {
        setShowRotatePrompt(false);
      }
      if (!document.hidden) {
        void acquireScreenWakeLock();
      }
    };
    window.addEventListener('resize', onOrientCheck);
    document.addEventListener('visibilitychange', onOrientCheck);
    return () => {
      window.removeEventListener('resize', onOrientCheck);
      document.removeEventListener('visibilitychange', onOrientCheck);
      void releaseScreenWakeLock();
    };
  }, []);

  const requestHorizontalMode = async () => {
    const ok = (await enforceNativeLandscape()) || (await requestLandscapeFullscreen());
    if (ok) {
      setShowRotatePrompt(false);
    } else {
      pushNotification({
        title: 'Rotate Phone Horizontally',
        message: 'Turn your phone sideways (landscape) for the best flight controls.',
        type: 'info',
      });
    }
  };

  const activeMode: GameModeId = GAME_MODES.some((m) => m.id === modeParam)
    ? modeParam
    : selectedMission;

  useEffect(() => {
    void preloadInterstitialAd();
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let engine: NabhoyoddhaEngine | null = null;

    const onResize = () => engine?.handleResize();
    const onVisibility = () => {
      if (document.hidden) engine?.setPaused(true);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    // Free orbit, Right-Mouse Free Look, Optional Mouse Steering, Photo Mode & Wheel Zoom
    let dragging = false;
    let rightFreeLook = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onDown = (e: PointerEvent) => {
      if (!engine) return;
      downX = e.clientX;
      downY = e.clientY;
      if (e.button === 2) {
        rightFreeLook = true;
        engine.input.freeLookActive = true;
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }
      if (engine.cameraRig.mode !== 'free-orbit' && !engine.cameraRig.controller.photoOverride.active) {
        if (e.button === 0 && e.pointerType === 'mouse') {
          engine.fireWeapon();
        }
        return;
      }
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!engine) return;
      if (rightFreeLook) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        engine.cameraRig.addOrbitDrag(dx, dy);
        return;
      }
      if (engine.input.mouseSteeringEnabled && !dragging && e.pointerType === 'mouse') {
        const rect = canvas.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        engine.input.mouseBank = Math.max(-1, Math.min(1, nx));
        engine.input.mousePitch = Math.max(-1, Math.min(1, ny));
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (engine.cameraRig.controller.photoOverride.active) {
        engine.movePhotoCamera(0, 0, 0, -dx * 0.004, -dy * 0.004);
      } else {
        engine.cameraRig.addOrbitDrag(dx, dy);
      }
    };
    const onUp = (e: PointerEvent) => {
      const distMoved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dragging && e.button === 0 && e.pointerType === 'mouse' && distMoved < 5 && engine && !engine.cameraRig.controller.photoOverride.active) {
        engine.fireWeapon();
      }
      dragging = false;
      if (rightFreeLook && engine) {
        rightFreeLook = false;
        engine.input.freeLookActive = false;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!engine) return;
      if (engine.cameraRig.controller.photoOverride.active) {
        engine.movePhotoCamera(-e.deltaY * 0.05, 0, 0);
      } else {
        engine.cameraRig.addOrbitZoom(e.deltaY);
      }
    };

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });

    // Register async-ready proxy hooks immediately so <canvas> mounts in <100ms
    // while deferring heavy WebGL initialization by one animation frame.
    let resolveEngineReady: (() => void) | null = null;
    const engineReady = new Promise<void>((res) => {
      resolveEngineReady = res;
    });
    const proxyHooks = {
      seed: async (v: number) => {
        await engineReady;
        if (window.__THREE_GAME_TEST_HOOKS__ && window.__THREE_GAME_TEST_HOOKS__ !== proxyHooks) {
          return window.__THREE_GAME_TEST_HOOKS__.seed(v);
        }
      },
      setState: async (name: string) => {
        await engineReady;
        if (window.__THREE_GAME_TEST_HOOKS__ && window.__THREE_GAME_TEST_HOOKS__ !== proxyHooks) {
          return window.__THREE_GAME_TEST_HOOKS__.setState(name);
        }
        return { state: name };
      },
      setPausedForScreenshot: async (paused: boolean) => {
        await engineReady;
        if (window.__THREE_GAME_TEST_HOOKS__ && window.__THREE_GAME_TEST_HOOKS__ !== proxyHooks) {
          return window.__THREE_GAME_TEST_HOOKS__.setPausedForScreenshot(paused);
        }
      },
      setReducedMotion: async (enabled: boolean) => {
        await engineReady;
        if (window.__THREE_GAME_TEST_HOOKS__ && window.__THREE_GAME_TEST_HOOKS__ !== proxyHooks) {
          return window.__THREE_GAME_TEST_HOOKS__.setReducedMotion(enabled);
        }
      },
      hideDebugUi: async (hidden: boolean) => {
        await engineReady;
        if (window.__THREE_GAME_TEST_HOOKS__ && window.__THREE_GAME_TEST_HOOKS__ !== proxyHooks) {
          return window.__THREE_GAME_TEST_HOOKS__.hideDebugUi(hidden);
        }
      },
    };
    window.__THREE_GAME_TEST_HOOKS__ = proxyHooks;

    const initTimer = window.setTimeout(() => {
      if (cancelled) return;
      const inst = new NabhoyoddhaEngine(
        canvas,
        (nextSnap) => setSnap(nextSnap),
        (cmd) => {
          if (cmd === 'open-map') navigate('/world-map');
        },
      );
      engine = inst;
      engineRef.current = inst;

      inst.applyFullSettings(settings, profile.selectedLivery);
      inst.setSelectedAircraft(profile.selectedAircraft);
      inst.applyAircraftCustomization(activeAircraftConfig);
      inst.setEquippedFlarePack(lobbyState.equippedFlareId);
      inst.startMode(activeMode, true, runwayStart);
      if (customRouteWaypoints.length > 0 && activeMode === 'free-flight') {
        inst.setCustomRoute(customRouteWaypoints, '#55E6FF');
      }
      if (wpParam && activeMode === 'free-flight') {
        inst.selectFreeWaypoint(wpParam);
      }
      resolveEngineReady?.();

      inst.onWaypointDiscovered = (wpId) => discoverWaypoint(wpId);
      inst.onContextLost = () => navigate('/webgl-error');
      inst.onFlightEnded = (summary) => {
        const flightId = `fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        recordFlight({
          flightId,
          missionId: summary.modeId,
          missionName: summary.routeName,
          durationSec: summary.durationSec,
          distanceKm: summary.distanceKm,
          maxSpeedKmh: summary.maxSpeedKmh,
          checkpointsCompleted: summary.checkpointsCompleted,
          totalCheckpoints: summary.totalCheckpoints,
          stuntScore: summary.stuntScore,
          penaltiesSec: summary.penaltiesSec,
          result: summary.result,
          assisted: summary.assisted,
          stars: summary.stars,
          crashReason: summary.crashReason,
          lastCheckpoint: summary.lastCheckpoint,
          recoveryTip: summary.recoveryTip,
          maxGLoad: summary.maxGLoad,
          minAglOverSea: summary.minAglOverSea,
          enteredClouds: summary.enteredClouds,
          nightFlight: summary.nightFlight,
          adverseWeather: summary.adverseWeather,
          camerasUsedCount: summary.camerasUsedCount,
        });

        if (summary.result === 'completed') {
          navigate('/results/complete');
        } else if (settings.gameplay.autoRestart) {
          inst.resetCurrentMode();
        } else {
          setTimeout(() => navigate('/results/failed'), 900);
        }
      };
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      engine?.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode, wpParam]);

  useEffect(() => {
    engineRef.current?.applyFullSettings(settings, profile.selectedLivery);
  }, [settings, profile.selectedLivery]);

  useEffect(() => {
    engineRef.current?.setEquippedFlarePack(lobbyState.equippedFlareId);
  }, [lobbyState.equippedFlareId]);

  const engine = engineRef.current;

  const handlePhotoCapture = () => {
    if (!engine) return;
    const url = engine.captureScreenshot();
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabhoyoddha-${Date.now()}.png`;
    a.click();
    pushNotification({
      title: 'Photo Captured',
      message: 'High-resolution screenshot saved to downloads.',
      type: 'success',
    });
  };

  const cycleCamera = () => {
    if (!engine || !snap) return;
    const idx = CAMERA_MODES.findIndex((c) => c.id === snap.cameraId);
    engine.setCameraMode(CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id);
  };

  const aspectClass = snap?.photoMode.active
    ? snap.photoMode.aspectRatio === '9:16'
      ? 'mx-auto h-full aspect-[9/16] max-w-full relative border-x border-[#55E6FF]/40 shadow-2xl'
      : snap.photoMode.aspectRatio === '1:1'
        ? 'mx-auto h-full aspect-square max-w-full relative border-x border-[#55E6FF]/40 shadow-2xl'
        : snap.photoMode.aspectRatio === '21:9'
          ? 'my-auto w-full aspect-[21/9] max-h-full relative border-y border-[#55E6FF]/40 shadow-2xl'
          : 'h-full w-full relative'
    : settings.camera.portraitFraming
      ? 'mx-auto h-full aspect-[9/16] max-w-full relative border-x border-[#55E6FF]/35 shadow-2xl'
      : 'h-full w-full relative';

  return (
    <main className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#040810]">
      <div className={aspectClass}>
        <canvas
          ref={canvasRef}
          id="game-canvas"
          aria-label="NABHOYODDHA 3D Fighter Jet Canvas"
          className="block h-full w-full touch-none"
        />

        {!snap && (
          <div className="fixed inset-0 z-50">
            <FlightDeckLoader label="PREPARING FLIGHT DECK..." sublabel="LOADING NILA COAST · VY-01" />
          </div>
        )}

        {showRotatePrompt && snap && (
          <div className="fixed inset-x-3 top-14 z-40 mx-auto flex max-w-md flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-[#071321]/95 px-4 py-3 text-xs text-white shadow-xl backdrop-blur-md">
            <div>
              <div className="font-heading font-bold text-amber-300 uppercase">Horizontal Mode Recommended</div>
              <div className="text-[11px] text-slate-300">Rotate your device to landscape for wide-view flight controls.</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void requestHorizontalMode()}
                className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950"
              >
                Rotate
              </button>
              <button
                type="button"
                onClick={() => setShowRotatePrompt(false)}
                className="rounded-lg border border-white/20 px-2.5 py-1.5 text-slate-300"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {snap && engine && (
          <>
            <FlightHud
              snap={snap}
              muted={settings.audio.muted}
              hudSettings={settings.hud}
              onCycleCamera={cycleCamera}
              onToggleHud={() => engine.toggleHud()}
              onCycleHudMode={() => {
                const order = ['full', 'minimal', 'off'] as const;
                const next = order[(order.indexOf(settings.hud.mode) + 1) % order.length];
                updateSettings({ hud: { ...settings.hud, mode: next } });
              }}
              onToggleAutopilot={() => engine.toggleAutopilot()}
              onToggleBasicUltra={() => engine.toggleBasicUltra()}
              onReset={() => engine.resetCurrentMode()}
              onPause={() => engine.setPaused(true)}
              onToggleMute={() =>
                updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })
              }
              onStartEvolution={() => engine.startMode('graphics-evolution', true)}
              onOpenMap={() => navigate('/world-map')}
              onOpenSettings={() => navigate('/settings')}
              onToggleFullscreen={() => {
                if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
                else void document.exitFullscreen?.();
              }}
              onEnterPhotoMode={() => {
                setPhotoUiHidden(false);
                engine.setPhotoMode(true);
              }}
              onEnterReplay={() => {
                if (!engine.enterReplay()) {
                  pushNotification({
                    title: 'Replay Buffer Empty',
                    message: 'Fly for a couple seconds first to record replay frames.',
                    type: 'info',
                  });
                }
              }}
              onFinishFlight={() => engine.finishCurrentFlight()}
            />

            {!snap.paused && !snap.hudHidden && !snap.photoMode.active && !snap.replay.active && (
              <TouchControls
                input={engine.input}
                cameraRig={engine.cameraRig}
                throttlePct={snap.telemetry.throttlePct}
                afterburnerActive={snap.telemetry.afterburnerActive}
                gearDeployed={snap.telemetry.gearDeployed}
                flareCooldown={snap.flareCooldown}
                autopilot={snap.autopilot}
                onCycleCamera={cycleCamera}
                onToggleAutopilot={() => engine.toggleAutopilot()}
                onToggleGear={() => engine.toggleGear()}
                onDeployFlares={() => engine.deployFlares()}
                onOpenMap={() => navigate('/world-map')}
                onPause={() => engine.setPaused(true)}
                joystickSizePx={settings.controls.joystickSizePx}
                joystickMode={settings.controls.joystickMode}
                opacity={settings.controls.touchOpacity}
                leftHanded={settings.controls.leftHanded}
                hudPositions={settings.controls.hudPositions}
                miniMapProps={{
                  mapDataUrl: snap.miniMapDataUrl,
                  jetX: snap.jetX,
                  jetZ: snap.jetZ,
                  headingDeg: snap.telemetry.headingDeg,
                  activeWaypoints: snap.activeWaypoints,
                  activeGateIndex: snap.activeGateIndex,
                  routeColor: snap.routeColor,
                  distanceKm: snap.navigation.horizontalDistanceKm,
                  showMiniMap: settings.hud.miniMap,
                }}
              />
            )}

            {/* Cinematic Mode Director Bar */}
            {snap.modeId === 'cinematic-mode' && !snap.paused && !snap.hudHidden && (
              <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#55E6FF]/35 bg-[#071321]/85 px-3 py-2 text-[11px] backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    const next = !slowMo;
                    setSlowMo(next);
                    engine.setSlowMotion(next);
                  }}
                  className={`rounded-lg border px-2.5 py-1 font-bold ${
                    slowMo
                      ? 'border-[#FFB341] bg-[#FFB341]/20 text-[#FFB341]'
                      : 'border-white/15 text-slate-300'
                  }`}
                >
                  <Film className="inline h-3.5 w-3.5 mr-1" /> Slow-Mo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      camera: {
                        ...settings.camera,
                        portraitFraming: !settings.camera.portraitFraming,
                      },
                    })
                  }
                  className="rounded-lg border border-white/15 px-2.5 py-1 font-bold text-[#55E6FF]"
                >
                  {settings.camera.portraitFraming ? '9:16' : '16:9'}
                </button>
                <select
                  value={snap.timeOfDay}
                  onChange={(e) => engine.setTimeOfDay(e.target.value as TimeOfDayId)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                >
                  {TIME_OF_DAY_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  value={snap.weather}
                  onChange={(e) => engine.setWeather(e.target.value as WeatherId)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                >
                  {WEATHER_OPTIONS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handlePhotoCapture}
                  className="rounded-lg bg-[#FFB341] px-2.5 py-1 font-bold text-[#071321]"
                >
                  <Camera className="inline h-3.5 w-3.5 mr-1" /> Snap
                </button>
              </div>
            )}

            {/* 120-Second Flight Replay Controls Bar */}
            {snap.replay.active && (
              <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 flex w-[92vw] max-w-xl flex-col gap-2 rounded-2xl border border-[#55E6FF]/45 bg-[#071321]/90 p-3 text-xs backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <span className="font-hud font-bold tracking-wider text-[#55E6FF]">
                    FLIGHT REPLAY ({snap.replay.cursorSec.toFixed(1)}s /{' '}
                    {snap.replay.durationSec.toFixed(1)}s)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[0.25, 0.5, 1, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => engine.setReplayControls({ speed: spd })}
                        className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                          snap.replay.speed === spd
                            ? 'bg-[#FFB341] text-[#071321]'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, snap.replay.durationSec)}
                  step={0.05}
                  value={snap.replay.cursorSec}
                  onChange={(e) =>
                    engine.setReplayControls({
                      playing: false,
                      cursorSec: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#FFB341]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => engine.setReplayControls({ playing: !snap.replay.playing })}
                      className="flex items-center gap-1 rounded-lg bg-[#55E6FF]/20 border border-[#55E6FF]/40 px-3 py-1 font-bold text-[#55E6FF]"
                    >
                      {snap.replay.playing ? (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" /> Play
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => engine.setReplayControls({ restart: true })}
                      className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 font-bold"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#FFB341]" /> Restart
                    </button>
                    <button
                      type="button"
                      onClick={cycleCamera}
                      className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 font-bold"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#55E6FF]" /> Camera
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine.exitReplay()}
                    className="rounded-lg bg-[#FF4848]/25 border border-[#FF4848]/50 px-3 py-1 font-bold text-[#F5F8FF]"
                  >
                    Exit Replay
                  </button>
                </div>
              </div>
            )}

            {/* Cinematic Photo Mode Overlay */}
            {snap.photoMode.active && (
              <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4">
                <div className="flex justify-end gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setPhotoUiHidden((v) => !v)}
                    className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#071321]/85 px-3 py-1.5 text-xs font-bold"
                  >
                    {photoUiHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {photoUiHidden ? 'Show Controls' : 'Hide UI'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.setPhotoMode(false)}
                    className="flex items-center gap-1 rounded-lg border border-[#FF4848]/50 bg-[#071321]/85 px-3 py-1.5 text-xs font-bold text-[#FF4848]"
                  >
                    <X className="h-3.5 w-3.5" /> Exit Photo Mode
                  </button>
                </div>

                {!photoUiHidden && (
                  <div className="pointer-events-auto mx-auto w-full max-w-2xl rounded-2xl border border-[#55E6FF]/35 bg-[#071321]/90 p-4 text-xs backdrop-blur-md space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-hud font-bold tracking-wider text-[#FFB341]">
                        PHOTO STUDIO · DRAG TO LOOK · SCROLL TO DOLLY
                      </span>
                      <div className="flex gap-1.5">
                        {(['16:9', '9:16', '1:1', '21:9'] as const).map((ar) => (
                          <button
                            key={ar}
                            type="button"
                            onClick={() => engine.updatePhotoMode({ aspectRatio: ar })}
                            className={`rounded px-2 py-0.5 font-mono font-bold ${
                              snap.photoMode.aspectRatio === ar
                                ? 'bg-[#FFB341] text-[#071321]'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {ar}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <label className="flex flex-col gap-1">
                        <span>FOV ({snap.photoMode.fov}°)</span>
                        <input
                          type="range"
                          min={24}
                          max={95}
                          value={snap.photoMode.fov}
                          onChange={(e) => engine.updatePhotoMode({ fov: Number(e.target.value) })}
                          className="accent-[#55E6FF]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Roll ({snap.photoMode.rollDeg}°)</span>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          value={snap.photoMode.rollDeg}
                          onChange={(e) => engine.updatePhotoMode({ rollDeg: Number(e.target.value) })}
                          className="accent-[#55E6FF]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Exposure ({snap.photoMode.exposure.toFixed(2)})</span>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.05}
                          value={snap.photoMode.exposure}
                          onChange={(e) => engine.updatePhotoMode({ exposure: Number(e.target.value) })}
                          className="accent-[#FFB341]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Temp ({snap.photoMode.warmth.toFixed(2)})</span>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.1}
                          value={snap.photoMode.warmth}
                          onChange={(e) => engine.updatePhotoMode({ warmth: Number(e.target.value) })}
                          className="accent-[#FFB341]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Contrast ({snap.photoMode.contrast.toFixed(2)})</span>
                        <input
                          type="range"
                          min={0.7}
                          max={1.4}
                          step={0.05}
                          value={snap.photoMode.contrast}
                          onChange={(e) => engine.updatePhotoMode({ contrast: Number(e.target.value) })}
                          className="accent-[#55E6FF]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Saturation ({snap.photoMode.saturation.toFixed(2)})</span>
                        <input
                          type="range"
                          min={0.4}
                          max={1.5}
                          step={0.05}
                          value={snap.photoMode.saturation}
                          onChange={(e) => engine.updatePhotoMode({ saturation: Number(e.target.value) })}
                          className="accent-[#55E6FF]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={snap.timeOfDay}
                          onChange={(e) => engine.setTimeOfDay(e.target.value as TimeOfDayId)}
                          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                        >
                          {TIME_OF_DAY_OPTIONS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={snap.weather}
                          onChange={(e) => engine.setWeather(e.target.value as WeatherId)}
                          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                        >
                          {WEATHER_OPTIONS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={snap.photoMode.motionBlurPreview}
                            onChange={(e) =>
                              engine.updatePhotoMode({ motionBlurPreview: e.target.checked })
                            }
                            className="accent-[#FFB341]"
                          />
                          <span>Blur Preview</span>
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={handlePhotoCapture}
                        className="ny-btn-gold flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
                      >
                        <Camera className="h-4 w-4" /> Capture PNG
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Animated Pause Menu Overlay */}
            {snap.paused && !snap.photoMode.active && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040810]/75 p-4 backdrop-blur-md">
                <div className="ny-panel-metallic w-full max-w-md rounded-2xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold tracking-[0.22em] text-[#FFB341] uppercase">
                        Flight Paused
                      </div>
                      <h2 className="font-heading text-2xl font-black">Cockpit Hold</h2>
                    </div>
                    <Pause className="h-6 w-6 text-[#55E6FF]" />
                  </div>

                  {showControlsHint && (
                    <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs text-slate-300 space-y-1">
                      <div>
                        <strong>Throttle:</strong> W / S · <strong>Afterburner:</strong> Shift ·{' '}
                        <strong>Airbrake:</strong> B / Space
                      </div>
                      <div>
                        <strong>Roll / Pitch / Yaw:</strong> A-D / Up-Down / Q-E
                      </div>
                      <div>
                        <strong>Camera / HUD / Flares:</strong> C / H / F / G
                      </div>
                    </div>
                  )}

                  <div className="mt-5 grid gap-2.5">
                    <button
                      type="button"
                      onClick={() => engine.setPaused(false)}
                      className="ny-btn-gold flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm"
                    >
                      <Play className="h-4 w-4 fill-current" /> Resume Flight
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => engine.resetCurrentMode()}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <RotateCcw className="h-4 w-4 text-[#FFB341]" /> Restart
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoUiHidden(false);
                          engine.setPhotoMode(true);
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Camera className="h-4 w-4 text-[#55E6FF]" /> Photo Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!engine.enterReplay()) {
                            pushNotification({
                              title: 'Replay Buffer Empty',
                              message: 'Fly a few seconds before entering 30s Replay.',
                              type: 'info',
                            });
                          }
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Film className="h-4 w-4 text-[#43E99A]" /> 30s Replay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !settings.controls.gyroscope;
                          if (next) {
                            const reqPerm = (
                              DeviceOrientationEvent as unknown as {
                                requestPermission?: () => Promise<string>;
                              }
                            )?.requestPermission;
                            if (typeof reqPerm === 'function') {
                              void reqPerm()
                                .then((res) => {
                                  const granted = res === 'granted';
                                  updateSettings({ controls: { ...settings.controls, gyroscope: granted } });
                                  if (granted) engine.input.recalibrateTilt();
                                })
                                .catch(() =>
                                  updateSettings({ controls: { ...settings.controls, gyroscope: false } }),
                                );
                              return;
                            }
                            engine.input.recalibrateTilt();
                          }
                          updateSettings({ controls: { ...settings.controls, gyroscope: next } });
                        }}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                          settings.controls.gyroscope
                            ? 'border-[#43E99A]/60 bg-[#43E99A]/15 text-[#43E99A]'
                            : 'border-white/15 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <Compass className="h-4 w-4" /> Gyro: {settings.controls.gyroscope ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowControlsHint((v) => !v)}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Gamepad2 className="h-4 w-4 text-[#55E6FF]" /> Controls
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/world-map')}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Map className="h-4 w-4 text-[#43E99A]" /> World Map
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/settings')}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Settings className="h-4 w-4 text-slate-300" /> Settings
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => engine.startMode('graphics-evolution', true)}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#FFB341]/30 bg-[#FFB341]/10 text-xs font-bold text-[#FFB341] hover:bg-[#FFB341]/20"
                    >
                      <Sparkles className="h-4 w-4" /> 55s Graphics Evolution Tour
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/hangar')}
                      className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#55E6FF]/35 bg-[#55E6FF]/10 text-xs font-bold text-[#55E6FF] hover:bg-[#55E6FF]/20"
                    >
                      <Compass className="h-4 w-4" /> Return to Hangar
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/missions')}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#FF4848]/35 bg-rose-950/35 text-xs font-bold text-rose-200"
                    >
                      <LogOut className="h-4 w-4" /> Exit Mission
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
};
