import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Move,
  RotateCcw,
} from 'lucide-react';
import artFlight from '../../assets/art-flight-keyart.jpg';
import { DEFAULT_COLOR_CORRECTION } from '../../data/gameCatalog';
import {
  getBrowserPermissionSnapshot,
  requestAllFlightPermissions,
  type WebPermissionSnapshot,
} from '../../services/permissionsService';
import type {
  ColorCorrectionSettings,
  ControlCurveId,
  CustomHudLayout,
  FullSettings,
  GyroModeId,
  VisualFilterId,
} from '../../types/game';

export const VISUAL_FILTERS: { id: VisualFilterId; name: string; cssFilter: string; desc: string }[] = [
  { id: 'original', name: 'ORIGINAL', cssFilter: 'none', desc: 'Natural colors and balanced contrast.' },
  { id: 'cinematic', name: 'CINEMATIC', cssFilter: 'contrast(1.12) saturate(1.08) sepia(0.08)', desc: 'Warm highlights and deeper shadows.' },
  { id: 'realistic', name: 'REALISTIC', cssFilter: 'contrast(1.02) saturate(0.98)', desc: 'Physically neutral aviation tones.' },
  { id: 'vibrant', name: 'VIBRANT', cssFilter: 'contrast(1.08) saturate(1.34)', desc: 'Enhanced sky, ocean and foliage.' },
  { id: 'hdr-punch', name: 'HDR PUNCH', cssFilter: 'contrast(1.24) saturate(1.16) brightness(0.98)', desc: 'High-contrast tone mapping (SDR simulation).' },
  { id: 'golden-hour', name: 'GOLDEN HOUR', cssFilter: 'sepia(0.24) saturate(1.2) hue-rotate(-8deg)', desc: 'Warm golden sunlight atmosphere.' },
  { id: 'cool-blue', name: 'COOL BLUE', cssFilter: 'saturate(1.04) hue-rotate(12deg) brightness(1.02)', desc: 'Cool metallic aviation tone.' },
  { id: 'military', name: 'MILITARY', cssFilter: 'contrast(1.1) saturate(0.72)', desc: 'Desaturated tactical grading.' },
  { id: 'desert', name: 'DESERT', cssFilter: 'sepia(0.28) contrast(1.06)', desc: 'Warm amber arid atmosphere.' },
  { id: 'arctic', name: 'ARCTIC', cssFilter: 'saturate(0.88) brightness(1.06) hue-rotate(18deg)', desc: 'Cold blue snow-calibrated contrast.' },
  { id: 'night-vision', name: 'NIGHT VISION', cssFilter: 'grayscale(1) sepia(1) hue-rotate(72deg) saturate(2.8)', desc: 'Green phosphor tactical filter.' },
  { id: 'black-and-white', name: 'BLACK & WHITE', cssFilter: 'grayscale(1) contrast(1.25)', desc: 'High-contrast monochrome film.' },
  { id: 'retro', name: 'RETRO', cssFilter: 'sepia(0.32) contrast(0.94) saturate(0.85)', desc: 'Classic arcade aviation palette.' },
  { id: 'teal-and-orange', name: 'TEAL & ORANGE', cssFilter: 'contrast(1.14) saturate(1.15)', desc: 'Teal shadows with warm highlights.' },
  { id: 'custom', name: 'CUSTOM', cssFilter: 'none', desc: 'User-defined 15-parameter grading.' },
];

