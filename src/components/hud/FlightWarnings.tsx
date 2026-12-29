import React from 'react';

interface FlightWarningsProps {
  crashed: boolean;
  terrainWarning: boolean;
  stallWarning: boolean;
  overspeedWarning: boolean;
  aglM: number;
  onReset: () => void;
}

export const FlightWarnings: React.FC<FlightWarningsProps> = ({
  crashed,
  terrainWarning,
  stallWarning,
  overspeedWarning,
  aglM,
  onReset,
}) => {
  if (crashed) {
    return (
      <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#FF4848] bg-rose-950/90 px-4 py-2 font-hud text-sm font-bold tracking-wider text-[#F5F8FF] shadow-lg">
        <span>TERRAIN / WATER IMPACT</span>
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg bg-[#FFB341] px-3 py-1 text-xs font-extrabold text-[#071321] hover:brightness-110"
        >
          RESET (R)
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 font-hud">
      {terrainWarning && (
        <div className="animate-pulse rounded-lg border border-[#FF4848] bg-rose-950/85 px-3 py-0.5 text-xs font-extrabold tracking-widest text-[#F5F8FF]">
          TERRAIN — PULL UP ({aglM}m AGL)
        </div>
      )}
      {stallWarning && (
        <div className="animate-pulse rounded-lg border border-[#FFB341] bg-amber-950/85 px-3 py-0.5 text-xs font-extrabold tracking-widest text-[#FFB341]">
          STALL — ADD THROTTLE
        </div>
      )}
      {overspeedWarning && (
        <div className="animate-pulse rounded-lg border border-[#FF4848] bg-rose-950/85 px-3 py-0.5 text-xs font-extrabold tracking-widest text-[#FFB341]">
          MAX MACH — DEPLOY AIRBRAKE (B)
        </div>
      )}
    </div>
  );
};
