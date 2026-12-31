import React from 'react';

interface AltitudeTapeProps {
  altitudeM: number;
  aglM: number;
  verticalSpeedMs: number;
  terrainWarning: boolean;
  minimal?: boolean;
}

export const AltitudeTape: React.FC<AltitudeTapeProps> = ({
  altitudeM,
  aglM,
  verticalSpeedMs,
  terrainWarning,
  minimal = false,
}) => {
  const step = 100;
  const centerTick = Math.round(altitudeM / step) * step;
  const ticks = [-100, 0, 100]
    .map((off) => centerTick + off)
    .filter((v) => v >= 0);

  const vsSign = verticalSpeedMs > 1 ? '▲' : verticalSpeedMs < -1 ? '▼' : '•';
  const vsColor = verticalSpeedMs > 2 ? '#42F5A1' : verticalSpeedMs < -8 ? '#FF8533' : '#42E8FF';

  return (
    <div
      className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 sm:px-2 sm:py-1 backdrop-blur-[3px] shadow-[0_2px_10px_rgba(0,0,0,0.35)] ${
        terrainWarning ? 'border-[#FF4141]/80' : 'border-[#42E8FF]/28'
      }`}
      style={{ backgroundColor: 'rgba(8, 19, 31, 0.36)' }}
    >
      <div className="min-w-[46px] sm:min-w-[54px] text-right font-hud tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between text-[7.5px] sm:text-[8px] font-bold tracking-[0.12em] text-[#42E8FF]">
          <span style={{ color: vsColor }}>
            {vsSign}
            {verticalSpeedMs >= 0 ? `+${verticalSpeedMs}` : verticalSpeedMs}
          </span>
          <span>ALT</span>
        </div>
        <div
          className={`text-sm sm:text-base font-extrabold leading-none tracking-tight ${
            terrainWarning ? 'text-[#FF4141]' : 'text-[#F1F6FA]'
          }`}
        >
          {altitudeM}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-1 text-[8px] sm:text-[9px] text-[#F1F6FA]/75">
          <span className={aglM < 95 ? 'font-bold text-[#FF8533]' : 'text-[#42F5A1]'}>
            AGL {aglM}m
          </span>
          <span>m</span>
        </div>
      </div>

      {/* Ultra-slim vertical altitude scale (desktop) */}
      {!minimal && (
        <div className="relative hidden lg:block h-16 w-8 overflow-hidden border-l border-[#42E8FF]/25 pl-1 font-hud text-[9px] tabular-nums">
          {ticks.map((val) => {
            const yOffset = (altitudeM - val) * 0.22;
            return (
              <div
                key={val}
                className="absolute left-0 flex items-center gap-0.5 -translate-y-1/2"
                style={{ top: `calc(50% + ${yOffset}px)` }}
              >
                <div className="h-[1px] w-1.5 bg-[#42E8FF]/60" />
                <span className="text-[#F1F6FA]/55">{val}</span>
              </div>
            );
          })}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[1.5px] w-2.5 bg-[#FFB83D]" />
        </div>
      )}
    </div>
  );
};
