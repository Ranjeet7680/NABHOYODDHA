import React from 'react';
import { AltitudeTape } from '../components/hud/AltitudeTape';
import { ArtificialHorizon } from '../components/hud/ArtificialHorizon';
import { Compass } from '../components/hud/Compass';
import { EnginePanel } from '../components/hud/EnginePanel';
import { SpeedTape } from '../components/hud/SpeedTape';
import { WaypointMarker } from '../components/hud/WaypointMarker';
import type { TrailerDirectorState } from './TrailerDirector';
import { TRAILER_DURATION_SEC, type TrailerTextCue } from './SceneTimeline';

interface TrailerTextAnimationsProps {
  state: TrailerDirectorState;
  controlsVisible?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function cueEnvelope(t: number, start: number, end: number, fadeIn = 0.35, fadeOut = 0.35): number {
  const a = clamp01((t - start) / Math.max(0.05, fadeIn));
  const b = clamp01((end - t) / Math.max(0.05, fadeOut));
  return Math.min(a, b);
}

const ACCENT_CLASSES: Record<NonNullable<TrailerTextCue['accent']>, string> = {
  silver: 'from-slate-100 via-slate-300 to-cyan-200 drop-shadow-[0_0_24px_rgba(148,216,255,0.45)]',
  gold: 'from-amber-100 via-[#FFB341] to-amber-500 drop-shadow-[0_0_30px_rgba(255,179,65,0.55)]',
  cyan: 'from-cyan-100 via-[#55E6FF] to-sky-400 drop-shadow-[0_0_24px_rgba(85,230,255,0.5)]',
  amber: 'from-yellow-100 via-amber-300 to-orange-500 drop-shadow-[0_0_28px_rgba(245,158,11,0.55)]',
  crimson: 'from-orange-100 via-amber-400 to-rose-500 drop-shadow-[0_0_28px_rgba(244,63,94,0.55)]',
};

export const TrailerTextAnimations: React.FC<TrailerTextAnimationsProps> = ({
  state,
  controlsVisible = false,
}) => {
  const {
    masterTimeSec: tMaster,
    textTimeSec,
    portrait = false,
    textCues,
    showGameplayHud,
    hudRevealAlpha,
    blackFadeOpacity,
    engineSnap,
    beatPulse,
    missionBannerText,
  } = state;
  const t = textTimeSec ?? tMaster;

  const snap = engineSnap;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {/* Cinematic black / dark-navy backdrop fade layer */}
      {blackFadeOpacity > 0.005 && (
        <div
          className="absolute inset-0"
          style={{
            background:
              t >= 223 && t < 241
                ? 'radial-gradient(circle at 50% 45%, rgba(12,26,51,0.92) 0%, rgba(4,8,16,0.98) 72%, #000000 100%)'
                : '#020409',
            opacity: blackFadeOpacity,
          }}
        />
      )}

      {/* Subtle 2.39:1 / 16:9 widescreen edge vignette framing */}
      <div className="absolute inset-x-0 top-0 h-[5%] bg-gradient-to-b from-black/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[6%] bg-gradient-to-t from-black/80 to-transparent" />

      {/* REAL GAMEPLAY HUD (Scenes 07-11 & 14-16) */}
      {showGameplayHud && hudRevealAlpha > 0.01 && snap && (
        <div
          className={`absolute inset-0 flex flex-col justify-between ${
            portrait
              ? 'px-4 py-20'
              : controlsVisible
                ? 'px-4 py-16 sm:px-6 sm:py-20'
                : 'p-4 sm:p-6'
          }`}
          style={{
            opacity: hudRevealAlpha,
            transform: `scale(${0.97 + 0.03 * hudRevealAlpha})`,
          }}
        >
          <WaypointMarker nav={snap.navigation} />
          <ArtificialHorizon
            pitchDeg={snap.telemetry.pitchDeg}
            rollDeg={snap.telemetry.rollDeg}
            aoaDeg={snap.telemetry.aoaDeg}
          />

          {/* Top Navigation Compass & Checkpoint Distance */}
          <div className="flex items-start justify-between gap-4">
            <div
              className="rounded-xl border border-[#55E6FF]/30 px-3 py-1.5 font-hud text-xs backdrop-blur-md"
              style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
            >
              <div className="text-[10px] font-bold tracking-[0.2em] text-[#55E6FF]">CHECKPOINT</div>
              <div className="flex items-center gap-2 font-bold tabular-nums text-white">
                <span className="text-[#FFB341]">
                  {snap.navigation.activeWaypointId} {snap.navigation.activeWaypointName}
                </span>
                <span className="text-[#43E99A]">
                  {snap.navigation.horizontalDistanceKm.toFixed(1)} km
                </span>
              </div>
            </div>

            <Compass
              headingDeg={snap.telemetry.headingDeg}
              targetBearingDeg={snap.navigation.bearingDeg}
              targetWaypointId={snap.navigation.activeWaypointId}
            />

            {!portrait && (
              <div
                className="rounded-xl border border-[#55E6FF]/30 px-3 py-1.5 text-right font-hud text-xs backdrop-blur-md"
                style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
              >
                <div className="text-[10px] font-bold tracking-[0.2em] text-[#55E6FF]">AIRCRAFT</div>
                <div className="font-bold text-white">VAYU MK-I NABHOYODDHA</div>
              </div>
            )}
          </div>

          {/* Center-Left & Center-Right Tapes + Bottom Engine / Throttle Status */}
          <div className="flex items-center justify-between gap-4">
            <SpeedTape
              speedKmh={snap.telemetry.speedKmh}
              mach={snap.telemetry.mach}
              accelMs2={snap.telemetry.accelMs2}
              afterburner={snap.telemetry.afterburnerActive}
              overspeedWarning={snap.telemetry.overspeedWarning}
            />
            <AltitudeTape
              altitudeM={snap.telemetry.altitudeM}
              aglM={snap.telemetry.aglM}
              verticalSpeedMs={snap.telemetry.verticalSpeedMs}
              terrainWarning={snap.telemetry.terrainWarning}
            />
          </div>

          <div className="flex items-end justify-center pb-2">
            <EnginePanel
              throttlePct={snap.telemetry.throttlePct}
              enginePowerPct={snap.telemetry.enginePowerPct}
              afterburnerActive={snap.telemetry.afterburnerActive}
              boostEnergy={snap.telemetry.boostEnergy}
              boostCooldown={snap.telemetry.boostCooldown}
              gLoad={snap.telemetry.gLoad}
              airbrakeActive={snap.telemetry.airbrakeActive}
              flightAssist
              fps={60}
              activeGateIndex={snap.activeGateIndex}
              totalGates={snap.totalGates}
              showFps={false}
              gearDeployed={snap.telemetry.gearDeployed}
              flapsDeployed={snap.telemetry.flapsDeployed}
              landingLights={snap.telemetry.landingLights}
              knifeEdgeActive={snap.telemetry.knifeEdgeActive}
            />
          </div>
        </div>
      )}

      {/* MISSION COMPLETION FEEDBACK (Scene 16) */}
      {missionBannerText && (
        <div className="absolute top-[16%] inset-x-0 flex justify-center">
          <div className="rounded-full border border-[#43E99A]/60 bg-[#071321]/85 px-6 py-2 font-heading text-xs sm:text-sm font-black tracking-[0.26em] text-[#43E99A] shadow-[0_0_28px_rgba(67,233,154,0.35)] backdrop-blur-md">
            {missionBannerText}
          </div>
        </div>
      )}

      {/* ANIMATED TYPOGRAPHY CUES */}
      {textCues.map((cue) => {
        const accentCls = ACCENT_CLASSES[cue.accent ?? 'gold'];

        if (cue.kind === 'studio' || cue.kind === 'presents') {
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.45, 0.45);
          const scale = 0.96 + clamp01((t - cue.startSec) / (cue.endSec - cue.startSec)) * 0.06;
          return (
            <div
              key={cue.id}
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              style={{ opacity: alpha, transform: `scale(${scale})` }}
            >
              <div
                className={`bg-gradient-to-b ${accentCls} bg-clip-text font-heading text-4xl sm:text-6xl font-black tracking-[0.28em] text-transparent`}
              >
                {cue.primary}
              </div>
              {cue.secondary && (
                <div className="mt-3 font-hud text-sm sm:text-lg font-bold tracking-[0.42em] text-cyan-200/90">
                  {cue.secondary}
                </div>
              )}
            </div>
          );
        }

        if (cue.kind === 'status' || cue.kind === 'afterburner-ready') {
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.25, 0.25);
          const isAlert = cue.kind === 'afterburner-ready';
          return (
            <div
              key={cue.id}
              className="absolute bottom-[13%] left-[6%] flex flex-col gap-1 border-l-2 pl-4 backdrop-blur-sm"
              style={{
                opacity: alpha,
                borderColor: isAlert ? '#FF6B35' : '#55E6FF',
              }}
            >
              <div
                className={`font-heading text-sm sm:text-xl font-black tracking-[0.24em] ${
                  isAlert ? 'text-[#FFB341]' : 'text-[#55E6FF]'
                }`}
              >
                {cue.primary}
              </div>
              {cue.secondary && (
                <div className="font-hud text-xs sm:text-sm font-bold tracking-[0.3em] text-white/85">
                  {cue.secondary}
                </div>
              )}
            </div>
          );
        }

        if (cue.kind === 'countdown') {
          const u = clamp01((t - cue.startSec) / (cue.endSec - cue.startSec));
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.08, 0.12);
          const scale = 1.24 - u * 0.24;
          return (
            <div
              key={cue.id}
              className="absolute inset-0 flex items-center justify-center"
              style={{ opacity: alpha, transform: `scale(${scale})` }}
            >
              <div
                className={`bg-gradient-to-b ${accentCls} bg-clip-text font-heading text-5xl sm:text-8xl font-black italic tracking-[0.18em] text-transparent`}
              >
                {cue.primary}
              </div>
            </div>
          );
        }

        if (cue.kind === 'drop-title') {
          // Fly-through transition: scales up sharply at the tail and fades out as jet passes through
          const u = clamp01((t - cue.startSec) / (cue.endSec - cue.startSec));
          const inAlpha = clamp01((t - cue.startSec) / 0.22);
          const flyOut = u > 0.72 ? clamp01((u - 0.72) / 0.28) : 0;
          const scale = 0.88 + u * 0.18 + flyOut * 2.4;
          const opacity = inAlpha * (1 - flyOut);
          return (
            <div
              key={cue.id}
              className="absolute inset-0 flex flex-col items-center justify-center text-center"
              style={{ opacity, transform: `scale(${scale})` }}
            >
              <div
                className={`bg-gradient-to-b ${accentCls} bg-clip-text font-heading ${
                  portrait ? 'text-5xl tracking-[0.12em]' : 'text-5xl sm:text-8xl tracking-[0.16em]'
                } font-black italic text-transparent`}
              >
                {cue.primary}
              </div>
              {cue.secondary && (
                <div className="mt-2 font-hud text-lg sm:text-2xl font-bold tracking-[0.36em] text-amber-200/95">
                  {cue.secondary}
                </div>
              )}
            </div>
          );
        }

        if (cue.kind === 'triptych' || cue.kind === 'legend-word') {
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.22, 0.24);
          const u = clamp01((t - cue.startSec) / (cue.endSec - cue.startSec));
          const scale = 0.94 + u * 0.08 + beatPulse * 0.025;
          return (
            <div
              key={cue.id}
              className="absolute inset-x-0 bottom-[16%] flex flex-col items-center text-center px-4"
              style={{ opacity: alpha, transform: `scale(${scale})` }}
            >
              <div
                className={`bg-gradient-to-b ${accentCls} bg-clip-text font-heading text-3xl sm:text-6xl font-black tracking-[0.24em] text-transparent`}
              >
                {cue.primary}
              </div>
              {cue.secondary && (
                <div className="mt-1.5 font-hud text-sm sm:text-lg font-bold tracking-[0.28em] text-white/85">
                  {cue.secondary}
                </div>
              )}
            </div>
          );
        }

