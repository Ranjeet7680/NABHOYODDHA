import React from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Gauge,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CAMERA_MODES, GRAPHICS_UPGRADES } from '../data/worldData';
import type { EngineUiSnapshot } from '../game/NabhoyoddhaEngine';
import { MiniMap } from './MiniMap';

interface FlightHudProps {
  snap: EngineUiSnapshot;
  muted: boolean;
  onCycleCamera: () => void;
  onToggleHud: () => void;
  onToggleAutopilot: () => void;
  onToggleBasicUltra: () => void;
  onReset: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onStartEvolution: () => void;
}

const formatClock = (sec: number): string => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
};

export const FlightHud: React.FC<FlightHudProps> = ({
  snap,
  muted,
  onCycleCamera,
  onToggleHud,
  onToggleAutopilot,
  onToggleBasicUltra,
  onReset,
  onPause,
  onToggleMute,
  onStartEvolution,
}) => {
  const { telemetry, targetProjection } = snap;
  const camLabel = CAMERA_MODES.find((c) => c.id === snap.cameraId);

  const headingOffset = (deg: number) => {
    let diff = deg - telemetry.headingDeg;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  };
  const compassTicks = [-30, -15, 0, 15, 30].map((off) => {
    const raw = (Math.round(telemetry.headingDeg / 15) * 15 + off + 360) % 360;
    return { deg: raw, x: headingOffset(raw) * 3.1 };
  });

  if (snap.hudHidden) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex items-start justify-end p-3">
        <button
          type="button"
          onClick={onToggleHud}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/65 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur hover:bg-slate-900"
        >
          <Eye className="h-3.5 w-3.5 text-cyan-300" />
          HUD (H)
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none text-slate-100 font-sans">
      {/* Projected 3D->2D Target Gate Diamond (Handbook p.06) */}
      {snap.started && !snap.modeComplete && targetProjection.visible && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 transition-transform duration-75"
          style={{ left: `${targetProjection.xPct}%`, top: `${targetProjection.yPct}%` }}
        >
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-[0_0_16px_rgba(245,182,66,0.45)]"
            style={{ borderColor: targetProjection.color, backgroundColor: 'rgba(6, 17, 30, 0.55)' }}
          >
            <div
              className="h-2.5 w-2.5 rotate-45"
              style={{ backgroundColor: targetProjection.color }}
            />
          </div>
          <div className="rounded border border-white/15 bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold tracking-wider tabular-nums backdrop-blur-sm">
            <span style={{ color: targetProjection.color }}>{targetProjection.waypointId}</span>{' '}
            {targetProjection.waypointName} <span className="text-slate-400">/</span>{' '}
            {targetProjection.distanceKm.toFixed(1)} km
          </div>
        </div>
      )}

      {/* Center Artificial Horizon Reticle (tilts with bank, pitches with nose) */}
      {snap.started && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-80">
          <div
            className="relative flex items-center justify-center"
            style={{
              transform: `rotate(${-telemetry.rollDeg}deg) translateY(${Math.max(-42, Math.min(42, telemetry.pitchDeg * 1.4))}px)`,
            }}
          >
            <div className="h-[1.5px] w-14 bg-cyan-300/75" />
            <div className="mx-3 h-2.5 w-2.5 rounded-full border border-cyan-300" />
            <div className="h-[1.5px] w-14 bg-cyan-300/75" />
          </div>
        </div>
      )}

      {/* Top Heading Compass Tape + Quick Controls */}
      <div className="flex flex-col gap-1.5 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
        <div className="flex items-start justify-between gap-2">
          {/* Left Top: Mode Pill + Status */}
          <div className="flex flex-col gap-1 max-w-[48vw] sm:max-w-[32vw]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                className="pointer-events-auto flex items-center gap-1 rounded-md border border-white/20 bg-slate-950/75 px-2 py-1 text-[11px] font-bold tracking-wider text-white hover:border-cyan-400/60"
              >
                <Pause className="h-3.5 w-3.5 text-amber-400" />
                HANGAR
              </button>
              <span className="hidden sm:inline rounded bg-slate-950/70 px-2 py-1 text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
                {snap.modeId.replace('-', ' ')}
              </span>
              {snap.basicPreview && (
                <span className="rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  BASIC (G)
                </span>
              )}
            </div>
            <div className="hidden sm:block rounded border border-white/10 bg-slate-950/65 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur-sm">
              {snap.modeStatusText}
            </div>
          </div>

          {/* Desktop Center Top: Compass Tape */}
          <div className="hidden md:flex relative flex-col items-center rounded-md border border-white/15 bg-slate-950/75 px-4 py-1.5 backdrop-blur-sm">
            <div className="relative h-5 w-48 overflow-hidden text-[11px] font-mono tabular-nums">
              {compassTicks.map((t) => (
                <div
                  key={t.deg}
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `calc(50% + ${t.x}px)` }}
                >
                  <div className="h-1.5 w-[1px] bg-slate-400" />
                  <span className="text-[10px] text-slate-300">{String(t.deg).padStart(3, '0')}</span>
                </div>
              ))}
            </div>
            <div className="text-xs font-bold tracking-widest text-amber-400 tabular-nums">
              {String(telemetry.headingDeg).padStart(3, '0')}°
            </div>
          </div>

          {/* Right Top: Camera, Evolution, Basic/Ultra, Audio, HUD, Reset */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Cycle Camera (C)"
              className="flex items-center gap-1 rounded border border-white/15 bg-slate-950/75 px-2 py-1 text-[11px] font-semibold hover:border-cyan-400/60"
            >
              <Camera className="h-3.5 w-3.5 text-cyan-300" />
              <span>{camLabel ? `${camLabel.num} ${camLabel.name}` : snap.cameraId}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutopilot}
              title="Toggle Autopilot (P)"
              className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                snap.autopilot
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/15 bg-slate-950/75 text-slate-300'
              }`}
            >
              AP (P)
            </button>
            <button
              type="button"
              onClick={onStartEvolution}
              title="55s Graphics Evolution (V)"
              className="hidden sm:flex items-center gap-1 rounded border border-white/15 bg-slate-950/75 px-2 py-1 text-[11px] font-semibold hover:border-amber-400/60"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              55s Tour (V)
            </button>
            <button
              type="button"
              onClick={onToggleBasicUltra}
              title="Compare Basic vs Ultra (G)"
              className="hidden lg:flex items-center gap-1 rounded border border-white/15 bg-slate-950/75 px-2 py-1 text-[11px] font-semibold hover:border-amber-400/60"
            >
              <Gauge className="h-3.5 w-3.5 text-amber-300" />
              {snap.basicPreview ? 'Ultra (G)' : 'Basic (G)'}
            </button>
            <button
              type="button"
              onClick={onReset}
              title="Reset Aircraft (R)"
              className="rounded border border-white/15 bg-slate-950/75 p-1.5 hover:border-amber-400/60"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Mute / Unmute Audio"
              className="rounded border border-white/15 bg-slate-950/75 p-1.5 hover:border-cyan-400/60"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-300" />}
            </button>
            <button
              type="button"
              onClick={onToggleHud}
              title="Hide HUD (H)"
              className="rounded border border-white/15 bg-slate-950/75 p-1.5 hover:border-cyan-400/60"
            >
              <EyeOff className="h-3.5 w-3.5 text-slate-300" />
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Centered Compass Strip */}
        <div className="flex md:hidden justify-center">
          <div className="flex items-center gap-3 rounded-md border border-white/15 bg-slate-950/75 px-3 py-1 backdrop-blur-sm">
            <span className="text-xs font-bold tracking-widest text-amber-400 tabular-nums">
              {String(telemetry.headingDeg).padStart(3, '0')}°
            </span>
            <span className="text-[10px] text-slate-300 truncate max-w-[55vw]">{snap.modeStatusText}</span>
          </div>
        </div>
      </div>

      {/* Mode-Specific Center Banners (Warnings, Evolution Timeline, Stunt, Formation, Time Trial) */}
      <div className="mt-3 flex flex-col items-center gap-2 px-4">
        {telemetry.crashed ? (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-rose-500 bg-rose-950/90 px-4 py-2 text-sm font-bold tracking-wider text-rose-200 shadow-lg">
            <span>TERRAIN / WATER IMPACT</span>
            <button
              type="button"
              onClick={onReset}
              className="rounded bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              RESET (R)
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {telemetry.terrainWarning && (
              <div className="animate-pulse rounded border border-rose-400 bg-rose-950/85 px-3 py-0.5 text-xs font-extrabold tracking-widest text-rose-200">
                TERRAIN — PULL UP ({telemetry.aglM}m AGL)
              </div>
            )}
            {telemetry.stallWarning && (
              <div className="animate-pulse rounded border border-amber-400 bg-amber-950/85 px-3 py-0.5 text-xs font-extrabold tracking-widest text-amber-200">
                STALL — ADD THROTTLE
              </div>
            )}
          </div>
        )}

        {/* Graphics Evolution 11-Step 55-Second Progress Strip */}
        {snap.modeId === 'graphics-evolution' && (
          <div className="w-full max-w-2xl rounded-lg border border-cyan-400/35 bg-slate-950/80 p-2.5 backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-amber-300">
                ELEVEN UPGRADES IN FLIGHT ({Math.min(55, Math.floor(snap.evolutionElapsedSec))}s / 55s)
              </span>
              <span className="text-cyan-300">
                {snap.evolutionActiveStep > 0
                  ? `${String(snap.evolutionActiveStep).padStart(2, '0')} ${GRAPHICS_UPGRADES[snap.evolutionActiveStep - 1]?.name}`
                  : '00 Basic Baseline'}
              </span>
            </div>
            <div className="grid grid-cols-11 gap-1">
              {GRAPHICS_UPGRADES.map((u) => {
                const active = snap.evolutionActiveStep >= u.id && !snap.basicPreview;
                return (
                  <div key={u.id} title={`${u.name}: ${u.description}`} className="flex flex-col items-center gap-0.5">
                    <div
                      className={`h-1.5 w-full rounded-full transition-colors ${
                        active ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,182,66,0.8)]' : 'bg-slate-700'
                      }`}
                    />
                    <span className={`text-[9px] font-mono ${active ? 'text-amber-200' : 'text-slate-500'}`}>
                      {String(u.id).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Time Trial / Stunt / Formation compact readout */}
        {snap.modeId === 'time-trial' && (
          <div className="flex items-center gap-4 rounded-md border border-rose-400/40 bg-slate-950/75 px-3.5 py-1 text-xs font-mono tabular-nums">
            <span>RAW {formatClock(snap.modeTimerSec)}</span>
            <span className="text-rose-300">MISSED {snap.missedGates} (+{snap.penaltySec}s)</span>
            <span className="font-bold text-amber-300">
              TOTAL {formatClock(snap.modeTimerSec + snap.penaltySec)}
            </span>
          </div>
        )}

        {snap.modeId === 'stunt-mode' && (
          <div className="flex items-center gap-3 rounded-md border border-cyan-400/40 bg-slate-950/75 px-3.5 py-1 text-xs font-semibold">
            <span className="text-amber-300">STARS: {'★'.repeat(snap.stuntStars)}{'☆'.repeat(3 - snap.stuntStars)}</span>
            <span className="text-cyan-200 uppercase">PHASE: {snap.stuntPhase}</span>
          </div>
        )}

        {snap.modeId === 'formation-flight' && (
          <div className="flex items-center gap-3 rounded-md border border-cyan-400/40 bg-slate-950/75 px-3.5 py-1 text-xs font-mono tabular-nums">
            <span className={snap.formationInSlot ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
              SLOT {snap.formationDistM}m
            </span>
            <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-cyan-400 transition-all"
                style={{ width: `${Math.min(100, (snap.formationHoldSec / 30) * 100)}%` }}
              />
            </div>
            <span className="text-amber-300">{snap.formationHoldSec.toFixed(1)} / 30s</span>
          </div>
        )}
      </div>

      {/* Left Speed Tape & Right Altitude Tape (Handbook p.06) */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 sm:left-6 flex flex-col gap-2">
        <div className="rounded-md border border-white/15 bg-slate-950/75 px-3 py-2 backdrop-blur-sm">
          <div className="text-[10px] font-bold tracking-widest text-cyan-300">SPEED</div>
          <div className="text-2xl font-extrabold tracking-tight tabular-nums">{telemetry.speedKmh}</div>
          <div className="text-[10px] text-slate-400">km/h</div>
        </div>
      </div>

      <div className="absolute right-3 top-1/2 -translate-y-1/2 sm:right-6 flex flex-col gap-2 text-right">
        <div className="rounded-md border border-white/15 bg-slate-950/75 px-3 py-2 backdrop-blur-sm">
          <div className="text-[10px] font-bold tracking-widest text-cyan-300">ALT</div>
          <div className="text-2xl font-extrabold tracking-tight tabular-nums">{telemetry.altitudeM}</div>
          <div className="text-[10px] text-slate-400">m MSL</div>
        </div>
      </div>

      {/* Bottom Left: THR, G, V/S & Bottom Right: Mini-map */}
      <div className="fixed bottom-3 left-3 right-3 sm:bottom-5 sm:left-6 sm:right-6 flex items-end justify-between">
        <div className="rounded-md border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-mono tabular-nums backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <span>
              THR <strong className={telemetry.afterburnerActive ? 'text-amber-400' : 'text-white'}>{telemetry.afterburnerActive ? 'AB' : `${telemetry.throttlePct}%`}</strong>
            </span>
            <span>
              G <strong>{telemetry.gLoad >= 0 ? `+${telemetry.gLoad.toFixed(1)}` : telemetry.gLoad.toFixed(1)}</strong>
            </span>
            <span className="hidden sm:inline text-slate-400">{snap.fps} FPS</span>
          </div>
          <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full ${telemetry.afterburnerActive ? 'bg-amber-400' : 'bg-cyan-400'}`}
              style={{ width: `${telemetry.afterburnerActive ? 100 : telemetry.throttlePct}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] text-slate-300">
            V/S {telemetry.verticalSpeedMs >= 0 ? `+${telemetry.verticalSpeedMs}` : telemetry.verticalSpeedMs} m/s · Gate {Math.min(snap.activeGateIndex + 1, snap.totalGates)}/{snap.totalGates}
          </div>
        </div>

        <MiniMap
          mapDataUrl={snap.miniMapDataUrl}
          jetX={snap.jetX}
          jetZ={snap.jetZ}
          headingDeg={telemetry.headingDeg}
          activeWaypoints={snap.activeWaypoints}
          activeGateIndex={snap.activeGateIndex}
          routeColor={snap.routeColor}
        />
      </div>
    </div>
  );
};
