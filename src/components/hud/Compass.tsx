import React from 'react';

interface CompassProps {
  headingDeg: number;
  targetBearingDeg: number;
  targetWaypointId: string;
}

const CARDINALS: Record<number, string> = {
  0: 'N',
  90: 'E',
  180: 'S',
  270: 'W',
};

export const Compass: React.FC<CompassProps> = ({
  headingDeg,
  targetBearingDeg,
  targetWaypointId,
}) => {
  const wrapDiff = (deg: number) => {
    let diff = deg - headingDeg;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  };

  const baseTick = Math.floor(headingDeg / 15) * 15;
  const ticks = [-45, -30, -15, 0, 15, 30, 45].map((off) => {
    const deg = (baseTick + off + 360) % 360;
    return {
      deg,
      label: CARDINALS[deg] ?? String(deg).padStart(3, '0'),
      isCardinal: deg in CARDINALS,
      xPx: wrapDiff(deg) * 2.8,
    };
  });

  const bugDiff = wrapDiff(targetBearingDeg);
  const bugXPx = Math.max(-116, Math.min(116, bugDiff * 2.8));

  return (
    <div
      className="flex flex-col items-center rounded-xl border border-[#55E6FF]/30 px-3 py-1 backdrop-blur-md"
      style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
    >
      <div className="relative h-6 w-60 overflow-hidden font-hud tabular-nums">
        {/* Center lubber triangle */}
        <div className="absolute left-1/2 top-0 -translate-x-1/2 border-x-[5px] border-t-[6px] border-x-transparent border-t-[#FFB341]" />

        {/* Waypoint bearing bug */}
        <div
          className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
          style={{ left: `calc(50% + ${bugXPx}px)` }}
          title={`Target ${targetWaypointId} Bearing ${String(targetBearingDeg).padStart(3, '0')}°`}
        >
          <div className="h-2 w-2 rotate-45 border border-[#FFB341] bg-[#FFB341]/40" />
        </div>

        {ticks.map((t) => (
          <div
            key={t.deg}
            className="absolute top-0.5 -translate-x-1/2 flex flex-col items-center"
            style={{ left: `calc(50% + ${t.xPx}px)` }}
          >
            <div
              className={`w-[1px] ${
                t.isCardinal ? 'h-2 bg-[#55E6FF]' : 'h-1.5 bg-[#F5F8FF]/45'
              }`}
            />
            <span
              className={`text-[11px] leading-none mt-0.5 ${
                t.isCardinal ? 'font-bold text-[#55E6FF]' : 'text-[#F5F8FF]/75'
              }`}
            >
              {t.label}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2.5 text-xs font-hud font-bold tracking-widest tabular-nums">
        <span className="text-[#FFB341]">{String(headingDeg).padStart(3, '0')}°</span>
        <span className="text-[10px] text-[#55E6FF]/80">
          TGT {targetWaypointId} · {String(targetBearingDeg).padStart(3, '0')}°
        </span>
      </div>
    </div>
  );
};
