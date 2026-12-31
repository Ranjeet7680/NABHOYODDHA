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
      xPx: wrapDiff(deg) * 2.5,
    };
  });

  const bugDiff = wrapDiff(targetBearingDeg);
  const bugXPx = Math.max(-105, Math.min(105, bugDiff * 2.5));

  return (
    <div
      className="flex flex-col items-center rounded-lg border border-[#42E8FF]/28 px-2.5 py-0.5 backdrop-blur-[3px]"
      style={{ backgroundColor: 'rgba(8, 19, 31, 0.36)' }}
    >
      <div className="relative h-5 w-52 overflow-hidden font-hud tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        <div className="absolute left-1/2 top-0 -translate-x-1/2 border-x-[4px] border-t-[5px] border-x-transparent border-t-[#FFB83D]" />

        <div
          className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
          style={{ left: `calc(50% + ${bugXPx}px)` }}
          title={`Target ${targetWaypointId} Bearing ${String(targetBearingDeg).padStart(3, '0')}°`}
        >
          <div className="h-1.5 w-1.5 rotate-45 border border-[#FFB83D] bg-[#FFB83D]/55" />
        </div>

        {ticks.map((t) => (
          <div
            key={t.deg}
            className="absolute top-0.5 -translate-x-1/2 flex flex-col items-center"
            style={{ left: `calc(50% + ${t.xPx}px)` }}
          >
            <div className={`w-[1px] ${t.isCardinal ? 'h-1.5 bg-[#42E8FF]' : 'h-1 bg-[#F1F6FA]/45'}`} />
            <span
              className={`text-[10px] leading-none mt-0.5 ${
                t.isCardinal ? 'font-bold text-[#42E8FF]' : 'text-[#F1F6FA]/75'
              }`}
            >
              {t.label}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 text-[10px] font-hud font-bold tracking-widest tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        <span className="text-[#FFB83D]">{String(headingDeg).padStart(3, '0')}°</span>
        <span className="text-[#42E8FF]/85">
          BRG {targetWaypointId} · {String(targetBearingDeg).padStart(3, '0')}°
        </span>
      </div>
    </div>
  );
};
