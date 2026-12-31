import React, { useState } from 'react';
import { WAYPOINT_BY_ID, WORLD_SIZE_M } from '../../data/worldData';

interface RadarProps {
  mapDataUrl: string;
  jetX: number;
  jetZ: number;
  headingDeg: number;
  activeWaypoints: string[];
  activeGateIndex: number;
  routeColor: string;
  distanceKm: number;
  compactSize?: number;
}

export const Radar: React.FC<RadarProps> = ({
  mapDataUrl,
  jetX,
  jetZ,
  headingDeg,
  activeWaypoints,
  activeGateIndex,
  routeColor,
  distanceKm,
  compactSize,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const isCompact = typeof window !== 'undefined' && window.innerWidth < 640;
  const size = compactSize ?? (isCompact ? 92 : 112);

  const scale = zoomed ? 2.2 : 1.0;
  const cxOffset = zoomed ? -(jetX / WORLD_SIZE_M) * size * scale + size / 2 : 0;
  const cyOffset = zoomed ? -(jetZ / WORLD_SIZE_M) * size * scale + size / 2 : 0;

  const toMap = (x: number, z: number) => ({
    cx: (x / WORLD_SIZE_M) * size * scale + cxOffset,
    cy: (z / WORLD_SIZE_M) * size * scale + cyOffset,
  });

  const jetPt = toMap(jetX, jetZ);
  const vayuPt = toMap(WAYPOINT_BY_ID['01'].x, WAYPOINT_BY_ID['01'].z);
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
    <div className="pointer-events-auto relative flex flex-col items-end gap-1 select-none">
      <div
        className="relative overflow-hidden rounded-full border border-[#55E6FF]/45 shadow-[0_0_24px_rgba(0,0,0,0.65)]"
        style={{ width: size, height: size, backgroundColor: '#071321' }}
        aria-label="Nila Coast Circular Radar"
      >
        {mapDataUrl && (
          <img
            src={mapDataUrl}
            alt=""
            className="pointer-events-none absolute left-0 top-0 max-w-none opacity-85"
            style={{
              width: size * scale,
              height: size * scale,
              transform: `translate(${cxOffset}px, ${cyOffset}px)`,
            }}
            draggable={false}
          />
        )}

        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="relative z-10">
          {/* Radar range rings */}
          <circle cx={size / 2} cy={size / 2} r={size * 0.34} fill="none" stroke="rgba(85,230,255,0.18)" strokeWidth="0.8" />
          <circle cx={size / 2} cy={size / 2} r={size * 0.18} fill="none" stroke="rgba(85,230,255,0.14)" strokeWidth="0.7" />

          {polyPoints && (
            <polyline
              points={polyPoints}
              fill="none"
              stroke={routeColor}
              strokeWidth="1.8"
              strokeDasharray="3 2.5"
              opacity="0.9"
            />
          )}

          {/* Vayu Field airport marker */}
          <rect
            x={vayuPt.cx - 2.5}
            y={vayuPt.cy - 2.5}
            width="5"
            height="5"
            fill="#43E99A"
            stroke="#071321"
            strokeWidth="0.8"
          />

          {/* Waypoint checkpoints */}
          {activeWaypoints.map((id, idx) => {
            const w = WAYPOINT_BY_ID[id];
            const p = toMap(w.x, w.z);
            const isNext = idx === activeGateIndex;
            return (
              <circle
                key={`${id}-${idx}`}
                cx={p.cx}
                cy={p.cy}
                r={isNext ? 3.5 : 2.1}
                fill={isNext ? routeColor : 'rgba(245,248,255,0.65)'}
                stroke="#071321"
                strokeWidth="0.8"
              />
            );
          })}

          {/* Active destination halo */}
          <circle cx={nextPt.cx} cy={nextPt.cy} r="6.5" fill={routeColor} opacity="0.28" />

          {/* Player jet arrow */}
          <g transform={`translate(${jetPt.cx}, ${jetPt.cy}) rotate(${headingDeg})`}>
            <polygon points="0,-7.5 5,5.5 0,2.8 -5,5.5" fill="#55E6FF" stroke="#071321" strokeWidth="1" />
          </g>
        </svg>

        <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-20 font-hud text-[9px] font-bold tracking-widest text-[#F5F8FF]">
          N
        </div>
        <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-20 rounded bg-[#071321]/85 px-1.5 font-hud text-[10px] font-bold tabular-nums text-[#FFB341]">
          {nextWp.id} · {distanceKm.toFixed(1)}k
        </div>

        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          title="Toggle Radar Zoom"
          className="absolute right-2 top-2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-[#55E6FF]/40 bg-[#071321]/85 text-[10px] font-bold text-[#55E6FF] hover:border-[#FFB341]"
        >
          {zoomed ? '−' : '+'}
        </button>
      </div>
    </div>
  );
};
