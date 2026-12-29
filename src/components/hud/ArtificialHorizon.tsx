import React from 'react';

interface ArtificialHorizonProps {
  pitchDeg: number;
  rollDeg: number;
  aoaDeg: number;
}

export const ArtificialHorizon: React.FC<ArtificialHorizonProps> = ({
  pitchDeg,
  rollDeg,
  aoaDeg,
}) => {
  const pitchShift = Math.max(-44, Math.min(44, pitchDeg * 1.35));
  const fpvShift = Math.max(-18, Math.min(18, aoaDeg * 1.2));

  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-80">
      {/* Bank arc scale */}
      <svg width="160" height="160" viewBox="-80 -80 160 160" className="overflow-visible">
        <path
          d="M -48 -42 A 64 64 0 0 1 48 -42"
          fill="none"
          stroke="rgba(85, 230, 255, 0.35)"
          strokeWidth="1.2"
        />
        <polygon points="0,-66 -3.5,-73 3.5,-73" fill="#FFB341" />

        {/* Rotating pitch ladder & artificial horizon */}
        <g transform={`rotate(${-rollDeg}) translate(0, ${pitchShift})`}>
          {/* 0 deg horizon bar */}
          <line x1="-46" y1="0" x2="-14" y2="0" stroke="#55E6FF" strokeWidth="1.5" />
          <line x1="14" y1="0" x2="46" y2="0" stroke="#55E6FF" strokeWidth="1.5" />
          <line x1="-46" y1="0" x2="-46" y2="5" stroke="#55E6FF" strokeWidth="1.4" />
          <line x1="46" y1="0" x2="46" y2="5" stroke="#55E6FF" strokeWidth="1.4" />

          {/* +10 deg climb bar */}
          <line x1="-26" y1="-22" x2="-10" y2="-22" stroke="#55E6FF" strokeWidth="1.1" strokeOpacity="0.7" />
          <line x1="10" y1="-22" x2="26" y2="-22" stroke="#55E6FF" strokeWidth="1.1" strokeOpacity="0.7" />

          {/* -10 deg dive dashed bar */}
          <line x1="-26" y1="22" x2="-10" y2="22" stroke="#FFB341" strokeWidth="1.1" strokeDasharray="4 3" strokeOpacity="0.7" />
          <line x1="10" y1="22" x2="26" y2="22" stroke="#FFB341" strokeWidth="1.1" strokeDasharray="4 3" strokeOpacity="0.7" />
        </g>

        {/* Flight Path Vector */}
        <g transform={`translate(0, ${fpvShift})`}>
          <circle cx="0" cy="0" r="5" fill="none" stroke="#43E99A" strokeWidth="1.5" />
          <line x1="-11" y1="0" x2="-5" y2="0" stroke="#43E99A" strokeWidth="1.5" />
          <line x1="5" y1="0" x2="11" y2="0" stroke="#43E99A" strokeWidth="1.5" />
          <line x1="0" y1="-5" x2="0" y2="-10" stroke="#43E99A" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
};
