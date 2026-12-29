import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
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
  onOpenMap?: () => void;
  onOpenSettings?: () => void;
  onToggleFullscreen?: () => void;
  onEnterPhotoMode?: () => void;
  onEnterReplay?: () => void;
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
  onOpenMap,
  onOpenSettings,
  onToggleFullscreen,
  onEnterPhotoMode,
  onEnterReplay,
}) => {
  const [missionCollapsed, setMissionCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerHeight < 560,
  );
  const [actionsOpen, setActionsOpen] = useState(false);

  const { telemetry, navigation } = snap;
  const camLabel = CAMERA_MODES.find((c) => c.id === snap.cameraId);

  if (snap.hudHidden) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex items-start justify-end p-3">
        <button
          type="button"
          onClick={onToggleHud}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#55E6FF]/35 bg-[#071321]/80 px-3 py-1.5 font-hud text-xs font-bold text-[#F5F8FF] backdrop-blur hover:border-[#FFB341]"
        >
          <Eye className="h-3.5 w-3.5 text-[#55E6FF]" />
          HUD (H)
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none text-[#F5F8FF] font-sans">
      {/* Projected 3D->2D Waypoint Diamond + Offscreen Directional Arrow */}
      {snap.started && !snap.modeComplete && !snap.photoMode.active && (
        <WaypointMarker nav={navigation} />
      )}

      {/* Center Artificial Horizon, Pitch Ladder & Flight Path Vector */}
      {snap.started && !snap.photoMode.active && (
        <ArtificialHorizon
          pitchDeg={telemetry.pitchDeg}
          rollDeg={telemetry.rollDeg}
          aoaDeg={telemetry.aoaDeg}
        />
      )}

      {/* Top Strip: Left Mission Pill · Center Compass · Right Action Deck */}
      <div className="flex flex-col gap-1.5 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
        <div className="flex items-start justify-between gap-2">
          {/* TOP LEFT: Collapsible Mission & Checkpoint Card */}
          <div className="flex flex-col gap-1 max-w-[48vw] sm:max-w-[320px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                className="pointer-events-auto flex items-center gap-1 rounded-lg border border-[#55E6FF]/30 bg-[#071321]/80 px-2.5 py-1 font-hud text-xs font-bold tracking-wider text-[#F5F8FF] hover:border-[#FFB341]"
              >
                <Pause className="h-3.5 w-3.5 text-[#FFB341]" />
                HANGAR
              </button>
              <span className="hidden sm:inline rounded-lg border border-[#55E6FF]/25 bg-[#071321]/75 px-2 py-1 font-hud text-[11px] font-bold tracking-wider text-[#55E6FF] uppercase">
                {snap.modeId.replace('-', ' ')}
              </span>
              <button
                type="button"
                onClick={() => setMissionCollapsed((v) => !v)}
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-lg border border-white/15 bg-[#071321]/75 text-[#55E6FF]"
                title="Toggle Mission Details"
              >
                {missionCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
              {snap.basicPreview && (
                <span className="rounded bg-amber-500/20 border border-[#FFB341]/60 px-1.5 py-0.5 font-hud text-[10px] font-bold text-[#FFB341]">
                  BASIC (G)
                </span>
              )}
            </div>

            {!missionCollapsed && (
              <div
                className="hidden sm:flex flex-col gap-0.5 rounded-xl border border-[#55E6FF]/25 px-3 py-1.5 font-hud text-xs backdrop-blur-md"
                style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-[#FFB341]">
                    TGT {navigation.activeWaypointId} {navigation.activeWaypointName}
                  </span>
                  <span className="tabular-nums text-[#43E99A]">
                    {navigation.horizontalDistanceKm.toFixed(1)} km · {String(navigation.bearingDeg).padStart(3, '0')}°
                  </span>
                </div>
                <div className="text-[11px] text-[#F5F8FF]/80 truncate">{snap.modeStatusText}</div>
              </div>
            )}
          </div>

          {/* TOP CENTER: Animated Horizontal Compass Tape */}
          <div className="hidden md:flex">
            <Compass
              headingDeg={telemetry.headingDeg}
              targetBearingDeg={navigation.bearingDeg}
              targetWaypointId={navigation.activeWaypointId}
            />
          </div>

          {/* TOP RIGHT: Camera, Autopilot, Map, Sound, Fullscreen, Settings, More */}
          <div className="pointer-events-auto relative flex flex-nowrap items-center justify-end gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Cycle Camera (C)"
              className="flex items-center gap-1 rounded-lg border border-[#55E6FF]/30 bg-[#071321]/80 px-2.5 py-1 font-hud text-xs font-bold hover:border-[#FFB341]"
            >
              <Camera className="h-3.5 w-3.5 text-[#55E6FF]" />
              <span>{camLabel ? `${camLabel.num} ${camLabel.name}` : snap.cameraId}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutopilot}
              title="Toggle Autopilot (P)"
              className={`rounded-lg border px-2 py-1 font-hud text-xs font-bold ${
                snap.autopilot
                  ? 'border-[#43E99A] bg-[#43E99A]/20 text-[#43E99A]'
                  : 'border-white/15 bg-[#071321]/80 text-[#F5F8FF]/80'
              }`}
            >
              AP (P)
            </button>
            {onOpenMap && (
              <button
                type="button"
                onClick={onOpenMap}
                title="World Map (M)"
                className="hidden sm:flex rounded-lg border border-white/15 bg-[#071321]/80 p-1.5 hover:border-[#55E6FF]"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#43E99A]" />
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              title="Reset Aircraft (R)"
              className="rounded-lg border border-white/15 bg-[#071321]/80 p-1.5 hover:border-[#FFB341]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#FFB341]" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Mute / Unmute Audio"
              className="rounded-lg border border-white/15 bg-[#071321]/80 p-1.5 hover:border-[#55E6FF]"
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5 text-[#FF4848]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#55E6FF]" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleHud}
              title="Hide HUD (H)"
              className="rounded-lg border border-white/15 bg-[#071321]/80 p-1.5 hover:border-[#55E6FF]"
            >
              <EyeOff className="h-3.5 w-3.5 text-[#F5F8FF]/80" />
            </button>
            <button
              type="button"
              onClick={() => setActionsOpen((v) => !v)}
              title="More Flight Actions"
              className="rounded-lg border border-white/15 bg-[#071321]/80 p-1.5 hover:border-[#FFB341]"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-[#FFB341]" />
            </button>

            {actionsOpen && (
              <div
                className="absolute right-0 top-9 z-40 flex w-48 flex-col gap-1 rounded-xl border border-[#55E6FF]/35 p-2 font-hud text-xs shadow-2xl backdrop-blur-md"
                style={{ backgroundColor: 'rgba(7, 19, 33, 0.94)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onStartEvolution();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FFB341]" /> 55s Evolution (V)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    onToggleBasicUltra();
                  }}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-bold hover:bg-white/10"
                >
                  <Gauge className="h-3.5 w-3.5 text-[#FFB341]" />{' '}
                  {snap.basicPreview ? 'Switch to Ultra (G)' : 'Compare Basic (G)'}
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
                    <Camera className="h-3.5 w-3.5 text-[#55E6FF]" /> Photo Mode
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
                    <Film className="h-3.5 w-3.5 text-[#43E99A]" /> 30s Replay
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
                    <Maximize2 className="h-3.5 w-3.5 text-[#55E6FF]" /> Fullscreen (F)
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
                    <Settings className="h-3.5 w-3.5 text-[#F5F8FF]" /> Settings
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Centered Heading Strip */}
        <div className="flex md:hidden justify-center">
          <div
            className="flex items-center gap-3 rounded-lg border border-[#55E6FF]/30 px-3 py-1 font-hud backdrop-blur-sm"
            style={{ backgroundColor: 'rgba(5, 15, 28, 0.72)' }}
          >
            <span className="text-xs font-bold tracking-widest text-[#FFB341] tabular-nums">
              {String(telemetry.headingDeg).padStart(3, '0')}°
            </span>
            <span className="text-[11px] text-[#F5F8FF]/85 truncate max-w-[55vw]">
              {navigation.activeWaypointId} {navigation.activeWaypointName} ·{' '}
              {navigation.horizontalDistanceKm.toFixed(1)} km
            </span>
          </div>
        </div>
      </div>

      {/* Mode Warnings & Active Tour / Race Strip */}
      <div className="mt-2.5 flex flex-col items-center gap-2 px-4">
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

        {snap.modeId === 'graphics-evolution' && (
          <div
            className="w-full max-w-2xl rounded-xl border border-[#55E6FF]/35 p-2.5 backdrop-blur-md"
            style={{ backgroundColor: 'rgba(7, 19, 33, 0.82)' }}
          >
            <div className="mb-1.5 flex items-center justify-between font-hud text-xs font-bold">
              <span className="text-[#FFB341]">
                GRAPHICS EVOLUTION ({Math.min(55, Math.floor(snap.evolutionElapsedSec))}s / 55s)
              </span>
              <span className="text-[#55E6FF]">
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
                        active ? 'bg-[#FFB341] shadow-[0_0_8px_rgba(255,179,65,0.85)]' : 'bg-slate-700'
                      }`}
                    />
                    <span className={`text-[9px] font-mono ${active ? 'text-[#FFB341]' : 'text-slate-500'}`}>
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
            className="flex items-center gap-4 rounded-lg border border-rose-400/40 px-3.5 py-1 font-hud text-xs tabular-nums"
            style={{ backgroundColor: 'rgba(7, 19, 33, 0.78)' }}
          >
            <span>RAW {formatClock(snap.modeTimerSec)}</span>
            <span className="text-[#FF4848]">
              MISSED {snap.missedGates} (+{snap.penaltySec}s)
            </span>
            <span className="font-bold text-[#FFB341]">
              TOTAL {formatClock(snap.modeTimerSec + snap.penaltySec)}
            </span>
          </div>
        )}

        {snap.modeId === 'stunt-mode' && (
          <div
            className="flex items-center gap-3 rounded-lg border border-[#55E6FF]/40 px-3.5 py-1 font-hud text-xs font-bold"
            style={{ backgroundColor: 'rgba(7, 19, 33, 0.78)' }}
          >
            <span className="text-[#FFB341]">
              STARS: {'★'.repeat(snap.stuntStars)}
              {'☆'.repeat(3 - snap.stuntStars)}
            </span>
            <span className="text-[#55E6FF] uppercase">PHASE: {snap.stuntPhase}</span>
          </div>
        )}

        {snap.modeId === 'formation-flight' && (
          <div
            className="flex items-center gap-3 rounded-lg border border-[#55E6FF]/40 px-3.5 py-1 font-hud text-xs tabular-nums"
            style={{ backgroundColor: 'rgba(7, 19, 33, 0.78)' }}
          >
            <span className={snap.formationInSlot ? 'text-[#43E99A] font-bold' : 'text-[#F5F8FF]/75'}>
              SLOT {snap.formationDistM}m
            </span>
            <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-[#55E6FF] transition-all"
                style={{ width: `${Math.min(100, (snap.formationHoldSec / 30) * 100)}%` }}
              />
            </div>
            <span className="text-[#FFB341]">{snap.formationHoldSec.toFixed(1)} / 30s</span>
          </div>
        )}
      </div>

      {/* LEFT CENTER: Animated Speed Tape */}
      {!snap.photoMode.active && (
        <div className="absolute left-2 top-[38%] lg:top-1/2 -translate-y-1/2 lg:left-6">
          <SpeedTape
            speedKmh={telemetry.speedKmh}
            mach={telemetry.mach}
            accelMs2={telemetry.accelMs2}
            afterburner={telemetry.afterburnerActive}
            overspeedWarning={telemetry.overspeedWarning}
          />
        </div>
      )}

      {/* RIGHT CENTER: Animated Altitude Tape */}
      {!snap.photoMode.active && (
        <div className="absolute right-2 top-[38%] lg:top-1/2 -translate-y-1/2 lg:right-6">
          <AltitudeTape
            altitudeM={telemetry.altitudeM}
            aglM={telemetry.aglM}
            verticalSpeedMs={telemetry.verticalSpeedMs}
            terrainWarning={telemetry.terrainWarning}
          />
        </div>
      )}

      {/* BOTTOM LEFT: Engine Panel · BOTTOM RIGHT: Circular Radar (Desktop; kept clear of mobile TouchControls) */}
      {!snap.photoMode.active && (
        <div className="fixed bottom-3 left-3 right-3 lg:bottom-5 lg:left-6 lg:right-6 hidden lg:flex items-end justify-between">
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
            showFps={true}
            gearDeployed={telemetry.gearDeployed}
            flapsDeployed={telemetry.flapsDeployed}
            landingLights={telemetry.landingLights}
            knifeEdgeActive={telemetry.knifeEdgeActive}
            onGround={telemetry.onGround}
            landingGrade={telemetry.landingGrade}
          />

          <Radar
            mapDataUrl={snap.miniMapDataUrl}
            jetX={snap.jetX}
            jetZ={snap.jetZ}
            headingDeg={telemetry.headingDeg}
            activeWaypoints={snap.activeWaypoints}
            activeGateIndex={snap.activeGateIndex}
            routeColor={snap.routeColor}
            distanceKm={navigation.horizontalDistanceKm}
          />
        </div>
      )}
    </div>
  );
};
