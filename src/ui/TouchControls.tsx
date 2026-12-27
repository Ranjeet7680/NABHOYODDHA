import React, { useRef, useState } from 'react';
import { Camera, Compass, Flame } from 'lucide-react';
import type { InputController } from '../core/InputController';

interface TouchControlsProps {
  input: InputController;
  onCycleCamera: () => void;
  onToggleAutopilot: () => void;
  autopilot: boolean;
  joystickSize?: number;
  opacity?: number;
  leftHanded?: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  input,
  onCycleCamera,
  onToggleAutopilot,
  autopilot,
  joystickSize = 1.0,
  opacity = 0.85,
  leftHanded = false,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const stickPointerId = useRef<number | null>(null);
  const [thrSlider, setThrSlider] = useState(0);

  const stickPx = Math.round(112 * joystickSize);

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

  const stickBlock = (
    <div className="pointer-events-auto flex flex-col items-center gap-2">
      <div
        id="touch-stick"
        ref={stickRef}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointerId.current = e.pointerId;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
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
        style={{ width: stickPx, height: stickPx }}
        className="relative rounded-full border border-cyan-400/55 bg-slate-950/60 backdrop-blur-sm touch-none"
      >
        <div
          className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-300 bg-cyan-400/35 shadow"
          style={{ transform: `translate(calc(-50% + ${knobPos.x}px), calc(-50% + ${knobPos.y}px))` }}
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onPointerDown={() => { input.touchYaw = -1; }}
          onPointerUp={() => { input.touchYaw = 0; }}
          onPointerLeave={() => { input.touchYaw = 0; }}
          onPointerCancel={() => { input.touchYaw = 0; }}
          className="min-h-[40px] rounded-lg border border-white/20 bg-slate-950/80 px-3 text-xs font-bold text-slate-200"
        >
          YAW ◀
        </button>
        <button
          type="button"
          onPointerDown={() => { input.touchYaw = 1; }}
          onPointerUp={() => { input.touchYaw = 0; }}
          onPointerLeave={() => { input.touchYaw = 0; }}
          onPointerCancel={() => { input.touchYaw = 0; }}
          className="min-h-[40px] rounded-lg border border-white/20 bg-slate-950/80 px-3 text-xs font-bold text-slate-200"
        >
          ▶ YAW
        </button>
      </div>
    </div>
  );

  const throttleBlock = (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAutopilot}
          aria-label="Autopilot"
          className={`flex h-11 w-11 items-center justify-center rounded-full border ${
            autopilot ? 'border-cyan-400 bg-cyan-500/30 text-cyan-200' : 'border-white/25 bg-slate-950/80 text-slate-300'
          }`}
        >
          <Compass className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onCycleCamera}
          aria-label="Cycle Camera"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-slate-950/80 text-cyan-300"
        >
          <Camera className="h-5 w-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => { input.touchBoost = true; }}
          onPointerUp={() => { input.touchBoost = false; }}
          onPointerLeave={() => { input.touchBoost = false; }}
          onPointerCancel={() => { input.touchBoost = false; }}
          className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/25 text-[10px] font-extrabold text-amber-200 active:bg-amber-500/50"
        >
          <Flame className="h-4 w-4 text-amber-400" />
          BOOST
        </button>
      </div>

      {/* Vertical-feel throttle slider + quick buttons */}
      <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1.5">
        <span className="text-[10px] font-bold text-slate-300">THR</span>
        <input
          type="range"
          min="-1"
          max="1"
          step="0.1"
          value={thrSlider}
          onChange={(e) => {
            const v = Number(e.target.value);
            setThrSlider(v);
            input.touchThrottle = v;
          }}
          onPointerUp={() => {
            setThrSlider(0);
            input.touchThrottle = 0;
          }}
          className="w-24 accent-amber-400"
        />
      </div>
    </div>
  );

  return (
    <div
      style={{ opacity }}
      className="pointer-events-none fixed inset-x-0 bottom-36 z-30 flex items-end justify-between px-4 md:hidden"
    >
      {leftHanded ? throttleBlock : stickBlock}
      {leftHanded ? stickBlock : throttleBlock}
    </div>
  );
};
