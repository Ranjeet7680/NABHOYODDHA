import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, Compass, Film, Gamepad2, LogOut, Map, Pause, Play, RotateCcw, Settings, Sparkles } from 'lucide-react';
import {
  CAMERA_MODES,
  GAME_MODES,
  TIME_OF_DAY_OPTIONS,
  type GameModeId,
  type TimeOfDayId,
  type WeatherId,
} from '../../data/worldData';
import { NabhoyoddhaEngine, type EngineUiSnapshot } from '../../game/NabhoyoddhaEngine';
import { preloadInterstitialAd } from '../../services/adsService';
import { useGameStore } from '../../store/useGameStore';
import { FlightHud } from '../../ui/FlightHud';
import { TouchControls } from '../../ui/TouchControls';

export const GameplayPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const modeParam = (params.get('mode') || '') as GameModeId;
  const wpParam = params.get('wp') || '';

  const {
    profile,
    settings,
    selectedMission,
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

  const activeMode: GameModeId = GAME_MODES.some((m) => m.id === modeParam) ? modeParam : selectedMission;

  useEffect(() => {
    void preloadInterstitialAd();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NabhoyoddhaEngine(
      canvas,
      (nextSnap) => setSnap(nextSnap),
      (cmd) => {
        if (cmd === 'open-map') navigate('/world-map');
      },
    );
    engineRef.current = engine;

    engine.applyFullSettings(settings, profile.selectedLivery);
    engine.startMode(activeMode, true);
    if (wpParam && activeMode === 'free-flight') {
      engine.selectFreeWaypoint(wpParam);
    }

    engine.onWaypointDiscovered = (wpId) => discoverWaypoint(wpId);
    engine.onContextLost = () => navigate('/webgl-error');
    engine.onFlightEnded = (summary) => {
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
        engine.resetCurrentMode();
      } else {
        setTimeout(() => navigate('/results/failed'), 900);
      }
    };

    const onResize = () => engine.handleResize();
    const onVisibility = () => {
      if (document.hidden) engine.setPaused(true);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    // Free orbit drag & wheel zoom
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      if (engine.cameraRig.mode !== 'free-orbit') return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      engine.cameraRig.addOrbitDrag(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e: WheelEvent) => {
      if (engine.cameraRig.mode === 'free-orbit') engine.cameraRig.addOrbitZoom(e.deltaY);
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode, wpParam]);

  // Keep live settings & livery synchronized into running engine
  useEffect(() => {
    engineRef.current?.applyFullSettings(settings, profile.selectedLivery);
  }, [settings, profile.selectedLivery]);

  const engine = engineRef.current;

  const handlePhotoCapture = () => {
    if (!engine) return;
    const url = engine.captureScreenshot();
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabhoyoddha-${Date.now()}.png`;
    a.click();
    pushNotification({ title: 'Photo Captured', message: 'Screenshot saved to downloads.', type: 'success' });
  };

  const cycleCamera = () => {
    if (!engine || !snap) return;
    const idx = CAMERA_MODES.findIndex((c) => c.id === snap.cameraId);
    engine.setCameraMode(CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id);
  };

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#040810]">
      <div
        className={
          settings.camera.portraitFraming
            ? 'mx-auto h-full aspect-[9/16] max-w-full relative border-x border-cyan-400/35 shadow-2xl'
            : 'h-full w-full relative'
        }
      >
        <canvas
          ref={canvasRef}
          id="game-canvas"
          aria-label="NABHOYODDHA 3D Fighter Jet Canvas"
          className="block h-full w-full touch-none"
        />

        {snap && engine && (
          <>
            <FlightHud
              snap={snap}
              muted={settings.audio.muted}
              onCycleCamera={cycleCamera}
              onToggleHud={() => engine.toggleHud()}
              onToggleAutopilot={() => engine.toggleAutopilot()}
              onToggleBasicUltra={() => engine.toggleBasicUltra()}
              onReset={() => engine.resetCurrentMode()}
              onPause={() => engine.setPaused(true)}
              onToggleMute={() =>
                updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })
              }
              onStartEvolution={() => engine.startMode('graphics-evolution', true)}
            />

            {!snap.paused && !snap.hudHidden && (
              <TouchControls
                input={engine.input}
                onCycleCamera={cycleCamera}
                onToggleAutopilot={() => engine.toggleAutopilot()}
                autopilot={snap.autopilot}
                joystickSize={settings.controls.joystickSize}
                opacity={settings.controls.touchOpacity}
                leftHanded={settings.controls.leftHanded}
              />
            )}

            {/* Cinematic Mode Quick Director Bar */}
            {snap.modeId === 'cinematic-mode' && !snap.paused && !snap.hudHidden && (
              <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-slate-950/85 px-3 py-2 text-[11px] backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    const next = !slowMo;
                    setSlowMo(next);
                    engine.setSlowMotion(next);
                  }}
                  className={`rounded-lg border px-2.5 py-1 font-bold ${slowMo ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/15 text-slate-300'}`}
                >
                  <Film className="inline h-3.5 w-3.5 mr-1" /> Slow-Mo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      camera: { ...settings.camera, portraitFraming: !settings.camera.portraitFraming },
                    })
                  }
                  className="rounded-lg border border-white/15 px-2.5 py-1 font-bold text-cyan-200"
                >
                  {settings.camera.portraitFraming ? '9:16' : '16:9'}
                </button>
                <select
                  value={snap.timeOfDay}
                  onChange={(e) => engine.setTimeOfDay(e.target.value as TimeOfDayId)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                >
                  {TIME_OF_DAY_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
                <select
                  value={snap.weather}
                  onChange={(e) => engine.setWeather(e.target.value as WeatherId)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 capitalize"
                >
                  <option value="clear">Clear</option>
                  <option value="rain">Rain</option>
                  <option value="snow">Snow</option>
                  <option value="storm">Storm</option>
                </select>
                <button
                  type="button"
                  onClick={handlePhotoCapture}
                  className="rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-slate-950"
                >
                  <Camera className="inline h-3.5 w-3.5 mr-1" /> Snap
                </button>
              </div>
            )}

            {/* Animated Pause Menu Overlay */}
            {snap.paused && (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040810]/75 p-4 backdrop-blur-md">
                <div className="ny-panel-metallic w-full max-w-md rounded-2xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold tracking-[0.22em] text-amber-400 uppercase">Flight Paused</div>
                      <h2 className="font-heading text-2xl font-black">Cockpit Hold</h2>
                    </div>
                    <Pause className="h-6 w-6 text-cyan-300" />
                  </div>

                  {showControlsHint && (
                    <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs text-slate-300 space-y-1">
                      <div><strong>Throttle:</strong> W / S · <strong>Boost:</strong> Shift</div>
                      <div><strong>Roll / Pitch / Yaw:</strong> A-D / Up-Down / Q-E</div>
                      <div><strong>Camera / HUD / Evolution:</strong> C / H / V / G</div>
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
                        <RotateCcw className="h-4 w-4 text-amber-300" /> Restart
                      </button>
                      <button
                        type="button"
                        onClick={handlePhotoCapture}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Camera className="h-4 w-4 text-cyan-300" /> Photo Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowControlsHint((v) => !v)}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Gamepad2 className="h-4 w-4 text-cyan-300" /> Controls
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/world-map')}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Map className="h-4 w-4 text-emerald-300" /> World Map
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/settings')}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Settings className="h-4 w-4 text-slate-300" /> Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => engine.startMode('graphics-evolution', true)}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold hover:bg-white/10"
                      >
                        <Sparkles className="h-4 w-4 text-amber-300" /> 55s Tour
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/hangar')}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      <Compass className="h-4 w-4" /> Return to Hangar
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/missions')}
                      className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/35 text-xs font-bold text-rose-200"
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
