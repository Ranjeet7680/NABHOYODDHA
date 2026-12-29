import React from 'react';
import type { NavigationState } from '../../game/NavigationSystem';

interface WaypointMarkerProps {
  nav: NavigationState;
}

export const WaypointMarker: React.FC<WaypointMarkerProps> = ({ nav }) => {
  if (!nav.screenVisible) return null;

  const etaText =
    nav.etaSec !== null && nav.etaSec < 600
      ? nav.etaSec >= 60
        ? `${Math.floor(nav.etaSec / 60)}m${String(nav.etaSec % 60).padStart(2, '0')}s`
        : `${nav.etaSec}s`
      : null;

  return (
    <div
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 transition-transform duration-75"
      style={{ left: `${nav.xPct}%`, top: `${nav.yPct}%` }}
    >
      {nav.onScreen ? (
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-[0_0_16px_rgba(255,179,65,0.45)]"
          style={{ borderColor: nav.routeColor, backgroundColor: 'rgba(7, 19, 33, 0.65)' }}
        >
          <div className="h-2.5 w-2.5 rotate-45" style={{ backgroundColor: nav.routeColor }} />
        </div>
      ) : (
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#FFB341] bg-[#071321]/85 shadow"
          style={{ transform: `rotate(${nav.edgeAngleDeg}deg)` }}
        >
          <span className="text-xs font-black text-[#FFB341]">▶</span>
        </div>
      )}

      <div
        className="rounded-lg border border-[#55E6FF]/30 px-2.5 py-0.5 font-hud text-xs font-bold tracking-wider tabular-nums backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(5, 15, 28, 0.78)' }}
      >
        <span style={{ color: nav.routeColor }}>{nav.activeWaypointId}</span>{' '}
        <span className="text-[#F5F8FF]">{nav.activeWaypointName}</span>{' '}
        <span className="text-[#55E6FF]/60">/</span>{' '}
        <span className="text-[#F5F8FF]">{nav.horizontalDistanceKm.toFixed(1)} km</span>
        {etaText && <span className="ml-1.5 text-[10px] text-[#43E99A]">ETA {etaText}</span>}
      </div>
    </div>
  );
};
