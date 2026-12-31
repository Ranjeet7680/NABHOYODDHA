import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Download,
  Eye,
  EyeOff,
  Film,
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { NabhoyoddhaEngine } from '../../game/NabhoyoddhaEngine';
import {
  TRAILER_DURATION_SEC,
  TRAILER_SCENES,
} from '../../trailer/SceneTimeline';
import {
  TrailerDirector,
  type TrailerDirectorState,
  type TrailerPreviewQuality,
} from '../../trailer/TrailerDirector';
import { TrailerTextAnimations } from '../../trailer/TrailerTextAnimations';
import {
  VideoExportManager,
  type ExportProgress,
  type ExportResolutionPreset,
} from '../../trailer/VideoExportManager';

function formatTimestamp(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const TrailerPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isHeadlessExport = params.get('export') === '1';
  const isReelMode = params.get('mode') === 'reel';

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const directorRef = useRef<TrailerDirector | null>(null);
  const exportMgrRef = useRef<VideoExportManager | null>(null);

  const [state, setState] = useState<TrailerDirectorState | null>(null);
  const [loading, setLoading] = useState(true);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [controlsHidden, setControlsHidden] = useState(true);
  const [scenesOpen, setScenesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPreset, setExportPreset] = useState<ExportResolutionPreset>('4k60');
  const [quality, setQuality] = useState<TrailerPreviewQuality>(
    isHeadlessExport ? '4k' : '1080p',
  );
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    active: false,
    mode: 'browser-recorder',
    progressPct: 0,
    statusText: '',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let engine: NabhoyoddhaEngine | null = null;
    let director: TrailerDirector | null = null;
    const exportMgr = new VideoExportManager();
    exportMgrRef.current = exportMgr;

    const init = async () => {
      engine = new NabhoyoddhaEngine(canvas, (snap) => {
        director?.notifyEngineSnapshot(snap);
      });
      if (cancelled) {
        engine.dispose();
        return;
      }

      director = new TrailerDirector(engine);
      directorRef.current = director;
      director.onState = (next) => {
        if (!cancelled) setState(next);
      };

      exportMgr.installOfflineHook(director);

      if (isHeadlessExport) {
        const w = Number(params.get('width') || (isReelMode ? 1080 : 3840));
        const h = Number(params.get('height') || (isReelMode ? 1920 : 2160));
        director.audio.setOfflineMode(true);
        director.setExportResolution(w, h);
        if (isReelMode) {
          director.renderReelAtTime(0, 1 / 60);
        } else {
          director.renderAtTime(0, 1 / 60);
        }
        setLoading(false);
        return;
      }

      const res = await director.init();
      if (cancelled) return;
      if (!res.audioLoaded) {
        setAudioError(res.error ?? 'NABHOYODDHA.mp3 not loaded');
      }
      director.startLoop();
      setLoading(false);

      if (params.get('autostart') === '1') {
        void director.play().catch(() => {});
      }
    };

    void init();

    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      cancelled = true;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      exportMgr.abort();
      exportMgr.uninstallOfflineHook();
      director?.dispose();
      engine?.dispose();
      directorRef.current = null;
      exportMgrRef.current = null;
    };
  }, [isHeadlessExport, params]);

  const togglePlay = useCallback(async () => {
    await directorRef.current?.togglePlayPause();
  }, []);

  const restart = useCallback(async () => {
    await directorRef.current?.restart();
  }, []);

  const seekBy = useCallback(async (deltaSec: number) => {
    const dir = directorRef.current;
    if (!dir) return;
    const next = dir.audio.getMasterTimeSec() + deltaSec;
    await dir.seek(next);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      await document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleExit = useCallback(() => {
    directorRef.current?.pause();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/hangar');
    }
  }, [navigate]);

  useEffect(() => {
    if (isHeadlessExport) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        void restart();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        setControlsHidden((v) => !v);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        void seekBy(-5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        void seekBy(5);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (exportOpen) {
          setExportOpen(false);
        } else if (scenesOpen) {
          setScenesOpen(false);
        } else {
          handleExit();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHeadlessExport, togglePlay, restart, toggleFullscreen, seekBy, handleExit, exportOpen, scenesOpen]);

  const handleQualityChange = (q: TrailerPreviewQuality) => {
    setQuality(q);
    directorRef.current?.setPreviewQuality(q);
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const nextMuted = nextVol <= 0.001;
    setMuted(nextMuted);
    directorRef.current?.audio.setVolume(nextVol, nextMuted);
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    directorRef.current?.audio.setVolume(volume, nextMuted);
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !directorRef.current) return;
    setAudioError(null);
    await directorRef.current.audio.loadFromFile(file);
    await directorRef.current.play();
  };

  const startRealtimeExport = async () => {
    const canvas = canvasRef.current;
    const dir = directorRef.current;
    const mgr = exportMgrRef.current;
    if (!canvas || !dir || !mgr) return;
    setExportOpen(false);
    setControlsHidden(true); // Automatically hide all playback controls during recording
    try {
      await mgr.recordRealtimeBrowserCapture(canvas, dir, exportPreset, (p) => {
        setExportProgress(p);
        if (!p.active) {
          setControlsHidden(false);
          dir.setPreviewQuality(quality);
        }
      });
    } catch (err) {
      setControlsHidden(false);
      dir.setPreviewQuality(quality);
      setExportProgress({
        active: false,
        mode: 'browser-recorder',
        progressPct: 0,
        statusText: '',
        error: err instanceof Error ? err.message : 'Export failed',
      });
    }
  };

  const masterT = state?.masterTimeSec ?? 0;
  const pct = (masterT / TRAILER_DURATION_SEC) * 100;
  const showUi = !controlsHidden && !exportProgress.active && !isHeadlessExport;

  return (
    <div className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#040810] text-white">
      {/* Master Viewport (16:9 Trailer or 9:16 Instagram Reel) */}
      <div
        className={
          isReelMode
            ? 'relative aspect-[9/16] h-full max-w-full overflow-hidden bg-black shadow-2xl'
            : 'relative aspect-video max-h-full w-full max-w-[177.78vh] overflow-hidden bg-black shadow-2xl'
        }
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          style={{ width: '100%', height: '100%' }}
        />
        {state && <TrailerTextAnimations state={state} controlsVisible={showUi} />}
      </div>

      {/* Loading Screen */}
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040810]/95 backdrop-blur-md">
          <Film className="h-10 w-10 animate-pulse text-[#55E6FF]" />
          <div className="mt-4 font-heading text-lg font-black tracking-[0.28em] text-white">
            INITIALIZING TRAILER DIRECTOR
          </div>
          <div className="mt-1 font-hud text-xs tracking-[0.24em] text-[#FFB341]">
            PRELOADING WORLD ASSETS &amp; NABHOYODDHA.MP3 (243.61s)
          </div>
        </div>
      )}

      {/* Initial Click-to-Start Banner when loaded & paused at 00:00 */}
      {!loading && !isHeadlessExport && state && !state.playing && masterT < 0.1 && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <button
            type="button"
            onClick={() => void togglePlay()}
            className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#55E6FF]/60 bg-[#071321]/90 px-8 py-4 font-heading text-base font-black tracking-[0.24em] text-white shadow-[0_0_40px_rgba(85,230,255,0.28)] backdrop-blur-md transition hover:scale-105 hover:border-[#FFB341]"
          >
            <Play className="h-6 w-6 fill-[#FFB341] text-[#FFB341]" />
            PLAY TRAILER (04:03)
          </button>
        </div>
      )}

      {/* Invisible-until-hover corner trigger when controls are hidden (press H anytime) */}
      {controlsHidden && !exportProgress.active && !isHeadlessExport && (
        <button
          type="button"
          onClick={() => setControlsHidden(false)}
          aria-label="Show Controls (H)"
          className="fixed right-3 top-3 z-30 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#071321]/75 px-3 py-1 font-hud text-[11px] text-white/80 opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        >
          <Eye className="h-3.5 w-3.5" />
          Controls (H)
        </button>
      )}

      {/* Audio Missing Fallback Prompt */}
      {audioError && !isHeadlessExport && (
        <div className="fixed top-16 left-1/2 z-40 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-amber-400/50 bg-[#071321]/95 px-4 py-2.5 text-xs">
          <span className="text-amber-300">{audioError}</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg bg-[#22D3EE] px-3 py-1 font-bold text-[#04101D]"
          >
            <Upload className="h-3.5 w-3.5" />
            Load NABHOYODDHA.mp3
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => void handleUploadAudio(e)}
          />
        </div>
      )}

      {/* PLAYBACK CONTROLS OVERLAY */}
      {showUi && state && (
        <>
          {/* Top Bar */}
          <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 bg-gradient-to-b from-[#040810]/90 via-[#040810]/55 to-transparent px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExit}
                className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#071321]/85 px-3 py-1.5 font-hud text-xs font-bold tracking-wider text-white hover:border-[#FFB341]"
              >
                <X className="h-4 w-4 text-[#FFB341]" />
                EXIT (ESC)
              </button>
              <div className="hidden sm:block">
                <div className="font-heading text-xs font-black tracking-[0.2em] text-[#55E6FF]">
                  SCENE {String(state.scene.number).padStart(2, '0')} / 18 · {state.scene.title.toUpperCase()}
                </div>
                <div className="font-hud text-[11px] text-slate-300">
                  {state.scene.subtitle} · {state.scene.audioCueNote}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center rounded-xl border border-white/15 bg-[#071321]/85 p-0.5 font-hud text-xs">
                {(['720p', '1080p', '4k'] as TrailerPreviewQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleQualityChange(q)}
                    className={`rounded-lg px-2.5 py-1 font-bold uppercase transition ${
                      quality === q ? 'bg-[#22D3EE] text-[#04101D]' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setScenesOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-xl border border-[#55E6FF]/35 bg-[#071321]/85 px-3 py-1.5 font-hud text-xs font-bold tracking-wider text-[#55E6FF] hover:border-[#FFB341]"
              >
                <ListVideo className="h-4 w-4" />
                SCENES
              </button>

              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-[#FFB341]/50 bg-[#071321]/85 px-3 py-1.5 font-hud text-xs font-bold tracking-wider text-[#FFB341] hover:bg-[#FFB341]/15"
              >
                <Download className="h-4 w-4" />
                EXPORT MP4
              </button>

              <button
                type="button"
                onClick={() => setControlsHidden(true)}
                className="flex items-center gap-1 rounded-xl border border-white/20 bg-[#071321]/85 px-2.5 py-1.5 font-hud text-xs font-bold text-slate-200 hover:border-[#55E6FF]"
                title="Hide All Controls (H)"
              >
                <EyeOff className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Bottom Timeline Scrubber & Transport */}
          <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#040810]/95 via-[#040810]/75 to-transparent px-4 pb-3 pt-6 sm:px-6">
            {/* Timeline Scrubber */}
            <div className="relative mb-2.5 flex items-center gap-3">
              <span className="w-12 font-hud text-xs font-bold tabular-nums text-[#55E6FF]">
                {formatTimestamp(masterT)}
              </span>
              <div className="relative flex-1">
                <input
                  type="range"
                  min={0}
                  max={TRAILER_DURATION_SEC}
                  step={0.05}
                  value={masterT}
                  onChange={(e) => void directorRef.current?.seek(Number(e.target.value))}
                  aria-label="Trailer timeline scrubber"
                  className="h-2 w-full cursor-pointer accent-[#22D3EE]"
                />
                {/* Scene Boundary Ticks */}
                <div className="pointer-events-none relative mt-0.5 h-1.5 w-full">
                  {TRAILER_SCENES.map((s) => (
                    <div
                      key={s.id}
                      className="absolute top-0 h-1.5 w-[1px] bg-white/30"
                      style={{ left: `${(s.startSec / TRAILER_DURATION_SEC) * 100}%` }}
                    />
                  ))}
                  <div
                    className="absolute top-0 h-1 rounded-full bg-[#FFB341]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
              <span className="w-12 text-right font-hud text-xs font-bold tabular-nums text-slate-300">
                04:03
              </span>
            </div>

            {/* Transport Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void togglePlay()}
                  className="flex items-center gap-1.5 rounded-xl bg-[#22D3EE] px-4 py-1.5 font-hud text-xs font-black tracking-wider text-[#04101D] hover:bg-[#55E6FF]"
                >
                  {state.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {state.playing ? 'PAUSE' : 'PLAY'}
                </button>
                <button
                  type="button"
                  onClick={() => void restart()}
                  className="flex items-center gap-1 rounded-xl border border-white/20 bg-[#071321]/85 px-3 py-1.5 font-hud text-xs font-bold text-white hover:border-[#FFB341]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  RESTART (R)
                </button>
                <button
                  type="button"
                  onClick={() => void seekBy(-5)}
                  className="rounded-xl border border-white/15 bg-[#071321]/85 px-2.5 py-1.5 font-hud text-xs font-bold text-slate-200 hover:border-[#55E6FF]"
                >
                  -5s
                </button>
                <button
                  type="button"
                  onClick={() => void seekBy(5)}
                  className="rounded-xl border border-white/15 bg-[#071321]/85 px-2.5 py-1.5 font-hud text-xs font-bold text-slate-200 hover:border-[#55E6FF]"
                >
                  +5s
                </button>
              </div>

              <div className="hidden lg:flex items-center gap-3 font-hud text-[11px] tracking-wider text-slate-400">
                <span>SPACE Play/Pause</span>
                <span>•</span>
                <span>←/→ ±5s</span>
                <span>•</span>
                <span>H Hide UI</span>
                <span>•</span>
                <span>F Fullscreen</span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="rounded-lg border border-white/15 bg-[#071321]/85 p-1.5 text-slate-200 hover:border-[#55E6FF]"
                >
                  {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-[#55E6FF]" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Master audio volume"
                  className="w-24 cursor-pointer accent-[#FFB341]"
                />
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  className="rounded-lg border border-white/15 bg-[#071321]/85 p-1.5 text-slate-200 hover:border-[#55E6FF]"
                  title="Fullscreen (F)"
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* 18-Scene Selector Drawer */}
          {scenesOpen && (
            <div className="fixed right-4 top-16 bottom-24 z-40 w-80 overflow-y-auto rounded-2xl border border-[#55E6FF]/35 bg-[#071321]/95 p-4 backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-heading text-xs font-black tracking-[0.2em] text-[#55E6FF]">
                  18 TRAILER SCENES
                </span>
                <button type="button" onClick={() => setScenesOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {TRAILER_SCENES.map((s) => {
                  const active = s.id === state.scene.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        void directorRef.current?.seek(s.startSec);
                        setScenesOpen(false);
                      }}
                      className={`flex flex-col rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[#FFB341] bg-[#FFB341]/15'
                          : 'border-white/10 bg-white/5 hover:border-[#55E6FF]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-hud text-xs font-bold">
                        <span className={active ? 'text-[#FFB341]' : 'text-white'}>
                          {String(s.number).padStart(2, '0')}. {s.title}
                        </span>
                        <span className="tabular-nums text-[#55E6FF]">{formatTimestamp(s.startSec)}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{s.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Export Modal */}
          {exportOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-2xl border border-[#55E6FF]/40 bg-[#071321] p-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-base font-black tracking-[0.2em] text-white">
                    EXPORT OFFICIAL TRAILER
                  </h2>
                  <button type="button" onClick={() => setExportOpen(false)} className="text-slate-400 hover:text-white">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Target output: <code className="text-[#55E6FF]">NABHOYODDHA_Official_Gameplay_Trailer.mp4</code> (16:9 · 243.61s · synced with NABHOYODDHA.mp3).
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportPreset('4k60')}
                    className={`rounded-xl border p-3 text-left ${
                      exportPreset === '4k60' ? 'border-[#FFB341] bg-[#FFB341]/15' : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <div className="font-heading text-xs font-black text-white">3840 × 2160 · 60 FPS</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">4K Ultra Master</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportPreset('1080p60')}
                    className={`rounded-xl border p-3 text-left ${
                      exportPreset === '1080p60' ? 'border-[#FFB341] bg-[#FFB341]/15' : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <div className="font-heading text-xs font-black text-white">1920 × 1080 · 60 FPS</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Full HD Fallback</div>
                  </button>
                </div>

                <div className="mt-4 rounded-xl border border-[#55E6FF]/25 bg-[#040810] p-3 text-xs">
                  <div className="font-bold text-[#55E6FF]">Deterministic Zero-Drop FFmpeg Export (Recommended)</div>
                  <div className="mt-1 text-slate-300">
                    Renders exact 1/60s frames and muxes H.264 + AAC 320 kbps audio via FFmpeg:
                  </div>
                  <code className="mt-2 block rounded bg-black/70 px-2.5 py-1.5 text-[11px] text-[#FFB341]">
                    {exportPreset === '4k60'
                      ? 'npm run export:trailer -- --width 3840 --height 2160 --fps 60'
                      : 'npm run export:trailer -- --width 1920 --height 1080 --fps 60'}
                  </code>
                </div>

                {exportProgress.error && (
                  <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {exportProgress.error}
                  </div>
                )}

                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportOpen(false)}
                    className="rounded-xl border border-white/20 px-4 py-2 font-hud text-xs font-bold text-slate-300"
                  >
                    CLOSE
                  </button>
                  <button
                    type="button"
                    onClick={() => void startRealtimeExport()}
                    className="flex items-center gap-2 rounded-xl bg-[#22D3EE] px-4 py-2 font-hud text-xs font-black text-[#04101D] hover:bg-[#55E6FF]"
                  >
                    <Download className="h-4 w-4" />
                    RECORD IN BROWSER (REAL-TIME FALLBACK)
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
