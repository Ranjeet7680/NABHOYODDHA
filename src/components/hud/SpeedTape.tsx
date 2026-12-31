import React from 'react';

interface SpeedTapeProps {
  speedKmh: number;
  mach: number;
  accelMs2: number;
  afterburner: boolean;
  overspeedWarning: boolean;
  minimal?: boolean;
}

export const SpeedTape: React.FC<SpeedTapeProps> = ({
  speedKmh,
  mach,
  accelMs2,
  afterburner,
  overspeedWarning,
  minimal = false,
}) => {
  const step = 100;
  const centerTick = Math.round(speedKmh / step) * step;
  const ticks = [-100, 0, 100]
    .map((off) => centerTick + off)
    .filter((v) => v >= 0 && v <= 1900);

  const accelLabel = accelMs2 > 3 ? '▲' : accelMs2 < -3 ? '▼' : '•';
  const accelColor = accelMs2 > 3 ? '#42F5A1' : accelMs2 < -3 ? '#FFB83D' : '#42E8FF';

  return (
    <div
      className="flex items-center gap-1 rounded-lg border border-[#42E8FF]/28 px-1.5 py-0.5 sm:px-2 sm:py-1 backdrop-blur-[3px] shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
      style={{ backgroundColor: 'rgba(8, 19, 31, 0.36)' }}
    >
      {/* Ultra-slim vertical speed scale (desktop) */}
      {!minimal && (
        <div className="relative hidden lg:block h-16 w-8 overflow-hidden border-r border-[#42E8FF]/25 pr-1 font-hud text-[9px] tabular-nums">
          {ticks.map((val) => {
            const yOffset = (speedKmh - val) * 0.22;
            return (
              <div
                key={val}
                className="absolute right-0 flex items-center gap-0.5 -translate-y-1/2"
                style={{ top: `calc(50% + ${yOffset}px)` }}
              >
                <span className="text-[#F1F6FA]/55">{val}</span>
                <div className="h-[1px] w-1.5 bg-[#42E8FF]/60" />
              </div>
            );
          })}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 h-[1.5px] w-2.5 bg-[#FFB83D]" />
        </div>
      )}

      {/* Compact digital airspeed */}
      <div className="min-w-[44px] sm:min-w-[52px] font-hud tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between text-[7.5px] sm:text-[8px] font-bold tracking-[0.12em] text-[#42E8FF]">
          <span>IAS</span>
          <span style={{ color: accelColor }}>{accelLabel}</span>
        </div>
        <div
          className={`text-sm sm:text-base font-extrabold leading-none tracking-tight ${
            overspeedWarning ? 'text-[#FF4141]' : afterburner ? 'text-[#FFB83D]' : 'text-[#F1F6FA]'
          }`}
        >
          {speedKmh}
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-1 text-[8px] sm:text-[9px] text-[#F1F6FA]/75">
          <span>km/h</span>
          <span className="font-semibold text-[#42E8FF]">M {mach.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
};
