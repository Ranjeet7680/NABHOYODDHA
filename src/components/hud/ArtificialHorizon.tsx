import React from 'react';

interface ArtificialHorizonProps {
  pitchDeg: number;
  rollDeg: number;
  aoaDeg: number;
  minimal?: boolean;
}

export const ArtificialHorizon: React.FC<ArtificialHorizonProps> = ({
  pitchDeg,
  rollDeg,
  aoaDeg,
  minimal = false,
}) => {
  const pitchShift = Math.max(-40, Math.min(40, pitchDeg * 1.3));
  const fpvShift = Math.max(-16, Math.min(16, aoaDeg * 1.1));

  return (
    <div className="pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 opacity-78">
      <svg width="164" height="164" viewBox="-82 -82 164 164" className="overflow-visible">
        {/* Minimal center targeting reticle */}
        <circle cx="0" cy="0" r="2.2" fill="#42E8FF" opacity="0.85" />
        <line x1="-9" y1="0" x2="-4" y2="0" stroke="#42E8FF" strokeWidth="1.1" strokeOpacity="0.65" />
        <line x1="4" y1="0" x2="9" y2="0" stroke="#42E8FF" strokeWidth="1.1" strokeOpacity="0.65" />
        <line x1="0" y1="-9" x2="0" y2="-4" stroke="#42E8FF" strokeWidth="1.1" strokeOpacity="0.65" />

        {!minimal && (
          <>
            {/* Bank angle arc & pointer */}
            <path
              d="M -46 -40 A 61 61 0 0 1 46 -40"
              fill="none"
              stroke="rgba(66, 232, 255, 0.34)"
              strokeWidth="1.1"
            />
            <polygon points="0,-63 -3,-70 3,-70" fill="#FFB83D" />

            {/* Rotating pitch ladder & artificial horizon */}
            <g transform={`rotate(${-rollDeg}) translate(0, ${pitchShift})`}>
              <line x1="-44" y1="0" x2="-15" y2="0" stroke="#42E8FF" strokeWidth="1.35" strokeOpacity="0.88" />
              <line x1="15" y1="0" x2="44" y2="0" stroke="#42E8FF" strokeWidth="1.35" strokeOpacity="0.88" />
              <line x1="-44" y1="0" x2="-44" y2="5" stroke="#42E8FF" strokeWidth="1.3" />
              <line x1="44" y1="0" x2="44" y2="5" stroke="#42E8FF" strokeWidth="1.3" />

              <line x1="-24" y1="-20" x2="-10" y2="-20" stroke="#42E8FF" strokeWidth="1.0" strokeOpacity="0.65" />
              <line x1="10" y1="-20" x2="24" y2="-20" stroke="#42E8FF" strokeWidth="1.0" strokeOpacity="0.65" />

              <line x1="-24" y1="20" x2="-10" y2="20" stroke="#FFB83D" strokeWidth="1.0" strokeDasharray="3.5 3" strokeOpacity="0.65" />
              <line x1="10" y1="20" x2="24" y2="20" stroke="#FFB83D" strokeWidth="1.0" strokeDasharray="3.5 3" strokeOpacity="0.65" />
            </g>
          </>
        )}

        {/* Flight Path Indicator */}
        <g transform={`translate(0, ${fpvShift})`}>
          <circle cx="0" cy="0" r="4.5" fill="none" stroke="#42F5A1" strokeWidth="1.35" />
          <line x1="-10" y1="0" x2="-4.5" y2="0" stroke="#42F5A1" strokeWidth="1.35" />
          <line x1="4.5" y1="0" x2="10" y2="0" stroke="#42F5A1" strokeWidth="1.35" />
          <line x1="0" y1="-4.5" x2="0" y2="-9" stroke="#42F5A1" strokeWidth="1.35" />
        </g>
      </svg>
    </div>
  );
};
