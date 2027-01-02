import React, { useRef, useState } from 'react';
import {
  ArrowDownUp,
  Camera,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Map as MapIcon,
  MoreHorizontal,
  OctagonAlert,
  Pause,
  Sparkles,
  X,
} from 'lucide-react';
import { Radar } from '../components/hud/Radar';
import type { InputController } from '../core/InputController';
import type { CameraRig } from '../systems/CameraRig';
import type { HudControlPosition } from '../types/game';

interface TouchControlsProps {
  input: InputController;
  cameraRig?: CameraRig;
  throttlePct: number;
  afterburnerActive: boolean;
  gearDeployed: boolean;
  flareCooldown: number;
  autopilot: boolean;
  onCycleCamera: () => void;
  onToggleAutopilot: () => void;
  onToggleGear: () => void;
  onDeployFlares?: () => void;
  onOpenMap?: () => void;
  onPause?: () => void;
  joystickSizePx?: number;
  joystickMode?: 'fixed' | 'floating';
  opacity?: number;
  leftHanded?: boolean;
  hudPositions?: Record<string, HudControlPosition>;
  miniMapProps?: {
    mapDataUrl: string;
    jetX: number;
    jetZ: number;
    headingDeg: number;
    activeWaypoints: string[];
    activeGateIndex: number;
    routeColor: string;
    distanceKm: number;
    showMiniMap: boolean;
  };
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  input,
  cameraRig,
  throttlePct,
  afterburnerActive,
  gearDeployed,
  flareCooldown,
  autopilot,
  onCycleCamera,
  onToggleAutopilot,
  onToggleGear,
  onDeployFlares,
  onOpenMap,
  onPause,
  joystickSizePx = 124,
  joystickMode = 'fixed',
  opacity = 0.86,
  leftHanded = false,
  hudPositions = {},
  miniMapProps,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const thrRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);
  const [thrVisualPct, setThrVisualPct] = useState<number | null>(null);
  const [abZoneActive, setAbZoneActive] = useState(false);
  const [freeLookActive, setFreeLookActive] = useState(false);
  const [secondaryOpen, setSecondaryOpen] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const thrPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lookLastRef = useRef({ x: 0, y: 0 });

  const shortLandscape =
    typeof window !== 'undefined' && window.innerHeight > 0 && window.innerHeight <= 420;
  const clampedStickPx = Math.max(
    96,
    Math.min(160, Math.round(shortLandscape ? Math.min(joystickSizePx, 108) : joystickSizePx)),
  );
  const maxTravel = clampedStickPx * 0.34;
  const effectiveThrPct = thrVisualPct !== null ? thrVisualPct : throttlePct;

  const updateStick = (clientX: number, clientY: number, originX?: number, originY?: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = originX ?? rect.left + rect.width / 2;
    const cy = originY ?? rect.top + rect.height / 2;
    const radius = clampedStickPx * 0.42;
    let dx = (clientX - cx) / radius;
    let dy = (clientY - cy) / radius;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }
    input.touchBank = dx;
    // Drag upward (dy < 0) -> Nose down (pitchInput < 0); Drag downward -> Nose up
    input.touchPitch = dy;
    setKnobPos({ x: dx * maxTravel, y: dy * maxTravel });
  };

  const updateThrottleSlider = (clientY: number) => {
    const el = thrRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const topZone = 24;
    const rel = 1 - (clientY - (rect.top + topZone)) / Math.max(40, rect.height - topZone - 10);
    const clamped = Math.max(0, Math.min(1.15, rel));
    if (clamped > 1.01) {
      setAbZoneActive(true);
      setThrVisualPct(100);
      input.touchThrottleTarget = 1.0;
      input.touchBoost = true;
    } else {
      setAbZoneActive(false);
      const pct = Math.max(0, Math.min(1, clamped));
      setThrVisualPct(Math.round(pct * 100));
      input.touchThrottleTarget = pct;
      input.touchBoost = false;
    }
  };

  const customOffset = (id: string) => {
    const pos = hudPositions[id];
    if (!pos) return undefined;
    return {
      transform: `translate(${pos.xPct}px, ${pos.yPct}px) scale(${pos.scale ?? 1})`,
    };
  };

  const stickBlock = (
    <div
      className="pointer-events-auto flex flex-col items-start gap-2 select-none touch-none"
      style={customOffset('joystick')}
    >
      {/* Optional compact mini radar above joystick (portrait / tall screens only so landscape SpeedTape stays clear) */}
      {miniMapProps?.showMiniMap && (typeof window === 'undefined' || window.innerHeight >= 540) && (
        <div className="hidden sm:block lg:hidden mb-0.5">
          <Radar
            mapDataUrl={miniMapProps.mapDataUrl}
            jetX={miniMapProps.jetX}
            jetZ={miniMapProps.jetZ}
            headingDeg={miniMapProps.headingDeg}
            activeWaypoints={miniMapProps.activeWaypoints}
            activeGateIndex={miniMapProps.activeGateIndex}
            routeColor={miniMapProps.routeColor}
            distanceKm={miniMapProps.distanceKm}
            compactSize={84}
          />
        </div>
      )}

      {/* Virtual Joystick */}
      <div
        id="touch-stick"
        ref={stickRef}
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointerId.current = e.pointerId;
          setStickActive(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          if (joystickMode === 'floating') {
            setFloatingCenter({ x: e.clientX, y: e.clientY });
            updateStick(e.clientX, e.clientY, e.clientX, e.clientY);
          } else {
            updateStick(e.clientX, e.clientY);
          }
          input.rumble(18, 0.12, 0.08);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY, floatingCenter?.x, floatingCenter?.y);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          stickPointerId.current = null;
          setStickActive(false);
          setFloatingCenter(null);
          input.touchBank = 0;
          input.touchPitch = 0;
          setKnobPos({ x: 0, y: 0 });
        }}
        onPointerCancel={() => {
          stickPointerId.current = null;
          setStickActive(false);
          setFloatingCenter(null);
          input.touchBank = 0;
          input.touchPitch = 0;
          setKnobPos({ x: 0, y: 0 });
        }}
        style={{
          width: clampedStickPx,
          height: clampedStickPx,
          backgroundColor: 'rgba(8, 19, 31, 0.44)',
        }}
        className="relative rounded-full border border-[#42E8FF]/45 shadow-[0_0_24px_rgba(66,232,255,0.14)] backdrop-blur-sm touch-none"
      >
        {/* Crosshair + 8% dead zone ring */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-[#42E8FF]/18" />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#42E8FF]/30"
          style={{ width: Math.max(14, clampedStickPx * 0.16), height: Math.max(14, clampedStickPx * 0.16) }}
        />
        <div className="pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-[#42E8FF]/15" />
        <div className="pointer-events-none absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-[#42E8FF]/15" />

        {/* Thumb knob with smooth spring return */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 rounded-full border-2 border-[#42E8FF] bg-[#42E8FF]/28 shadow-[0_0_14px_rgba(66,232,255,0.45)]"
          style={{
            transform: `translate(calc(-50% + ${knobPos.x}px), calc(-50% + ${knobPos.y}px))`,
            transition: stickActive ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="absolute inset-2.5 rounded-full bg-[#F1F6FA]/75" />
        </div>
      </div>

      {/* Compact Yaw Controls (>= 48px touch target) */}
      <div className="flex gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchYaw = -1;
            input.rumble(14, 0.1, 0.05);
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
          className="flex min-h-[42px] sm:min-h-[48px] min-w-[48px] sm:min-w-[54px] items-center justify-center rounded-xl border border-[#42E8FF]/30 bg-[#08131F]/70 px-2.5 sm:px-3 font-hud text-[10px] sm:text-[11px] font-bold tracking-wider text-[#F1F6FA] active:border-[#42E8FF] active:bg-[#42E8FF]/20 touch-none"
        >
          ◀ YAW
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            input.touchYaw = 1;
            input.rumble(14, 0.1, 0.05);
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
          className="flex min-h-[42px] sm:min-h-[48px] min-w-[48px] sm:min-w-[54px] items-center justify-center rounded-xl border border-[#42E8FF]/30 bg-[#08131F]/70 px-2.5 sm:px-3 font-hud text-[10px] sm:text-[11px] font-bold tracking-wider text-[#F1F6FA] active:border-[#42E8FF] active:bg-[#42E8FF]/20 touch-none"
        >
          YAW ▶
        </button>
      </div>
    </div>
  );

  const flareDashOffset = 125.6 * (1 - Math.max(0, Math.min(1, flareCooldown)));

  const rightCluster = (
    <div
      className="pointer-events-auto flex items-end gap-2.5 select-none touch-none"
      style={customOffset('throttle')}
    >
      {/* Circular Action Buttons (>= 48px touch targets) */}
      <div className="relative flex flex-col items-end gap-2">
        {/* Collapsible Secondary Menu */}
        {secondaryOpen && (
          <div className="mb-1 flex items-center gap-1.5 rounded-2xl border border-[#42E8FF]/35 bg-[#08131F]/88 p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                setSecondaryOpen(false);
                onCycleCamera();
              }}
              aria-label="Switch Camera"
              className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#42E8FF]/40 bg-[#08131F]/80 font-hud text-[9px] font-bold text-[#42E8FF]"
            >
              <Camera className="h-4 w-4" />
              CAM
            </button>
            <button
              type="button"
              onClick={() => {
                setSecondaryOpen(false);
                onToggleAutopilot();
              }}
              aria-label="Toggle Autopilot"
              className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border font-hud text-[9px] font-bold ${
                autopilot
                  ? 'border-[#42F5A1] bg-[#42F5A1]/20 text-[#42F5A1]'
                  : 'border-white/25 bg-[#08131F]/80 text-[#F1F6FA]'
              }`}
            >
              <Compass className="h-4 w-4" />
              AUTO
            </button>
            {onOpenMap && (
              <button
                type="button"
                onClick={() => {
                  setSecondaryOpen(false);
                  onOpenMap();
                }}
                aria-label="Tactical Map"
                className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#42F5A1]/40 bg-[#08131F]/80 font-hud text-[9px] font-bold text-[#42F5A1]"
              >
                <MapIcon className="h-4 w-4" />
                MAP
              </button>
            )}
            {onPause && (
              <button
                type="button"
                onClick={() => {
                  setSecondaryOpen(false);
                  onPause();
                }}
                aria-label="Pause Game"
                className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#FFB83D]/45 bg-[#08131F]/80 font-hud text-[9px] font-bold text-[#FFB83D]"
              >
                <Pause className="h-4 w-4" />
                PAUSE
              </button>
            )}
          </div>
        )}

        {/* Row 1: Gear · Free Look · Secondary Menu Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              input.rumble(20, 0.15, 0.08);
              onToggleGear();
            }}
            aria-label="Toggle Landing Gear"
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border font-hud text-[9px] font-bold transition-transform active:scale-95 ${
              gearDeployed
                ? 'border-[#42F5A1] bg-[#42F5A1]/22 text-[#42F5A1]'
                : 'border-[#42E8FF]/35 bg-[#08131F]/78 text-[#F1F6FA]/85'
            }`}
          >
            <ArrowDownUp className="h-4 w-4" />
            GEAR
          </button>

          <button
            type="button"
            aria-label="Free Look (Hold & Drag)"
            onPointerDown={(e) => {
              e.preventDefault();
              lookPointerId.current = e.pointerId;
              lookLastRef.current = { x: e.clientX, y: e.clientY };
              setFreeLookActive(true);
              if (cameraRig) cameraRig.controller.freeLookActive = true;
              input.freeLookActive = true;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {}
            }}
            onPointerMove={(e) => {
              if (lookPointerId.current !== e.pointerId) return;
              const dx = e.clientX - lookLastRef.current.x;
              const dy = e.clientY - lookLastRef.current.y;
              lookLastRef.current = { x: e.clientX, y: e.clientY };
              cameraRig?.addOrbitDrag(dx, dy);
            }}
            onPointerUp={(e) => {
              if (lookPointerId.current !== e.pointerId) return;
              lookPointerId.current = null;
              setFreeLookActive(false);
              input.freeLookActive = false;
              if (cameraRig) cameraRig.controller.freeLookActive = false;
            }}
            onPointerCancel={() => {
              lookPointerId.current = null;
              setFreeLookActive(false);
              input.freeLookActive = false;
              if (cameraRig) cameraRig.controller.freeLookActive = false;
            }}
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border font-hud text-[9px] font-bold touch-none ${
              freeLookActive
                ? 'border-[#42E8FF] bg-[#42E8FF]/25 text-[#42E8FF]'
                : 'border-[#42E8FF]/35 bg-[#08131F]/78 text-[#F1F6FA]/85'
            }`}
          >
            <Eye className="h-4 w-4" />
            LOOK
          </button>

          <button
            type="button"
            onClick={() => setSecondaryOpen((v) => !v)}
            aria-label="More Flight Actions"
            className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[#42E8FF]/35 bg-[#08131F]/78 font-hud text-[9px] font-bold text-[#F1F6FA] active:scale-95"
          >
            {secondaryOpen ? <X className="h-4 w-4 text-[#FFB83D]" /> : <MoreHorizontal className="h-4 w-4 text-[#42E8FF]" />}
            MENU
          </button>
        </div>

        {/* Row 2: Fire · Flare (with cooldown ring) · Airbrake · Afterburner */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              input.touchFire = true;
              input.rumble(28, 0.25, 0.14);
            }}
            onPointerUp={() => {
              input.touchFire = false;
            }}
            onPointerLeave={() => {
              input.touchFire = false;
            }}
            onPointerCancel={() => {
              input.touchFire = false;
            }}
            aria-label="Fire Weapons"
            className="flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border-2 border-[#FF4141]/85 bg-[#FF4141]/25 font-hud text-[9px] font-black text-[#FFE4E6] shadow-[0_0_16px_rgba(255,65,65,0.35)] active:scale-95 active:bg-[#FF4141]/45 touch-none"
          >
            <Crosshair className="h-4 w-4 text-[#FF8533]" />
            FIRE
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDeployFlares?.();
              input.rumble(25, 0.2, 0.1);
            }}
            aria-label="Deploy Flare"
            className="relative flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border border-[#FFB83D]/60 bg-[#08131F]/80 font-hud text-[9px] font-bold text-[#FFB83D] active:scale-95 touch-none"
          >
            {flareCooldown > 0.01 && (
              <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r="20"
                  fill="none"
                  stroke="#FFB83D"
                  strokeWidth="2.5"
                  strokeDasharray="125.6"
                  strokeDashoffset={flareDashOffset}
                />
              </svg>
            )}
            <Sparkles className="h-4 w-4" />
            FLARE
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              input.touchAirbrake = true;
              input.rumble(20, 0.18, 0.08);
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
            aria-label="Airbrake"
            className="flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border border-[#FF4141]/70 bg-[#08131F]/80 font-hud text-[9px] font-bold text-[#FF4141] active:scale-95 active:bg-[#FF4141]/25 touch-none"
          >
            <OctagonAlert className="h-4 w-4" />
            BRAKE
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              input.touchBoost = true;
              input.rumble(35, 0.3, 0.18);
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
            aria-label="Afterburner Boost"
            className={`flex h-12 w-12 sm:h-14 sm:w-14 flex-col items-center justify-center rounded-full border-2 font-hud text-[9px] sm:text-[10px] font-extrabold transition-transform active:scale-95 touch-none ${
              afterburnerActive || abZoneActive
                ? 'border-[#FFB83D] bg-[#FFB83D]/30 text-[#FFB83D] shadow-[0_0_20px_rgba(255,184,61,0.5)]'
                : 'border-[#42E8FF]/70 bg-[#08131F]/85 text-[#42E8FF]'
            }`}
          >
            <Flame className="h-4 w-4" />
            BOOST
          </button>
        </div>
      </div>

      {/* Persistent Right-Edge Vertical Throttle Slider (0-100% + Afterburner Zone) */}
      <div
        ref={thrRef}
        onPointerDown={(e) => {
          e.preventDefault();
          thrPointerId.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          updateThrottleSlider(e.clientY);
        }}
        onPointerMove={(e) => {
          if (thrPointerId.current !== e.pointerId) return;
          updateThrottleSlider(e.clientY);
        }}
        onPointerUp={(e) => {
          if (thrPointerId.current !== e.pointerId) return;
          thrPointerId.current = null;
          // Maintain throttle position on release; disengage AB latch only if dragged out
          if (abZoneActive) {
            setAbZoneActive(false);
            input.touchBoost = false;
          }
        }}
        onPointerCancel={() => {
          thrPointerId.current = null;
          setAbZoneActive(false);
          input.touchBoost = false;
        }}
        aria-label="Throttle Slider"
        className="relative flex h-32 landscape:h-32 md:h-44 w-10 sm:w-12 flex-col items-center justify-between rounded-2xl border border-[#42E8FF]/40 bg-[#08131F]/75 py-1.5 backdrop-blur-sm touch-none"
      >
        {/* Afterburner Top Zone */}
        <div
          className={`w-9 rounded-md py-0.5 text-center font-hud text-[9px] font-extrabold tracking-wider ${
            abZoneActive || afterburnerActive
              ? 'bg-[#FF8533] text-[#08131F]'
              : 'bg-[#FFB83D]/15 text-[#FFB83D]'
          }`}
        >
          AB
        </div>

        {/* Track + Idle/Cruise/Max detents */}
        <div className="relative my-1 h-full w-2.5 rounded-full bg-slate-900/90 border border-white/10">
          {/* MAX 100% mark */}
          <div className="absolute -left-2.5 top-0 text-[7px] font-mono text-[#FFB83D]">MAX</div>
          {/* CRUISE 68% mark */}
          <div className="absolute -left-3.5 top-[32%] h-px w-4 bg-[#42F5A1]/60" />
          {/* IDLE 15% mark */}
          <div className="absolute -left-3 bottom-[15%] text-[7px] font-mono text-[#42E8FF]/70">IDL</div>

          {/* Active fill */}
          <div
            className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-75"
            style={{
              height: `${effectiveThrPct}%`,
              backgroundColor: afterburnerActive || abZoneActive ? '#FF8533' : '#42E8FF',
            }}
          />

          {/* Thumb handle */}
          <div
            className="absolute left-1/2 h-5 w-8 -translate-x-1/2 translate-y-1/2 rounded-md border border-[#F1F6FA] bg-[#08131F]/95 shadow"
            style={{
              bottom: `${abZoneActive ? 100 : effectiveThrPct}%`,
              borderColor: afterburnerActive || abZoneActive ? '#FFB83D' : '#42E8FF',
            }}
          />
        </div>

        <span className="font-hud text-[10px] font-bold tabular-nums text-[#F1F6FA]">
          {abZoneActive || afterburnerActive ? 'AB' : `${effectiveThrPct}%`}
        </span>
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
      {leftHanded ? rightCluster : stickBlock}
      {leftHanded ? stickBlock : rightCluster}
    </div>
  );
};
