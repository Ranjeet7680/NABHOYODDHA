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
  healthPct?: number;
  fuelPct?: number;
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
  onGround = false,
  landingGrade = null,
  healthPct = 100,
  fuelPct = 100,
}) => {
  return (
    <div
      className="rounded-lg border border-[#42E8FF]/28 px-2.5 py-1.5 font-hud text-[11px] tabular-nums backdrop-blur-[3px]"
      style={{ backgroundColor: 'rgba(8, 19, 31, 0.42)' }}
    >
      <div className="flex items-center gap-3">
        <span>
          THR{' '}
          <strong className={afterburnerActive ? 'text-[#FF8533]' : 'text-[#F1F6FA]'}>
            {afterburnerActive ? `AB ${enginePowerPct}%` : `${throttlePct}%`}
          </strong>
        </span>
        <span>
          G{' '}
          <strong className={Math.abs(gLoad) >= 5.5 ? 'text-[#FFB83D]' : 'text-[#42E8FF]'}>
            {gLoad >= 0 ? `+${gLoad.toFixed(1)}` : gLoad.toFixed(1)}
          </strong>
        </span>
        <span>
          HP <strong className={healthPct < 35 ? 'text-[#FF4141]' : 'text-[#42F5A1]'}>{healthPct}%</strong>
        </span>
        <span>
          FUEL <strong className={fuelPct < 20 ? 'text-[#FF8533]' : 'text-[#42E8FF]'}>{fuelPct}%</strong>
        </span>
        {airbrakeActive && <span className="font-bold text-[#FF4141]">BRK</span>}
        {showFps && <span className="hidden sm:inline text-[#F1F6FA]/55">{fps} FPS</span>}
      </div>

      <div className="mt-1 flex items-center gap-2">
        <div className="h-1 w-20 overflow-hidden rounded-full bg-slate-800/80">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${afterburnerActive ? 100 : throttlePct}%`,
              backgroundColor: afterburnerActive ? '#FF8533' : '#42E8FF',
            }}
          />
        </div>
        <div className="h-1 w-12 overflow-hidden rounded-full bg-slate-800/80" title="Afterburner Energy">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${Math.round(boostEnergy * 100)}%`,
              backgroundColor: boostCooldown ? '#FF4141' : '#42F5A1',
            }}
          />
        </div>
        <span className={gearDeployed ? 'text-[#42F5A1] font-bold text-[10px]' : 'text-[#F1F6FA]/45 text-[10px]'}>
          GEAR(G) {gearDeployed ? 'DN' : 'UP'}
        </span>
        <span className="text-[10px] text-[#F1F6FA]/65">
          {String(Math.min(activeGateIndex + 1, totalGates)).padStart(2, '0')}/{String(totalGates).padStart(2, '0')}
        </span>
        <span className={`text-[10px] font-bold ${flightAssist ? 'text-[#42F5A1]' : 'text-[#FFB83D]'}`}>
          {flightAssist ? 'ASSIST' : 'MAN'}
        </span>
        {onGround && <span className="text-[10px] text-[#42F5A1] font-bold">RWY</span>}
        {landingGrade && <span className="text-[10px] text-[#FFB83D]">· {landingGrade}</span>}
      </div>
    </div>
  );
};
