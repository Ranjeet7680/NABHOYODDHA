import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass as CompassIcon,
  Eye,
  EyeOff,
  Film,
  Gauge,
  Map as MapIcon,
  Maximize2,
  MoreHorizontal,
  Pause,
  RotateCcw,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AltitudeTape } from '../components/hud/AltitudeTape';
import { ArtificialHorizon } from '../components/hud/ArtificialHorizon';
import { Compass } from '../components/hud/Compass';
import { EnginePanel } from '../components/hud/EnginePanel';
import { FlightWarnings } from '../components/hud/FlightWarnings';
import { Radar } from '../components/hud/Radar';
import { SpeedTape } from '../components/hud/SpeedTape';
import { WaypointMarker } from '../components/hud/WaypointMarker';
import { CAMERA_MODES, GRAPHICS_UPGRADES } from '../data/worldData';
import type { EngineUiSnapshot } from '../game/NabhoyoddhaEngine';
import type { FullSettings } from '../types/game';

interface FlightHudProps {
  snap: EngineUiSnapshot;
  muted: boolean;
  hudSettings?: FullSettings['hud'];
  onCycleCamera: () => void;
  onToggleHud: () => void;
  onCycleHudMode?: () => void;
  onToggleAutopilot: () => void;
  onToggleBasicUltra: () => void;
  onReset: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onStartEvolution: () => void;
  onOpenMap?: () => void;
  onOpenSettings?: () => void;
  onToggleFullscreen?: () => void;
  onEnterPhotoMode?: () => void;
  onEnterReplay?: () => void;
  onFinishFlight?: () => void;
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
  hudSettings,
  onCycleCamera,
  onToggleHud,
  onCycleHudMode,
  onToggleAutopilot,
  onToggleBasicUltra,
  onReset,
  onPause,
  onToggleMute,
  onStartEvolution,
  onOpenMap,
  onOpenSettings,
  onToggleFullscreen,
  onEnterPhotoMode,
  onEnterReplay,
  onFinishFlight,
}) => {
  const [actionsOpen, setActionsOpen] = useState(false);

  const { telemetry, navigation } = snap;
  const camLabel = CAMERA_MODES.find((c) => c.id === snap.cameraId);
  const hudMode = hudSettings?.mode ?? 'full';
  const hudOpacity = hudSettings?.opacity ?? 0.9;
  const isMinimal = hudMode === 'minimal';
  const colorblind = hudSettings?.colorblindMode ?? 'none';

  const colorFilterStyle: React.CSSProperties =
    colorblind === 'protanopia'
      ? { filter: 'hue-rotate(16deg) saturate(1.15)' }
      : colorblind === 'deuteranopia'
        ? { filter: 'hue-rotate(-14deg) saturate(1.18)' }
        : colorblind === 'tritanopia'
          ? { filter: 'hue-rotate(38deg) contrast(1.06)' }
          : {};

  if (snap.hudHidden || hudMode === 'off') {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-20 flex items-start justify-end p-3"
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={onCycleHudMode ?? onToggleHud}
          className="pointer-events-auto flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#42E8FF]/40 bg-[#08131F]/70 px-3.5 py-1.5 font-hud text-xs font-bold text-[#F1F6FA] backdrop-blur hover:border-[#FFB83D]"
        >
          <Eye className="h-3.5 w-3.5 text-[#42E8FF]" />
          HUD (H)
        </button>
      </div>
    );
  }

  const engineLabel = telemetry.afterburnerActive
    ? 'AB'
    : telemetry.throttlePct > 20
      ? 'MIL'
      : 'IDLE';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 select-none text-[#F1F6FA] font-sans"
      style={{ opacity: hudOpacity, ...colorFilterStyle }}
    >
      {/* 3D->2D Waypoint Marker & Offscreen Arrow */}
      {snap.started && !snap.modeComplete && !snap.photoMode.active && (hudSettings?.checkpointIndicator ?? true) && (
        <WaypointMarker
          nav={navigation}
          activeGateIndex={snap.activeGateIndex}
          totalGates={snap.totalGates}
        />
      )}

      {/* 3D->2D Target Lock Diamond on Patrolling Drones */}
      {snap.started && !snap.photoMode.active && snap.lockedTarget && snap.lockedTarget.onScreen && (
        <div
          className="pointer-events-none fixed z-25 -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${snap.lockedTarget.xPct}%`,
            top: `${snap.lockedTarget.yPct}%`,
          }}
        >
          <div className="relative flex flex-col items-center">
            <div className="h-9 w-9 rotate-45 border-2 border-[#FF4141] shadow-[0_0_14px_rgba(255,65,65,0.65)]" />
            <div className="mt-2 whitespace-nowrap rounded border border-[#FF4141]/70 bg-[#08131F]/80 px-1.5 py-0.5 font-hud text-[9px] font-bold tracking-wider text-[#FFB83D]">
              LOCK · {snap.lockedTarget.name} · {snap.lockedTarget.distanceM}m
            </div>
          </div>
        </div>
      )}

      {/* Center Minimal Targeting Reticle, Horizon & Flight Path Vector */}
      {snap.started && !snap.photoMode.active && (hudSettings?.artificialHorizon ?? true) && (
        <ArtificialHorizon
          pitchDeg={telemetry.pitchDeg}
          rollDeg={telemetry.rollDeg}
          aoaDeg={telemetry.aoaDeg}
          minimal={isMinimal}
        />
      )}

      {/* TOP BAR (Safe Area Aware) */}
      <div
        className="flex flex-col gap-1 px-2.5 sm:px-4"
        style={{
          paddingTop: 'max(8px, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          {/* TOP LEFT: Compact Pause + Mission + Progress + Current Checkpoint */}
          <div className="flex flex-col gap-1 max-w-[46vw] sm:max-w-[300px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause Flight"
                className="pointer-events-auto flex min-h-[38px] min-w-[44px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#42E8FF]/35 bg-[#08131F]/48 px-2.5 py-1 font-hud text-[11px] font-bold tracking-wider text-[#F1F6FA] backdrop-blur-[3px] hover:border-[#FFB83D]"
              >
                <Pause className="h-3.5 w-3.5 text-[#FFB83D]" />
                <span className="hidden sm:inline">PAUSE</span>
              </button>

              <div
                className="flex items-center gap-2 rounded-lg border border-[#42E8FF]/28 px-2.5 py-1 font-hud text-[11px] backdrop-blur-[3px]"
                style={{ backgroundColor: 'rgba(8, 19, 31, 0.42)' }}
              >
                <span className="font-bold tracking-wider text-[#42E8FF] uppercase truncate max-w-[115px] sm:max-w-none">
                  {snap.modeId.replace('-', ' ')}
                </span>
                <span className="tabular-nums font-bold text-[#FFB83D]">
                  {String(Math.min(snap.activeGateIndex + 1, snap.totalGates)).padStart(2, '0')}/
                  {String(snap.totalGates).padStart(2, '0')}
                </span>
              </div>

              {snap.combatScore > 0 && (
                <div
                  className="flex items-center gap-1 rounded-lg border border-[#FFB83D]/45 px-2 py-1 font-hud text-[10px] font-extrabold tracking-wider text-[#FFB83D] backdrop-blur-[3px]"
                  style={{ backgroundColor: 'rgba(8, 19, 31, 0.45)' }}
                >
                  <span>{snap.combatScore}</span>
                  {snap.combatCombo > 1 && <span className="text-[#42F5A1]">×{snap.combatCombo}</span>}
                </div>
              )}

              {snap.basicPreview && (
                <span className="rounded border border-[#FFB83D]/60 bg-amber-500/20 px-1.5 py-0.5 font-hud text-[10px] font-bold text-[#FFB83D]">
                  BASIC (U)
                </span>
              )}
            </div>

            {!isMinimal && (hudSettings?.checkpointIndicator ?? true) && (
              <div
                className="hidden sm:flex items-center justify-between gap-2 rounded-lg border border-[#42E8FF]/24 px-2.5 py-0.5 font-hud text-[11px] backdrop-blur-[3px]"
                style={{ backgroundColor: 'rgba(8, 19, 31, 0.36)' }}
              >
                <span className="font-bold text-[#FFB83D] truncate">
                  {navigation.activeWaypointId} {navigation.activeWaypointName}
                </span>
                <span className="tabular-nums font-semibold text-[#42F5A1]">
                  {navigation.horizontalDistanceKm.toFixed(1)} km · {String(navigation.bearingDeg).padStart(3, '0')}°
                </span>
              </div>
            )}
          </div>

          {/* TOP CENTER: Thin Horizontal Animated Compass */}
          {(hudSettings?.compass ?? true) && (
            <div className="hidden md:flex">
              <Compass
                headingDeg={telemetry.headingDeg}
                targetBearingDeg={navigation.bearingDeg}
                targetWaypointId={navigation.activeWaypointId}
              />
            </div>
          )}

          {/* TOP RIGHT: Camera, Map, Settings, Autopilot, More */}
          <div className="pointer-events-auto relative flex flex-nowrap items-center justify-end gap-1">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Cycle Camera (C)"
              className="flex min-h-[38px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-[#42E8FF]/32 bg-[#08131F]/48 px-2 py-1 font-hud text-[11px] font-bold backdrop-blur-[3px] hover:border-[#FFB83D]"
            >
              <Camera className="h-3.5 w-3.5 text-[#42E8FF]" />
              <span className="hidden sm:inline">{camLabel ? `${camLabel.num} ${camLabel.name}` : snap.cameraId}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAutopilot}
              title="Toggle Autopilot (P)"
              className={`flex min-h-[38px] sm:min-h-[34px] items-center gap-1 rounded-lg border px-2 py-1 font-hud text-[11px] font-bold backdrop-blur-[3px] ${
                snap.autopilot
                  ? 'border-[#42F5A1] bg-[#42F5A1]/20 text-[#42F5A1]'
                  : 'border-[#42E8FF]/25 bg-[#08131F]/48 text-[#F1F6FA]/85'
              }`}
            >
              <CompassIcon className="h-3.5 w-3.5 sm:hidden" />
              <span>AP</span>
            </button>

            {onOpenMap && (
              <button
                type="button"
                onClick={onOpenMap}
                title="Tactical Map (M)"
                className="flex min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg border border-[#42E8FF]/25 bg-[#08131F]/48 p-1.5 backdrop-blur-[3px] hover:border-[#42F5A1]"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#42F5A1]" />
              </button>
            )}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title="Settings"
                className="hidden sm:flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#42E8FF]/25 bg-[#08131F]/48 p-1.5 backdrop-blur-[3px] hover:border-[#42E8FF]"
              >
                <Settings className="h-3.5 w-3.5 text-[#F1F6FA]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActionsOpen((v) => !v)}
              title="More Flight Actions"
              className="flex min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg border border-[#42E8FF]/25 bg-[#08131F]/48 p-1.5 backdrop-blur-[3px] hover:border-[#FFB83D]"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-[#FFB83D]" />
            </button>

            {actionsOpen && (
              <div
                className="absolute right-0 top-10 z-40 flex w-48 flex-col gap-1 rounded-xl border border-[#42E8FF]/35 p-2 font-hud text-xs shadow-2xl backdrop-blur-md"
                style={{ backgroundColor: 'rgba(8, 19, 31, 0.92)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onReset();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#FFB83D]" /> Reset Aircraft (R)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onToggleMute();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-[#FF4141]" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#42E8FF]" />
                  )}
                  {muted ? 'Unmute Audio' : 'Mute Audio'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    (onCycleHudMode ?? onToggleHud)();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <EyeOff className="h-3.5 w-3.5 text-[#F1F6FA]" /> Cycle HUD ({hudMode.toUpperCase()})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onStartEvolution();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FFB83D]" /> 55s Evolution (T)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onToggleBasicUltra();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <Gauge className="h-3.5 w-3.5 text-[#FFB83D]" />{' '}
                  {snap.basicPreview ? 'Switch to Ultra (U)' : 'Compare Basic (U)'}
                </button>
                {onEnterPhotoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onEnterPhotoMode();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#42E8FF]" /> Photo Mode
                  </button>
                )}
                {onEnterReplay && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onEnterReplay();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                  >
                    <Film className="h-3.5 w-3.5 text-[#42F5A1]" /> Flight Replay
                  </button>
                )}
                {onToggleFullscreen && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onToggleFullscreen();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[#42E8FF]" /> Fullscreen (F11)
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onOpenSettings();
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#F1F6FA]" /> Settings
                  </button>
                )}
                {onFinishFlight && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onFinishFlight();
                    }}
                    className="flex items-center gap-2 rounded-lg border border-[#42F5A1]/40 bg-[#42F5A1]/15 px-2.5 py-1.5 text-left font-bold text-[#42F5A1] hover:bg-[#42F5A1]/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Save Flight
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Centered Compact Heading & Target Strip */}
        <div className="flex md:hidden justify-center">
          <div
            className="flex items-center gap-2 rounded-md border border-[#42E8FF]/28 px-2.5 py-0.5 font-hud text-[10px] backdrop-blur-[3px]"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.42)' }}
          >
            <span className="font-bold tracking-widest text-[#FFB83D] tabular-nums">
              {String(telemetry.headingDeg).padStart(3, '0')}°
            </span>
            <span className="text-[#F1F6FA]/85 truncate max-w-[56vw]">
              {navigation.activeWaypointId} {navigation.activeWaypointName} ·{' '}
              {navigation.horizontalDistanceKm.toFixed(1)} km · {String(navigation.bearingDeg).padStart(3, '0')}°
            </span>
          </div>
        </div>

        {/* Mobile/Tablet Compact Health · Fuel · Engine · Gear Strip (in top flow so zero overlap) */}
        {!snap.photoMode.active && !isMinimal && (hudSettings?.healthFuelIndicator ?? true) && (
          <div className="flex lg:hidden justify-center">
            <div
              className="flex items-center gap-2 rounded-md border border-[#42E8FF]/22 px-2 py-0.5 font-hud text-[9px] font-bold tracking-wider tabular-nums whitespace-nowrap backdrop-blur-[3px]"
              style={{ backgroundColor: 'rgba(8, 19, 31, 0.38)' }}
            >
              <span className={snap.healthPct < 35 ? 'text-[#FF4141]' : 'text-[#42F5A1]'}>
                HP {snap.healthPct}%
              </span>
              <span className={snap.fuelPct < 20 ? 'text-[#FF8533]' : 'text-[#42E8FF]'}>
                FUEL {snap.fuelPct}%
              </span>
              <span className={telemetry.afterburnerActive ? 'text-[#FF8533]' : 'text-[#F1F6FA]'}>
                ENG {engineLabel}
              </span>
              <span className={telemetry.gearDeployed ? 'text-[#42F5A1]' : 'text-[#F1F6FA]/60'}>
                GEAR {telemetry.gearDeployed ? 'DN' : 'UP'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Mode Warnings & Active Race/Tour Strip */}
      <div className="mt-1.5 flex flex-col items-center gap-1.5 px-4">
        {(hudSettings?.warnings ?? true) && (
          <FlightWarnings
            crashed={telemetry.crashed}
            terrainWarning={
              telemetry.terrainWarning &&
              !telemetry.onGround &&
              !(telemetry.gearDeployed && telemetry.aglM < 12 && telemetry.speedKmh < 360)
            }
            stallWarning={telemetry.stallWarning && !telemetry.onGround}
            overspeedWarning={telemetry.overspeedWarning}
            aglM={telemetry.aglM}
            onReset={onReset}
          />
        )}

        {snap.gateRecoveryCue && !isMinimal && !telemetry.crashed && (
          <div
            className="rounded-lg border border-[#FFB83D]/55 bg-[#08131F]/80 px-3 py-1 font-hud text-[10px] font-bold tracking-[0.18em] text-[#FFB83D] shadow-lg backdrop-blur-sm"
            role="status"
          >
            {snap.gateRecoveryCue}
          </div>
        )}

        {snap.lifecycle?.statusBanner && !telemetry.crashed && (
          <div
            className="flex items-center gap-2 rounded-lg border border-[#42E8FF]/35 px-3 py-0.5 font-hud text-[11px] font-bold tracking-wider backdrop-blur-[3px]"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.56)' }}
          >
            <span className="text-[#FFB83D]">{snap.lifecycle.statusBanner}</span>
            {snap.lifecycle.approachActive && (
              <span
                className={
                  snap.lifecycle.glideStatus === 'GREEN'
                    ? 'text-[#42F5A1]'
                    : snap.lifecycle.glideStatus === 'AMBER'
                      ? 'text-[#FFB83D]'
                      : 'text-[#FF4141]'
                }
              >
                RWY {snap.lifecycle.runwayDistanceKm}km · {snap.lifecycle.runwayAlignmentDeg}°
              </span>
            )}
          </div>
        )}

        {snap.modeId === 'graphics-evolution' && (
          <div
            className="w-full max-w-xl rounded-xl border border-[#42E8FF]/35 p-2 backdrop-blur-md"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.65)' }}
          >
            <div className="mb-1 flex items-center justify-between font-hud text-[11px] font-bold">
              <span className="text-[#FFB83D]">
                GRAPHICS EVOLUTION ({Math.min(55, Math.floor(snap.evolutionElapsedSec))}s / 55s)
              </span>
              <span className="text-[#42E8FF]">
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
                        active ? 'bg-[#FFB83D] shadow-[0_0_8px_rgba(255,184,61,0.85)]' : 'bg-slate-700'
                      }`}
                    />
                    <span className={`text-[8px] font-mono ${active ? 'text-[#FFB83D]' : 'text-slate-500'}`}>
                      {String(u.id).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {snap.modeId === 'time-trial' && (
          <div
            className="flex items-center gap-3 rounded-lg border border-rose-400/40 px-3 py-0.5 font-hud text-[11px] tabular-nums"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.58)' }}
          >
            <span>RAW {formatClock(snap.modeTimerSec)}</span>
            <span className="text-[#FF4141]">
              MISSED {snap.missedGates} (+{snap.penaltySec}s)
            </span>
            <span className="font-bold text-[#FFB83D]">
              TOTAL {formatClock(snap.modeTimerSec + snap.penaltySec)}
            </span>
          </div>
        )}

        {snap.modeId === 'stunt-mode' && (
          <div
            className="flex items-center gap-3 rounded-lg border border-[#42E8FF]/40 px-3 py-0.5 font-hud text-[11px] font-bold"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.58)' }}
          >
            <span className="text-[#FFB83D]">
              STARS: {'★'.repeat(snap.stuntStars)}
              {'☆'.repeat(3 - snap.stuntStars)}
            </span>
            <span className="text-[#42E8FF] uppercase">PHASE: {snap.stuntPhase}</span>
          </div>
        )}

        {snap.modeId === 'formation-flight' && (
          <div
            className="flex items-center gap-2.5 rounded-lg border border-[#42E8FF]/40 px-3 py-0.5 font-hud text-[11px] tabular-nums"
            style={{ backgroundColor: 'rgba(8, 19, 31, 0.58)' }}
          >
            <span className={snap.formationInSlot ? 'text-[#42F5A1] font-bold' : 'text-[#F1F6FA]/75'}>
              SLOT {snap.formationDistM}m
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-[#42E8FF] transition-all"
                style={{ width: `${Math.min(100, (snap.formationHoldSec / 30) * 100)}%` }}
              />
            </div>
            <span className="text-[#FFB83D]">{snap.formationHoldSec.toFixed(1)} / 30s</span>
          </div>
        )}
      </div>

      {/* LEFT CENTER: Compact Vertical Speed Tape */}
      {!snap.photoMode.active && (hudSettings?.speedIndicator ?? true) && (
        <div className="absolute left-2 top-[43%] -translate-y-1/2 lg:left-5">
          <SpeedTape
            speedKmh={telemetry.speedKmh}
            mach={telemetry.mach}
            accelMs2={telemetry.accelMs2}
            afterburner={telemetry.afterburnerActive}
            overspeedWarning={telemetry.overspeedWarning}
            minimal={isMinimal}
          />
        </div>
      )}

      {/* RIGHT CENTER: Compact Vertical Altitude Tape */}
      {!snap.photoMode.active && (hudSettings?.altitudeIndicator ?? true) && (
        <div className="absolute right-2 top-[43%] -translate-y-1/2 lg:right-5">
          <AltitudeTape
            altitudeM={telemetry.altitudeM}
            aglM={telemetry.aglM}
            verticalSpeedMs={telemetry.verticalSpeedMs}
            terrainWarning={telemetry.terrainWarning}
            minimal={isMinimal}
          />
        </div>
      )}

      {/* Desktop Bottom-Center Health · Fuel · Engine · Gear Strip */}
      {!snap.photoMode.active && !isMinimal && (hudSettings?.healthFuelIndicator ?? true) && (
        <div
          className="fixed bottom-2 left-1/2 -translate-x-1/2 hidden lg:flex items-center gap-2.5 rounded-lg border border-[#42E8FF]/25 px-2.5 py-0.5 font-hud text-[10px] font-bold tracking-wider tabular-nums backdrop-blur-[3px]"
          style={{
            backgroundColor: 'rgba(8, 19, 31, 0.42)',
            marginBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          <span className={snap.healthPct < 35 ? 'text-[#FF4141]' : 'text-[#42F5A1]'}>
            HP {snap.healthPct}%
          </span>
          <span className={snap.fuelPct < 20 ? 'text-[#FF8533]' : 'text-[#42E8FF]'}>
            FUEL {snap.fuelPct}%
          </span>
          <span className={telemetry.afterburnerActive ? 'text-[#FF8533]' : 'text-[#F1F6FA]'}>
            ENG {engineLabel}
          </span>
          <span className={telemetry.gearDeployed ? 'text-[#42F5A1]' : 'text-[#F1F6FA]/60'}>
            GEAR {telemetry.gearDeployed ? 'DN' : 'UP'}
          </span>
        </div>
      )}

      {/* BOTTOM LEFT & BOTTOM RIGHT (Desktop): Compact Engine Panel & Circular Radar */}
      {!snap.photoMode.active && !isMinimal && (
        <div className="fixed bottom-4 left-5 right-5 hidden lg:flex items-end justify-between">
          <EnginePanel
            throttlePct={telemetry.throttlePct}
            enginePowerPct={telemetry.enginePowerPct}
            afterburnerActive={telemetry.afterburnerActive}
            boostEnergy={telemetry.boostEnergy}
            boostCooldown={telemetry.boostCooldown}
            gLoad={telemetry.gLoad}
            airbrakeActive={telemetry.airbrakeActive}
            flightAssist={snap.settings.flightAssist}
            fps={snap.fps}
            activeGateIndex={snap.activeGateIndex}
            totalGates={snap.totalGates}
            showFps={hudSettings?.fpsCounter ?? true}
            gearDeployed={telemetry.gearDeployed}
            flapsDeployed={telemetry.flapsDeployed}
            landingLights={telemetry.landingLights}
            knifeEdgeActive={telemetry.knifeEdgeActive}
            onGround={telemetry.onGround}
            landingGrade={telemetry.landingGrade}
            healthPct={snap.healthPct}
            fuelPct={snap.fuelPct}
          />

          {(hudSettings?.miniMap ?? true) && (
            <Radar
              mapDataUrl={snap.miniMapDataUrl}
              jetX={snap.jetX}
              jetZ={snap.jetZ}
              headingDeg={telemetry.headingDeg}
              activeWaypoints={snap.activeWaypoints}
              activeGateIndex={snap.activeGateIndex}
              routeColor={snap.routeColor}
              distanceKm={navigation.horizontalDistanceKm}
              compactSize={hudSettings?.radarSize ?? 112}
            />
          )}
        </div>
      )}
    </div>
  );
};
