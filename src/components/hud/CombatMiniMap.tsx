import React from 'react';
import type { RadarActorBlip, RadarZoneBlip } from '../../game/combat/CombatArenaEngine';

interface CombatMiniMapProps {
  playerX: number;
  playerZ: number;
  playerHeadingDeg: number;
  arenaRadiusM: number;
  stormRadiusM: number;
  isBattleRoyale: boolean;
  zones: RadarZoneBlip[];
  blips: RadarActorBlip[];
}

export const CombatMiniMap: React.FC<CombatMiniMapProps> = ({
  playerX,
  playerZ,
  playerHeadingDeg,
  arenaRadiusM,
  stormRadiusM,
  isBattleRoyale,
  zones,
  blips,
}) => {
  const size = 124;
  const center = size / 2;
  const scale = (size * 0.44) / Math.max(1, arenaRadiusM);
  const toMapX = (wx: number) => center + wx * scale;
  const toMapY = (wz: number) => center + wz * scale;

  return (
    <div
      className="pointer-events-none relative overflow-hidden rounded-full border border-[#42E8FF]/45 bg-[#040c18]/84 shadow-[0_0_24px_rgba(8,19,31,0.85)] backdrop-blur-md"
      style={{ width: size, height: size }}
      aria-label="Combat Tactical Mini-Map"
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full">
        <defs>
          <linearGradient id="radarSweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(66,232,255,0)" />
            <stop offset="100%" stopColor="rgba(66,232,255,0.34)" />
          </linearGradient>
        </defs>
        {/* Radar Grid Rings */}
        <circle cx={center} cy={center} r={size * 0.22} fill="none" stroke="rgba(66,232,255,0.16)" strokeWidth="0.8" />
        <circle cx={center} cy={center} r={size * 0.44} fill="none" stroke="rgba(66,232,255,0.28)" strokeWidth="1" />
        <line x1={center} y1={6} x2={center} y2={size - 6} stroke="rgba(66,232,255,0.12)" strokeWidth="0.8" />
        <line x1={6} y1={center} x2={size - 6} y2={center} stroke="rgba(66,232,255,0.12)" strokeWidth="0.8" />
        {/* Smooth Rotating Radar Sweep Wedge */}
        <g style={{ transformOrigin: `${center}px ${center}px` }} className="animate-[spin_3.2s_linear_infinite]">
          <path
            d={`M ${center} ${center} L ${center} ${center - size * 0.44} A ${size * 0.44} ${size * 0.44} 0 0 1 ${center + size * 0.31} ${center - size * 0.31} Z`}
            fill="url(#radarSweepGrad)"
          />
          <line x1={center} y1={center} x2={center} y2={center - size * 0.44} stroke="rgba(66,232,255,0.55)" strokeWidth="1" />
        </g>

        {/* Battle Royale Storm Safe Zone */}
        {isBattleRoyale && (
          <circle
            cx={center}
            cy={center}
            r={Math.max(4, stormRadiusM * scale)}
            fill="rgba(66,232,255,0.05)"
            stroke="#FF8533"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        )}

        {/* Air Domination / Hardpoint Sky Zones */}
        {zones.map((z) => (
          <g key={z.id}>
            <circle
              cx={toMapX(z.x)}
              cy={toMapY(z.z)}
              r={Math.max(6, z.radius * scale)}
              fill={
                z.owner === 'garuda'
                  ? 'rgba(66,232,255,0.22)'
                  : z.owner === 'vajra'
                    ? 'rgba(255,133,51,0.22)'
                    : 'rgba(148,163,184,0.16)'
              }
              stroke={z.owner === 'garuda' ? '#42E8FF' : z.owner === 'vajra' ? '#FF8533' : '#94A3B8'}
              strokeWidth="1.2"
            />
            <text
              x={toMapX(z.x)}
              y={toMapY(z.z) + 3}
              textAnchor="middle"
              fill="#F1F6FA"
              fontSize="8"
              fontWeight="bold"
            >
              {z.id}
            </text>
          </g>
        ))}

        {/* Allied & Enemy Jet Blips */}
        {blips.map((b) => {
          if (b.isPlayer) return null;
          const fill =
            b.team === 'boss'
              ? '#FF4141'
              : b.team === 'vip'
                ? '#FFB83D'
                : b.team === 'garuda'
                  ? '#42E8FF'
                  : '#FF8533';
          return (
            <circle
              key={b.id}
              cx={toMapX(b.x)}
              cy={toMapY(b.z)}
              r={b.team === 'boss' ? 4 : 2.3}
              fill={fill}
            />
          );
        })}

        {/* Player Jet Marker + Heading Cone */}
        <g transform={`translate(${toMapX(playerX)}, ${toMapY(playerZ)}) rotate(${playerHeadingDeg})`}>
          <polygon points="0,-16 -8,0 8,0" fill="rgba(66,232,255,0.18)" />
          <polygon points="0,-5 -3.5,4 0,2 3.5,4" fill="#42F5A1" stroke="#08131F" strokeWidth="0.7" />
        </g>
      </svg>

      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 font-mono text-[8px] font-bold text-[#42E8FF]">
        N · {Math.round(stormRadiusM)}m
      </div>
    </div>
  );
};
