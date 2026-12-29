import React from 'react';

interface AltitudeTapeProps {
  altitudeM: number;
  aglM: number;
  verticalSpeedMs: number;
  terrainWarning: boolean;
}

export const AltitudeTape: React.FC<AltitudeTapeProps> = ({
  altitudeM,
  aglM,
  verticalSpeedMs,
  terrainWarning,
}) => {
  const step = 100;
  const centerTick = Math.round(altitudeM / step) * step;
  const ticks = [-200, -100, 0, 100, 200]
    .map((off) => centerTick + off)
    .filter((v) => v >= 0);

  const vsSign = verticalSpeedMs > 1 ? '▲' : verticalSpeedMs < -1 ? '▼' : '•';
  const vsColor = verticalSpeedMs > 2 ? '#43E99A' : verticalSpeedMs < -8 ? '#FFB341' : '#55E6FF';

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 lg:px-2.5 lg:py-2 backdrop-blur-md ${
        terrainWarning ? 'border-[#FF4848]/80' : 'border-[#55E6FF]/28'
      }`}
      style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
    >
      <div className="min-w-[66px] lg:min-w-[78px] text-right font-hud tabular-nums">
        <div className="flex items-center justify-between text-[9px] lg:text-[10px] font-bold tracking-widest text-[#55E6FF]">
          <span style={{ color: vsColor }}>
            {vsSign} {verticalSpeedMs >= 0 ? `+${verticalSpeedMs}` : verticalSpeedMs}
          </span>
          <span>ALT</span>
        </div>
        <div
          className={`text-xl lg:text-3xl font-extrabold leading-tight tracking-tight ${
            terrainWarning ? 'text-[#FF4848]' : 'text-[#F5F8FF]'
          }`}
        >
          {altitudeM}
        </div>
        <div className="flex items-center justify-between text-[10px] lg:text-[11px] text-[#F5F8FF]/70">
          <span className={aglM < 95 ? 'font-bold text-[#FFB341]' : 'text-[#43E99A]'}>
            AGL {aglM}m
          </span>
          <span>m MSL</span>
        </div>
      </div>

      {/* Animated vertical altitude scale (desktop only so landscape mobile stays clutter-free) */}
      <div className="relative hidden lg:block h-28 w-12 overflow-hidden border-l border-[#55E6FF]/25 pl-1 font-hud text-[11px] tabular-nums">
        {ticks.map((val) => {
          const yOffset = (altitudeM - val) * 0.24;
          return (
            <div
              key={val}
              className="absolute left-0 flex items-center gap-1 -translate-y-1/2"
              style={{ top: `calc(50% + ${yOffset}px)` }}
            >
              <div className="h-[1px] w-2 bg-[#55E6FF]/60" />
              <span className="text-[#F5F8FF]/60">{val}</span>
            </div>
          );
        })}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-3 bg-[#FFB341]" />
      </div>
    </div>
  );
};
