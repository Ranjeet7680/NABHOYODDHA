import React from 'react';

interface EnginePanelProps {
  throttlePct: number;
  enginePowerPct: number;
  afterburnerActive: boolean;
  boostEnergy: number;
  boostCooldown: boolean;
  gLoad: number;
  airbrakeActive: boolean;
  flightAssist: boolean;
  fps: number;
  activeGateIndex: number;
  totalGates: number;
  showFps: boolean;
  gearDeployed?: boolean;
  flapsDeployed?: boolean;
  landingLights?: boolean;
  knifeEdgeActive?: boolean;
  onGround?: boolean;
  landingGrade?: string | null;
}

export const EnginePanel: React.FC<EnginePanelProps> = ({
  throttlePct,
  enginePowerPct,
  afterburnerActive,
  boostEnergy,
  boostCooldown,
  gLoad,
  airbrakeActive,
  flightAssist,
  fps,
  activeGateIndex,
  totalGates,
  showFps,
  gearDeployed = false,
  flapsDeployed = false,
  landingLights = false,
  knifeEdgeActive = false,
  onGround = false,
  landingGrade = null,
}) => {
  return (
    <div
      className="rounded-xl border border-[#55E6FF]/28 px-3 py-2 font-hud text-xs tabular-nums backdrop-blur-md"
      style={{ backgroundColor: 'rgba(5, 15, 28, 0.68)' }}
    >
      <div className="flex items-center gap-3.5">
        <span>
          THR{' '}
          <strong className={afterburnerActive ? 'text-[#FFB341]' : 'text-[#F5F8FF]'}>
            {afterburnerActive ? `AB ${enginePowerPct}%` : `${throttlePct}%`}
          </strong>
        </span>
        <span>
          G{' '}
          <strong className={Math.abs(gLoad) >= 5.5 ? 'text-[#FFB341]' : 'text-[#55E6FF]'}>
            {gLoad >= 0 ? `+${gLoad.toFixed(1)}` : gLoad.toFixed(1)}
          </strong>
        </span>
        {airbrakeActive && <span className="font-bold text-[#FF4848]">BRK</span>}
        {showFps && <span className="hidden sm:inline text-[#F5F8FF]/55">{fps} FPS</span>}
      </div>

      {/* Throttle + Boost Energy bars */}
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${afterburnerActive ? 100 : throttlePct}%`,
              backgroundColor: afterburnerActive ? '#FFB341' : '#55E6FF',
            }}
          />
        </div>
        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800/90" title="Afterburner Energy">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${Math.round(boostEnergy * 100)}%`,
              backgroundColor: boostCooldown ? '#FF4848' : '#43E99A',
            }}
          />
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between text-[11px] text-[#F5F8FF]/75">
        <span>Gate {Math.min(activeGateIndex + 1, totalGates)}/{totalGates}</span>
        <span className={flightAssist ? 'text-[#43E99A]' : 'text-[#FFB341]'}>
          {flightAssist ? 'ASSIST ON' : 'MANUAL'}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
        <span className={gearDeployed ? 'text-[#43E99A]' : 'text-[#F5F8FF]/40'}>GEAR(K)</span>
        <span className={flapsDeployed ? 'text-[#55E6FF]' : 'text-[#F5F8FF]/40'}>FLAP(J)</span>
        <span className={landingLights ? 'text-[#FFB341]' : 'text-[#F5F8FF]/40'}>LGHT(L)</span>
        <span className="text-[#FFB341]/90">FLR(F)</span>
        {knifeEdgeActive && <span className="rounded bg-[#55E6FF]/20 px-1 text-[#55E6FF]">KNIFE EDGE</span>}
        {onGround && <span className="text-[#43E99A]">ON RWY</span>}
        {landingGrade && <span className="text-[#FFB341]">· {landingGrade}</span>}
      </div>
    </div>
  );
};