        if (cue.kind === 'headline') {
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.35, 0.35);
          const u = clamp01((t - cue.startSec) / (cue.endSec - cue.startSec));
          const yOffset = (1 - clamp01((t - cue.startSec) / 0.45)) * 18;
          return (
            <div
              key={cue.id}
              className={`absolute inset-x-0 ${showGameplayHud ? 'top-[22%]' : 'top-[14%]'} flex flex-col items-center text-center px-4`}
              style={{ opacity: alpha, transform: `translateY(${yOffset}px) scale(${0.98 + u * 0.04})` }}
            >
              <div
                className={`bg-gradient-to-b ${accentCls} bg-clip-text font-heading text-3xl sm:text-5xl font-black tracking-[0.22em] text-transparent`}
              >
                {cue.primary}
              </div>
              {cue.secondary && (
                <div className="mt-1.5 font-hud text-xs sm:text-base font-bold tracking-[0.34em] text-slate-100/90">
                  {cue.secondary}
                </div>
              )}
            </div>
          );
        }

        if (cue.kind === 'logo-reveal') {
          const u = clamp01((t - cue.startSec) / (cue.endSec - cue.startSec));
          const alpha = cueEnvelope(t, cue.startSec, cue.endSec, 0.65, 0.55);
          const scale = 0.88 + u * 0.14;
          const sweepX = -40 + u * 180;
          return (
            <div
              key={cue.id}
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              style={{ opacity: alpha }}
            >
              {/* Volumetric light rays */}
              <div
                className="pointer-events-none absolute h-[520px] w-[520px] rounded-full blur-3xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,179,65,0.28) 0%, rgba(85,230,255,0.14) 40%, transparent 72%)',
                  transform: `scale(${0.95 + beatPulse * 0.12})`,
                }}
              />
              {/* Controlled horizontal anamorphic lens flare */}
              <div
                className="pointer-events-none absolute h-[2px] w-[72vw] max-w-4xl opacity-75"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(85,230,255,0.5) 35%, rgba(255,215,130,0.95) 50%, rgba(85,230,255,0.5) 65%, transparent 100%)',
                }}
              />
              <div style={{ transform: `scale(${scale})` }} className="relative flex flex-col items-center">
                <div className="mb-3 font-hud text-sm sm:text-lg font-bold tracking-[0.45em] text-[#FFB341]">
                  {cue.tertiary}
                </div>
                <div
                  className={`bg-gradient-to-b from-white via-slate-200 to-amber-300 bg-clip-text font-heading ${
                    portrait ? 'text-5xl tracking-[0.12em]' : 'text-5xl sm:text-8xl tracking-[0.16em]'
                  } font-black italic text-transparent`}
                  style={{
                    filter: 'drop-shadow(0 0 28px rgba(255,179,65,0.55))',
                    backgroundPosition: `${sweepX}% 0`,
                  }}
                >
                  {cue.primary}
                </div>
                <div className="mt-4 h-[2px] w-48 bg-gradient-to-r from-transparent via-[#FFB341] to-transparent" />
                <div className="mt-4 font-hud text-sm sm:text-xl font-bold tracking-[0.38em] text-[#55E6FF]">
                  {cue.secondary}
                </div>
              </div>
            </div>
          );
        }

        if (cue.kind === 'endcard') {
          const isReelCard = cue.id === 'reel-end';
          const showTakeFlight = isReelCard ? t >= 35.4 && t < 37.3 : t >= 235.0 && t < 239.2;
          const showRuleSkies = isReelCard ? t >= 36.2 && t < 37.4 : t >= 236.9 && t < 239.4;
          const showFullCard = isReelCard ? t >= 37.3 : t >= 239.2;
          const impactFlash = isReelCard
            ? t >= 37.5 && t < 38.0
              ? Math.sin(((t - 37.5) / 0.5) * Math.PI)
              : 0
            : t >= 239.8 && t < 240.35
              ? Math.sin(((t - 239.8) / 0.55) * Math.PI)
              : 0;
          const tailFade = isReelCard
            ? t > 38.6
              ? 1 - clamp01((t - 38.6) / 1.4)
              : 1
            : t > 241.2
              ? 1 - clamp01((t - 241.2) / (TRAILER_DURATION_SEC - 241.2))
              : 1;

          return (
            <div
              key={cue.id}
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              style={{ opacity: tailFade }}
            >
              {!showFullCard ? (
                <div className="flex flex-col items-center gap-3">
                  {showTakeFlight && (
                    <div
                      className={`bg-gradient-to-b from-white to-slate-300 bg-clip-text font-heading ${
                        portrait ? 'text-5xl tracking-[0.16em]' : 'text-4xl sm:text-7xl tracking-[0.22em]'
                      } font-black text-transparent`}
                    >
                      TAKE FLIGHT.
                    </div>
                  )}
                  {showRuleSkies && (
                    <div
                      className={`bg-gradient-to-b from-amber-100 via-[#FFB341] to-amber-500 bg-clip-text font-heading ${
                        portrait ? 'text-5xl tracking-[0.16em]' : 'text-4xl sm:text-7xl tracking-[0.22em]'
                      } font-black text-transparent`}
                    >
                      RULE THE SKIES.
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="flex flex-col items-center"
                  style={{
                    filter: impactFlash > 0 ? `brightness(${1 + impactFlash * 0.65})` : undefined,
                  }}
                >
                  <div
                    className={`bg-gradient-to-b from-white via-slate-200 to-amber-300 bg-clip-text font-heading ${
                      portrait ? 'text-5xl tracking-[0.12em]' : 'text-5xl sm:text-7xl tracking-[0.16em]'
                    } font-black italic text-transparent drop-shadow-[0_0_24px_rgba(255,179,65,0.45)]`}
                  >
                    NABHOYODDHA
                  </div>
                  <div className="mt-3 font-heading text-base sm:text-2xl font-extrabold tracking-[0.28em] text-[#FFB341]">
                    TAKE FLIGHT. RULE THE SKIES.
                  </div>
                  <div className="mt-7 rounded-xl border border-[#55E6FF]/60 bg-[#071321]/90 px-7 py-2.5 font-heading text-sm sm:text-lg font-black tracking-[0.3em] text-[#55E6FF] shadow-[0_0_30px_rgba(85,230,255,0.28)]">
                    PLAY NOW
                  </div>
                  <div className="mt-2.5 font-hud text-sm sm:text-base font-bold tracking-[0.24em] text-white/90">
                    nabhoyoddha.vercel.app
                  </div>
                  <div className="mt-8 flex flex-col gap-1 font-hud text-xs sm:text-sm tracking-[0.28em] text-slate-300">
                    <span className="font-bold text-white">SKYROOT GAMING TECHNOLOGY</span>
                    <span className="text-[#55E6FF]">NEXORA TEAM</span>
                    <span className="text-amber-200/90">DEVELOPED BY RANJEET KUMAR</span>
                  </div>
                </div>
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