export const VisualFiltersPanel: React.FC<{
  filter: VisualFilterId;
  cc: ColorCorrectionSettings;
  customPresets: FullSettings['graphics']['customVisualPresets'];
  onChangeFilter: (id: VisualFilterId) => void;
  onChangeCC: (partial: Partial<ColorCorrectionSettings>) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (values: ColorCorrectionSettings) => void;
}> = ({ filter, cc, customPresets, onChangeFilter, onChangeCC, onSavePreset, onLoadPreset }) => {
  const [comparePct, setComparePct] = useState(55);
  const [presetName, setPresetName] = useState('');
  const activeDef = VISUAL_FILTERS.find((f) => f.id === filter) ?? VISUAL_FILTERS[0];

  const customCss = `brightness(${1 + cc.brightness}) contrast(${cc.contrast}) saturate(${cc.saturation})`;

  return (
    <div className="space-y-4">
      {/* Draggable Before/After Preview */}
      <div className="rounded-2xl border border-[#42E8FF]/30 bg-slate-950/75 p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-hud">
          <span className="font-bold text-[#42E8FF]">LIVE FILTER COMPARISON: {activeDef.name}</span>
          <span className="text-slate-400">Drag slider ({comparePct}%)</span>
        </div>
        <div className="relative h-40 w-full overflow-hidden rounded-xl border border-white/10">
          <img src={artFlight} alt="Original Preview" className="absolute inset-0 h-full w-full object-cover" />
          <div
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${comparePct}%` }}
          >
            <img
              src={artFlight}
              alt="Filtered Preview"
              className="h-full w-full max-w-none object-cover"
              style={{
                width: '100vw',
                filter: filter === 'custom' ? customCss : activeDef.cssFilter,
              }}
            />
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#42E8FF] shadow-[0_0_8px_#42E8FF]"
            style={{ left: `${comparePct}%` }}
          />
          <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-[#42E8FF]">
            {activeDef.name}
          </span>
          <span className="absolute right-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
            ORIGINAL
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={comparePct}
          onChange={(e) => setComparePct(Number(e.target.value))}
          className="w-full accent-[#42E8FF]"
        />
      </div>

      {/* 15 Filter Cards */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {VISUAL_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onChangeFilter(f.id)}
            className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
              filter === f.id ? 'border-[#FFB83D] ring-1 ring-[#FFB83D]' : 'border-white/10 bg-slate-950/60'
            }`}
          >
            <div className="h-11 w-full overflow-hidden">
              <img
                src={artFlight}
                alt={f.name}
                className="h-full w-full object-cover"
                style={{ filter: f.cssFilter }}
              />
            </div>
            <div className="px-2 py-1 text-[10px] font-bold text-white truncate">{f.name}</div>
          </button>
        ))}
      </div>

      {/* 15 Custom Color Correction Sliders */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-hud text-xs font-bold text-[#FFB83D]">COLOR CORRECTION (15 PARAMETERS)</span>
          <button
            type="button"
            onClick={() => onChangeCC({ ...DEFAULT_COLOR_CORRECTION })}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#42E8FF]"
          >
            <RotateCcw className="h-3 w-3" /> Reset Grading
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
          {(
            [
              ['brightness', 'Brightness', -0.4, 0.4, 0.02],
              ['contrast', 'Contrast', 0.6, 1.5, 0.02],
              ['saturation', 'Saturation', 0, 1.8, 0.05],
              ['exposure', 'Exposure', 0.6, 1.5, 0.05],
              ['gamma', 'Gamma', 0.7, 1.4, 0.02],
              ['sharpness', 'Sharpness', 0, 1, 0.05],
              ['temperature', 'Temperature', -1, 1, 0.05],
              ['tint', 'Tint', -1, 1, 0.05],
              ['highlights', 'Highlights', -0.5, 0.5, 0.05],
              ['shadows', 'Shadows', -0.5, 0.5, 0.05],
              ['bloomIntensity', 'Bloom Intensity', 0, 1, 0.05],
              ['vignette', 'Vignette', 0, 0.5, 0.02],
              ['filterIntensity', 'Filter Intensity', 0, 1, 0.05],
              ['ambientIntensity', 'Ambient Light', 0.5, 1.6, 0.05],
              ['sunlightIntensity', 'Sunlight Intensity', 0.5, 1.6, 0.05],
            ] as [keyof ColorCorrectionSettings, string, number, number, number][]
          ).map(([key, label, min, max, step]) => (
            <div key={key} className="rounded-lg border border-white/10 bg-[#08131F]/80 p-2">
              <div className="flex justify-between text-[11px]">
                <span>{label}</span>
                <span className="font-mono text-[#42E8FF]">{Number(cc[key]).toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={cc[key]}
                onChange={(e) => {
                  onChangeFilter('custom');
                  onChangeCC({ [key]: Number(e.target.value) });
                }}
                className="w-full accent-[#FFB83D]"
              />
            </div>
          ))}
        </div>

        {/* Save up to 5 Custom Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Custom preset name (max 5)"
            className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-slate-900 px-3 text-xs"
          />
          <button
            type="button"
            disabled={customPresets.length >= 5}
            onClick={() => {
              onSavePreset(presetName.trim() || `Preset ${customPresets.length + 1}`);
              setPresetName('');
            }}
            className="min-h-[38px] rounded-lg border border-[#42E8FF]/50 bg-[#42E8FF]/15 px-3 text-xs font-bold text-[#42E8FF] disabled:opacity-40"
          >
            Save Preset ({customPresets.length}/5)
          </button>
        </div>
        {customPresets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {customPresets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onChangeFilter('custom');
                  onLoadPreset(p.values);
                }}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold hover:border-[#FFB83D]"
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ControlCurveGraph: React.FC<{ curve: ControlCurveId; deadZone: number }> = ({
  curve,
  deadZone,
}) => {
  const pts: string[] = [];
  for (let i = 0; i <= 20; i += 1) {
    const x = i / 20;
    let y = 0;
    if (x > deadZone) {
      const n = (x - deadZone) / Math.max(0.01, 1 - deadZone);
      y =
        curve === 'linear'
          ? n
          : curve === 'progressive'
            ? Math.pow(n, 1.85)
            : curve === 'custom'
              ? n * 0.55 + n * n * 0.45
              : n * 0.65 + n * n * 0.35;
    }
    pts.push(`${(x * 180).toFixed(1)},${(90 - y * 82).toFixed(1)}`);
  }

  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/75 p-3 text-xs">
      <div className="mb-1 flex justify-between font-hud text-[11px] text-[#42E8FF]">
        <span>RESPONSE CURVE ({curve.toUpperCase()})</span>
        <span>DEAD ZONE {Math.round(deadZone * 100)}%</span>
      </div>
      <svg viewBox="0 0 180 96" className="h-24 w-full rounded bg-[#08131F] border border-white/5">
        <line x1="0" y1="90" x2="180" y2="8" stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
        <rect x="0" y="0" width={deadZone * 180} height="96" fill="rgba(255,184,61,0.12)" />
        <polyline points={pts.join(' ')} fill="none" stroke="#42E8FF" strokeWidth="2.5" />
      </svg>
    </div>
  );
};

export const SensorCalibrationPanel: React.FC<{
  controls: FullSettings['controls'];
  onPatchControls: (partial: Partial<FullSettings['controls']>) => void;
}> = ({ controls, onPatchControls }) => {
  const [rawPitch, setRawPitch] = useState(0);
  const [rawRoll, setRawRoll] = useState(0);
  const [rawYaw, setRawYaw] = useState(0);
  const [zeroPitch, setZeroPitch] = useState(0);
  const [zeroRoll, setZeroRoll] = useState(0);
  const [calibrating, setCalibrating] = useState(false);
  const [calStatus, setCalStatus] = useState<'IDLE' | 'CALIBRATING' | 'SUCCESS'>('IDLE');
  const [permStatus, setPermStatus] = useState<string>('AVAILABLE');
  const [webPerms, setWebPerms] = useState<WebPermissionSnapshot | null>(null);
  const samplesRef = useRef<{ p: number; r: number }[]>([]);

  useEffect(() => {
    void getBrowserPermissionSnapshot().then(setWebPerms);
  }, []);

  useEffect(() => {
    const supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    if (!supported) {
      setPermStatus('NOT SUPPORTED');
      return;
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      const p = e.gamma ?? 0;
      const r = e.beta ?? 0;
      const y = e.alpha ?? 0;
      setRawPitch(p);
      setRawRoll(r);
      setRawYaw(y);
      setPermStatus(controls.gyroscope ? 'ACTIVE' : 'AVAILABLE');
      if (calibrating) {
        samplesRef.current.push({ p, r });
      }
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [calibrating, controls.gyroscope]);

  const startCalibration = () => {
    samplesRef.current = [];
    setCalibrating(true);
    setCalStatus('CALIBRATING');
    window.setTimeout(() => {
      setCalibrating(false);
      const arr = samplesRef.current;
      if (arr.length > 0) {
        const avgP = arr.reduce((a, b) => a + b.p, 0) / arr.length;
        const avgR = arr.reduce((a, b) => a + b.r, 0) / arr.length;
        setZeroPitch(avgP);
        setZeroRoll(avgR);
      }
      setCalStatus('SUCCESS');
    }, 2000);
  };

  const requestMotionPerm = async () => {
    const res = await requestAllFlightPermissions();
    const snap = await getBrowserPermissionSnapshot();
    setWebPerms(snap);
    if (res.motion !== 'denied') {
      setPermStatus('ACTIVE');
      onPatchControls({ gyroscope: true, gyroMode: controls.gyroMode === 'off' ? 'flight' : controls.gyroMode });
    } else {
      setPermStatus('PERMISSION DENIED');
    }
  };

  const relPitch = Number((rawPitch - zeroPitch).toFixed(1));
  const relRoll = Number((rawRoll - zeroRoll).toFixed(1));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#42E8FF]/30 bg-slate-950/75 p-3.5 text-xs">
        <div>
          <div className="font-hud text-[11px] font-bold text-[#42E8FF]">GYROSCOPE SENSOR STATUS</div>
          <div className="mt-0.5 font-bold text-white">
            Status: <span className="text-[#FFB83D]">{permStatus}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void requestMotionPerm()}
          className="min-h-[42px] rounded-xl border border-[#42E8FF]/50 bg-[#42E8FF]/15 px-3.5 font-bold text-[#42E8FF]"
        >
          Enable Motion Controls
        </button>
      </div>

      {/* Live 3D Tilt Attitude Indicator & Telemetry */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#08131F]/85 p-4">
          <div className="mb-2 text-[11px] font-hud font-bold text-slate-300">LIVE AIRCRAFT ATTITUDE</div>
          <div
            className="flex h-28 w-44 items-center justify-center rounded-xl border border-[#42E8FF]/25 bg-slate-950/80 transition-transform duration-75"
            style={{ transform: `perspective(240px) rotateX(${-relPitch}deg) rotateZ(${relRoll}deg)` }}
          >
            <Compass className="h-12 w-12 text-[#FFB83D]" />
          </div>
          <div className="mt-2 flex gap-4 font-mono text-[11px] text-[#42E8FF]">
            <span>PITCH {relPitch}°</span>
            <span>ROLL {relRoll}°</span>
            <span>YAW {rawYaw.toFixed(0)}°</span>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
          <div className="font-semibold">Gyroscope Mode</div>
          <select
            value={controls.gyroMode}
            onChange={(e) => {
              const mode = e.target.value as GyroModeId;
              onPatchControls({ gyroMode: mode, gyroscope: mode !== 'off' });
            }}
            className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
          >
            <option value="off">OFF</option>
            <option value="always">Always On</option>
            <option value="flight">Flight Only</option>
            <option value="cockpit">Cockpit Only</option>
            <option value="hybrid">Hybrid Touch + Gyroscope</option>
            <option value="freelook">Free Look</option>
          </select>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={startCalibration}
              className="ny-btn-gold flex-1 min-h-[40px] rounded-lg px-3 text-xs font-black"
            >
              {calibrating ? 'Calibrating (2s)...' : 'CALIBRATE'}
            </button>
            <button
              type="button"
              onClick={() => {
                setZeroPitch(rawPitch);
                setZeroRoll(rawRoll);
                setCalStatus('SUCCESS');
              }}
              className="min-h-[40px] rounded-lg border border-white/20 px-3 text-xs font-bold"
            >
              RECENTER
            </button>
            <button
              type="button"
              onClick={() => {
                setZeroPitch(0);
                setZeroRoll(0);
                setCalStatus('IDLE');
              }}
              className="min-h-[40px] rounded-lg border border-white/20 px-3 text-xs font-bold"
            >
              RESET
            </button>
          </div>
          {calStatus === 'SUCCESS' && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#42F5A1]">
              <CheckCircle2 className="h-3.5 w-3.5" /> CALIBRATION SUCCESSFUL
            </div>
          )}
        </div>
      </div>

      {/* Browser & Device Permissions Status */}
      {webPerms && (
        <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-[11px]">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-hud font-bold text-[#42E8FF]">WEBSITE &amp; DEVICE PERMISSIONS</span>
            <button
              type="button"
              onClick={() => void requestMotionPerm()}
              className="rounded-lg border border-[#42F5A1]/40 bg-[#42F5A1]/15 px-2.5 py-1 text-[10px] font-bold text-[#42F5A1]"
            >
              Grant All Flight Permissions
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-300">
            <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
              Gyroscope: <strong className={webPerms.motionSupported ? 'text-[#42F5A1]' : 'text-slate-400'}>{webPerms.motionSupported ? 'Ready' : 'N/A'}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
              Wake Lock: <strong className={webPerms.wakeLockActive ? 'text-[#42F5A1]' : webPerms.wakeLockSupported ? 'text-[#FFB83D]' : 'text-slate-400'}>{webPerms.wakeLockActive ? 'Active' : webPerms.wakeLockSupported ? 'Supported' : 'N/A'}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
              Save Storage: <strong className={webPerms.persistentStorageGranted ? 'text-[#42F5A1]' : 'text-[#FFB83D]'}>{webPerms.persistentStorageGranted ? 'Persistent' : webPerms.persistentStorageSupported ? 'Available' : 'Standard'}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
              Haptics: <strong className={webPerms.vibrationSupported ? 'text-[#42F5A1]' : 'text-slate-400'}>{webPerms.vibrationSupported ? 'Enabled' : 'N/A'}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
              Horizontal Lock: <strong className={webPerms.orientationLocked ? 'text-[#42F5A1]' : 'text-[#FFB83D]'}>{webPerms.orientationLocked ? 'Locked' : 'Landscape'}</strong>
            </div>
            {webPerms.nativeAndroid && (
              <div className="rounded-lg border border-white/10 bg-[#08131F]/80 px-2.5 py-1.5">
                Alerts: <strong className={webPerms.notificationsGranted ? 'text-[#42F5A1]' : 'text-[#FFB83D]'}>{webPerms.notificationsGranted ? 'Granted' : 'Tap Grant'}</strong>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const HUDLayoutEditorPanel: React.FC<{
  controls: FullSettings['controls'];
  onPatchControls: (partial: Partial<FullSettings['controls']>) => void;
}> = ({ controls, onPatchControls }) => {
  const presets: { id: string; name: string; leftHanded: boolean; gyro: boolean; sizePx: number }[] = [
    { id: 'two-finger', name: 'Two Finger', leftHanded: false, gyro: false, sizePx: 124 },
    { id: 'three-finger', name: 'Three Finger', leftHanded: false, gyro: false, sizePx: 132 },
    { id: 'four-finger', name: 'Four Finger', leftHanded: false, gyro: false, sizePx: 140 },
    { id: 'gyroscope', name: 'Gyroscope', leftHanded: false, gyro: true, sizePx: 108 },
    { id: 'left-handed', name: 'Left Handed', leftHanded: true, gyro: false, sizePx: 124 },
    { id: 'tablet', name: 'Tablet', leftHanded: false, gyro: false, sizePx: 152 },
  ];

  const [selectedControl, setSelectedControl] = useState<'joystick' | 'throttle'>('joystick');
  const curPos = controls.hudPositions[selectedControl] ?? { xPct: 0, yPct: 0, scale: 1 };

  const saveLayout = () => {
    const next: CustomHudLayout = {
      id: `layout-${Date.now()}`,
      name: `Custom ${controls.customHudLayouts.length + 1}`,
      positions: { ...controls.hudPositions },
    };
    onPatchControls({
      customHudLayouts: [...controls.customHudLayouts.slice(0, 4), next],
      activeHudLayoutId: next.id,
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#42E8FF]/25 bg-slate-950/65 p-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-hud font-bold text-[#42E8FF]">HUD & CONTROL LAYOUT PRESETS</span>
        <button
          type="button"
          onClick={() => onPatchControls({ hudPositions: {}, activeHudLayoutId: 'two-finger', leftHanded: false })}
          className="text-[11px] text-slate-400 hover:text-[#FFB83D]"
        >
          Reset Layout
        </button>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() =>
              onPatchControls({
                activeHudLayoutId: p.id,
                leftHanded: p.leftHanded,
                gyroscope: p.gyro,
                joystickSizePx: p.sizePx,
              })
            }
            className={`min-h-[40px] rounded-xl border px-2 font-bold ${
              controls.activeHudLayoutId === p.id
                ? 'border-[#FFB83D] bg-[#FFB83D]/20 text-[#FFE49A]'
                : 'border-white/10 bg-[#08131F]/80 text-slate-300'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* Interactive Control Repositioner */}
      <div className="rounded-xl border border-white/10 bg-[#08131F]/85 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-bold text-white">
            <Move className="h-3.5 w-3.5 text-[#42E8FF]" /> Reposition Control Element
          </span>
          <div className="flex gap-1.5">
            {(['joystick', 'throttle'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSelectedControl(k)}
                className={`rounded-lg px-2.5 py-1 font-bold capitalize ${
                  selectedControl === k ? 'bg-[#42E8FF] text-[#08131F]' : 'bg-white/10 text-slate-300'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Offset X ({curPos.xPct}px)</span>
            <input
              type="range"
              min={-60}
              max={60}
              value={curPos.xPct}
              onChange={(e) =>
                onPatchControls({
                  hudPositions: {
                    ...controls.hudPositions,
                    [selectedControl]: { ...curPos, xPct: Number(e.target.value) },
                  },
                })
              }
              className="w-full accent-[#42E8FF]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Offset Y ({curPos.yPct}px)</span>
            <input
              type="range"
              min={-60}
              max={60}
              value={curPos.yPct}
              onChange={(e) =>
                onPatchControls({
                  hudPositions: {
                    ...controls.hudPositions,
                    [selectedControl]: { ...curPos, yPct: Number(e.target.value) },
                  },
                })
              }
              className="w-full accent-[#42E8FF]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Scale ({(curPos.scale ?? 1).toFixed(2)}x)</span>
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.05}
              value={curPos.scale ?? 1}
              onChange={(e) =>
                onPatchControls({
                  hudPositions: {
                    ...controls.hudPositions,
                    [selectedControl]: { ...curPos, scale: Number(e.target.value) },
                  },
                })
              }
              className="w-full accent-[#FFB83D]"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={saveLayout}
          className="rounded-lg border border-[#42E8FF]/40 bg-[#42E8FF]/15 px-3 py-1.5 font-bold text-[#42E8FF]"
        >
          Save Custom Layout ({controls.customHudLayouts.length}/5)
        </button>
      </div>
    </div>
  );
};
