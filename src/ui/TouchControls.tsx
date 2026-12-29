import React, { useRef, useState } from 'react';
import { Camera, Compass, Flame, OctagonAlert, Sparkles } from 'lucide-react';
import type { InputController } from '../core/InputController';

interface TouchControlsProps {
  input: InputController;
  onCycleCamera: () => void;
  onToggleAutopilot: () => void;
  onDeployFlares?: () => void;
  autopilot: boolean;
  joystickSize?: number;
  opacity?: number;
  leftHanded?: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  input,
  onCycleCamera,
  onToggleAutopilot,
  onDeployFlares,
  autopilot,
  joystickSize = 1.0,
  opacity = 0.85,
  leftHanded = false,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const thrRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [thrKnobY, setThrKnobY] = useState(0); // -1..1 (top = +1)
  const stickPointerId = useRef<number | null>(null);
  const thrPointerId = useRef<number | null>(null);

  const isCompactLandscape =
    typeof window !== 'undefined' && window.innerHeight < 480 && window.innerWidth > window.innerHeight;
  const stickPx = Math.round((isCompactLandscape ? 94 : 112) * joystickSize);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = rect.width * 0.42;
    let dx = (clientX - cx) / radius;
    let dy = (clientY - cy) / radius;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    input.touchBank = dx;
    input.touchPitch = -dy;
    setKnobPos({ x: dx * 34 * joystickSize, y: dy * 34 * joystickSize });
  };

  const updateThrottle = (clientY: number) => {
    const el = thrRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cy = rect.top + rect.height / 2;
    const half = rect.height * 0.42;
    const norm = Math.max(-1, Math.min(1, (cy - clientY) / half));
    setThrKnobY(norm);
    input.touchThrottle = norm;
  };

  const stickBlock = (
    <div className="pointer-events-auto flex flex-col items-center gap-2 select-none">
      <div
        id="touch-stick"
        ref={stickRef}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointerId.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          stickPointerId.current = null;
          input.touchBank = 0;
          input.touchPitch = 0;
          setKnobPos({ x: 0, y: 0 });
        }}
        onPointerCancel={() => {
          stickPointerId.current = null;
          input.touchBank = 0;
          input.touchPitch = 0;
          setKnobPos({ x: 0, y: 0 });
        }}
        style={{ width: stickPx, height: stickPx, backgroundColor: 'rgba(5, 15, 28, 0.58)' }}
        className="relative rounded-full border border-[#55E6FF]/55 backdrop-blur-sm touch-none"
      >
        <div
          className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#55E6FF] bg-[#55E6FF]/35 shadow"
          style={{
            transform: `translate(calc(-50% + ${knobPos.x}px), calc(-50% + ${knobPos.y}px))`,
          }}
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchYaw = -1;
          }}
          onPointerUp={() => {
            input.touchYaw = 0;
          }}
          onPointerLeave={() => {
            input.touchYaw = 0;
          }}
          onPointerCancel={() => {
            input.touchYaw = 0;
          }}
          className="min-h-[42px] rounded-lg border border-white/20 bg-[#071321]/80 px-3 font-hud text-xs font-bold text-[#F5F8FF] touch-none"
        >
          YAW ◀
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchYaw = 1;
          }}
          onPointerUp={() => {
            input.touchYaw = 0;
          }}
          onPointerLeave={() => {
            input.touchYaw = 0;
          }}
          onPointerCancel={() => {
            input.touchYaw = 0;
          }}
          className="min-h-[42px] rounded-lg border border-white/20 bg-[#071321]/80 px-3 font-hud text-xs font-bold text-[#F5F8FF] touch-none"
        >
          ▶ YAW
        </button>
      </div>
    </div>
  );

  const throttleBlock = (
    <div className="pointer-events-auto flex items-end gap-2.5 select-none">
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutopilot}
            aria-label="Autopilot"
            className={`flex h-11 w-11 items-center justify-center rounded-full border ${
              autopilot
                ? 'border-[#43E99A] bg-[#43E99A]/25 text-[#43E99A]'
                : 'border-white/25 bg-[#071321]/80 text-[#F5F8FF]/80'
            }`}
          >
            <Compass className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Cycle Camera"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[#071321]/80 text-[#55E6FF]"
          >
            <Camera className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDeployFlares?.();
            }}
            aria-label="Deploy Flares"
            className="flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#FFB341]/60 bg-[#071321]/85 font-hud text-[9px] font-bold text-[#FFB341] active:bg-[#FFB341]/25 touch-none"
          >
            <Sparkles className="h-3.5 w-3.5" />
            FLARE
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              input.touchAirbrake = true;
            }}
            onPointerUp={() => {
              input.touchAirbrake = false;
            }}
            onPointerLeave={() => {
              input.touchAirbrake = false;
            }}
            onPointerCancel={() => {
              input.touchAirbrake = false;
            }}
            className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#FF4848]/70 bg-[#071321]/85 font-hud text-[10px] font-bold text-[#FF4848] active:bg-[#FF4848]/25 touch-none"
          >
            <OctagonAlert className="h-4 w-4" />
            BRK
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              input.touchBoost = true;
            }}
            onPointerUp={() => {
              input.touchBoost = false;
            }}
            onPointerLeave={() => {
              input.touchBoost = false;
            }}
            onPointerCancel={() => {
              input.touchBoost = false;
            }}
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#FFB341] bg-[#071321]/88 font-hud text-[10px] font-extrabold text-[#FFB341] shadow-[0_0_16px_rgba(255,179,65,0.35)] active:bg-[#FFB341] active:text-[#071321] touch-none"
          >
            <Flame className="h-4 w-4" />
            BOOST
          </button>
        </div>
      </div>

      {/* Dedicated vertical touch throttle lever */}
      <div
        ref={thrRef}
        onPointerDown={(e) => {
          e.preventDefault();
          thrPointerId.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          updateThrottle(e.clientY);
        }}
        onPointerMove={(e) => {
          if (thrPointerId.current !== e.pointerId) return;
          updateThrottle(e.clientY);
        }}
        onPointerUp={(e) => {
          if (thrPointerId.current !== e.pointerId) return;
          thrPointerId.current = null;
          setThrKnobY(0);
          input.touchThrottle = 0;
        }}
        onPointerCancel={() => {
          thrPointerId.current = null;
          setThrKnobY(0);
          input.touchThrottle = 0;
        }}
        className="relative flex h-32 w-11 flex-col items-center justify-between rounded-2xl border border-[#55E6FF]/40 bg-[#071321]/75 py-2 touch-none"
      >
        <span className="font-hud text-[9px] font-bold text-[#FFB341]">+</span>
        <div
          className="absolute left-1/2 top-1/2 h-7 w-9 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#FFB341] bg-[#FFB341]/35"
          style={{ transform: `translate(-50%, calc(-50% - ${thrKnobY * 42}px))` }}
        />
        <span className="font-hud text-[9px] font-bold text-[#55E6FF]">−</span>
      </div>
    </div>
  );

  const isTouchDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

  return (
    <div
      style={{
        opacity,
        paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
      }}
      className={`pointer-events-none fixed inset-x-0 bottom-2 z-30 flex items-end justify-between ${
        isTouchDevice ? '' : 'lg:hidden'
      }`}
    >
      {leftHanded ? throttleBlock : stickBlock}
      {leftHanded ? stickBlock : throttleBlock}
    </div>
  );
};
