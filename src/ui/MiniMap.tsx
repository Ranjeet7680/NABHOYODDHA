import React from 'react';
import { WAYPOINT_BY_ID, WORLD_SIZE_M } from '../data/worldData';

interface MiniMapProps {
  mapDataUrl: string;
  jetX: number;
  jetZ: number;
  headingDeg: number;
  activeWaypoints: string[];
  activeGateIndex: number;
  routeColor: string;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  mapDataUrl,
  jetX,
  jetZ,
  headingDeg,
  activeWaypoints,
  activeGateIndex,
  routeColor,
}) => {
  const size = 124;
  const toMap = (x: number, z: number) => ({
    cx: (x / WORLD_SIZE_M) * size,
    cy: (z / WORLD_SIZE_M) * size,
  });

  const jetPt = toMap(jetX, jetZ);
  const nextWpId = activeWaypoints[Math.min(activeGateIndex, activeWaypoints.length - 1)] ?? '01';
  const nextWp = WAYPOINT_BY_ID[nextWpId];
  const nextPt = toMap(nextWp.x, nextWp.z);

  const polyPoints = activeWaypoints
    .map((id) => {
      const w = WAYPOINT_BY_ID[id];
      const p = toMap(w.x, w.z);
      return `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className="relative rounded-full border border-cyan-400/50 bg-[#06111e]/85 shadow-[0_0_24px_rgba(0,0,0,0.6)] overflow-hidden select-none"
      style={{ width: size, height: size }}
      aria-label="Nila Coast Mini-map"
    >
      {mapDataUrl && (
        <img
          src={mapDataUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-85"
          draggable={false}
        />
      )}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="relative z-10">
        {polyPoints && (
          <polyline
            points={polyPoints}
            fill="none"
            stroke={routeColor}
            strokeWidth="1.8"
            strokeDasharray="3 2.5"
            opacity="0.85"
          />
        )}
        {/* Next checkpoint dot */}
        <circle cx={nextPt.cx} cy={nextPt.cy} r="5.5" fill={routeColor} opacity="0.28" />
        <circle cx={nextPt.cx} cy={nextPt.cy} r="3.2" fill={routeColor} stroke="#06111e" strokeWidth="1" />

        {/* Player jet arrow (North up) */}
        <g transform={`translate(${jetPt.cx}, ${jetPt.cy}) rotate(${headingDeg})`}>
          <polygon points="0,-7 4.8,5.5 0,2.8 -4.8,5.5" fill="#2dd4ef" stroke="#04101c" strokeWidth="0.9" />
        </g>
      </svg>
      <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-20 text-[9px] font-bold tracking-widest text-white/90 drop-shadow">
        N
      </div>
      <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-20 rounded bg-slate-950/75 px-1.5 text-[9px] font-semibold tracking-wider text-amber-300">
        {nextWp.id}
      </div>
    </div>
  );
};
