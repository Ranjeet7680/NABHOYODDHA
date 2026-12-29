import React from 'react';

interface SpeedTapeProps {
  speedKmh: number;
  mach: number;
  accelMs2: number;
  afterburner: boolean;
  overspeedWarning: boolean;
}

export const SpeedTape: React.FC<SpeedTapeProps> = ({
  speedKmh,
  mach,
  accelMs2,
  afterburner,
  overspeedWarning,
}) => {
  const step = 100;
  const centerTick = Math.round(speedKmh / step) * step;
  const ticks = [-200, -100, 0, 100, 200]
    .map((off) => centerTick + off)
    .filter((v) => v >= 0 && v <= 1900);

  const accelLabel = accelMs2 > 3 ? '▲' : accelMs2 < -3 ? '▼' : '•';
  const accelColor = accelMs2 > 3 ? '#43E99A' : accelMs2 < -3 ? '#FFB341' : '#55E6FF';

  return (
    <div
      className="flex items-center gap-2 rounded-xl border border-[#55E6FF]/28 px-2 py-1.5 lg:px-2.5 lg:py-2 backdrop-blur-md"
      style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
    >
      {/* Animated vertical scale ticks (desktop only so landscape mobile stays clutter-free) */}
      <div className="relative hidden lg:block h-28 w-12 overflow-hidden border-r border-[#55E6FF]/25 pr-1 font-hud text-[11px] tabular-nums">
        {ticks.map((val) => {
          const yOffset = (speedKmh - val) * 0.24;
          return (
            <div
              key={val}
              className="absolute right-0 flex items-center gap-1 -translate-y-1/2"
              style={{ top: `calc(50% + ${yOffset}px)` }}
            >
              <span className="text-[#F5F8FF]/60">{val}</span>
              <div className="h-[1px] w-2 bg-[#55E6FF]/60" />
            </div>
          );
        })}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 h-[2px] w-3 bg-[#FFB341]" />
      </div>

      {/* Primary digital speed readout */}
      <div className="min-w-[64px] lg:min-w-[76px] font-hud tabular-nums">
        <div className="flex items-center justify-between text-[9px] lg:text-[10px] font-bold tracking-widest text-[#55E6FF]">
          <span>IAS</span>
          <span style={{ color: accelColor }}>{accelLabel}</span>
        </div>
        <div
          className={`text-xl lg:text-3xl font-extrabold leading-tight tracking-tight ${
            overspeedWarning ? 'text-[#FF4848]' : afterburner ? 'text-[#FFB341]' : 'text-[#F5F8FF]'
          }`}
        >
          {speedKmh}
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#F5F8FF]/70">
          <span>km/h</span>
          <span className="font-semibold text-[#55E6FF]">M {mach.toFixed(2)}</span>
        </div>
        {overspeedWarning && (
          <div className="mt-0.5 text-[10px] font-extrabold tracking-wider text-[#FF4848] animate-pulse">
            OVERSPEED
          </div>
        )}
      </div>
    </div>
  );
};
