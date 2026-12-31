import React from 'react';
import type { NavigationState } from '../../game/NavigationSystem';

interface WaypointMarkerProps {
  nav: NavigationState;
  activeGateIndex?: number;
  totalGates?: number;
}

export const WaypointMarker: React.FC<WaypointMarkerProps> = ({
  nav,
  activeGateIndex = 0,
  totalGates = 4,
}) => {
  if (!nav.screenVisible) return null;

  const etaText =
    nav.etaSec !== null && nav.etaSec < 600
      ? nav.etaSec >= 60
        ? `${Math.floor(nav.etaSec / 60)}m${String(nav.etaSec % 60).padStart(2, '0')}s`
        : `${nav.etaSec}s`
      : null;

  // Distance-based scale (closer = larger, distant = compact)
  const scale = Math.max(0.84, Math.min(1.08, 1.08 - (nav.horizontalDistanceKm / 30) * 0.24));

  // Prevent marker from covering the hero aircraft in lower-central screen area
  let safeXPct = nav.xPct;
  let safeYPct = nav.yPct;
  if (nav.onScreen && safeXPct > 36 && safeXPct < 64 && safeYPct > 52 && safeYPct < 84) {
    safeYPct = 50;
  }

  return (
    <div
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 transition-transform duration-75"
      style={{
        left: `${safeXPct}%`,
        top: `${safeYPct}%`,
        transform: `translate(-50%, -50%) scale(${scale.toFixed(2)})`,
      }}
    >
      {nav.onScreen ? (
        <div
          className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] shadow-[0_0_12px_rgba(255,184,61,0.45)]"
          style={{ borderColor: nav.routeColor, backgroundColor: 'rgba(8, 19, 31, 0.45)' }}
        >
          <div className="h-2 w-2 rotate-45" style={{ backgroundColor: nav.routeColor }} />
        </div>
      ) : (
        <div
          className="flex h-6 w-6 items-center justify-center rounded-full border border-[#FFB83D] bg-[#08131F]/80 shadow"
          style={{ transform: `rotate(${nav.edgeAngleDeg}deg)` }}
        >
          <span className="text-[11px] font-black text-[#FFB83D]">▶</span>
        </div>
      )}

      <div
        className="rounded-md border border-[#42E8FF]/30 px-2 py-0.5 font-hud text-[11px] font-bold tracking-wider tabular-nums backdrop-blur-[3px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
        style={{ backgroundColor: 'rgba(8, 19, 31, 0.54)' }}
      >
        <span className="text-[#42E8FF]/80 mr-1">
          {String(Math.min(activeGateIndex + 1, totalGates)).padStart(2, '0')}/{String(totalGates).padStart(2, '0')}
        </span>
        <span style={{ color: nav.routeColor }}>{nav.activeWaypointId}</span>{' '}
        <span className="text-[#F1F6FA]">{nav.activeWaypointName}</span>{' '}
        <span className="text-[#42E8FF]/60">/</span>{' '}
        <span className="text-[#F1F6FA]">{nav.horizontalDistanceKm.toFixed(1)} km</span>
        {etaText && <span className="ml-1.5 text-[10px] text-[#42F5A1]">• ETA {etaText}</span>}
      </div>
    </div>
  );
};
