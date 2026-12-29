import React from 'react';
import artFlightKeyart from '../../assets/art-flight-keyart.jpg';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';

interface FlightDeckLoaderProps {
  label?: string;
  sublabel?: string;
}

/**
 * Shared full-bleed flight deck loading overlay using the NABHOYODDHA key art.
 */
export const FlightDeckLoader: React.FC<FlightDeckLoaderProps> = ({
  label = 'PREPARING FLIGHT DECK...',
  sublabel = 'INITIALIZING SYSTEMS · SKYROOT GAMING TECH',
}) => (
  <div className="ny-scanline relative flex h-[100dvh] w-screen flex-col items-center justify-center overflow-hidden bg-[#040810] px-6 text-white">
    <img
      src={artFlightKeyart}
      alt=""
      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50 scale-[1.02]"
    />
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040810]/95 via-[#071321]/55 to-[#040810]/85" />

    <div className="ny-enter relative z-10 flex w-full max-w-md flex-col items-center text-center">
      <div className="ny-pulse-glow relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-cyan-400/45 bg-[#071321]/80 backdrop-blur-md">
        <div className="absolute inset-1 rounded-full border border-dashed border-amber-400/60 animate-[spin_6s_linear_infinite]" />
        <div className="absolute inset-2.5 rounded-full border border-dotted border-cyan-300/45 animate-[spin_10s_linear_infinite_reverse]" />
        <img
          src={logoImg}
          alt="NABHOYODDHA"
          className="h-14 w-14 rounded-full object-cover"
        />
      </div>

      <div className="font-heading text-sm font-black tracking-[0.22em] text-cyan-200 uppercase drop-shadow">
        {label}
      </div>
      <div className="mt-1.5 font-hud text-[11px] font-semibold tracking-[0.18em] text-amber-300/90 uppercase">
        {sublabel}
      </div>

      <div className="mt-4 h-1.5 w-64 overflow-hidden rounded-full border border-white/15 bg-slate-900/80">
        <div className="h-full w-1/2 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-cyan-300" />
      </div>
    </div>
  </div>
);
