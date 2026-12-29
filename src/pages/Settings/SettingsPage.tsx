import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  Camera,
  CloudSun,
  Download,
  Eye,
  Gamepad2,
  Globe,
  Monitor,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Trash2,
  Volume2,
} from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  TIME_OF_DAY_OPTIONS,
  WEATHER_OPTIONS,
  type CameraModeId,
  type QualityPresetId,
  type TimeOfDayId,
  type WeatherId,
} from '../../data/worldData';
import type { MotionBlurQuality } from '../../game/graphics/MotionBlurPass';
import { changeUserPassword, mapAuthError } from '../../services/authService';
import { useGameStore } from '../../store/useGameStore';
import type { FullSettings, KeyBindings } from '../../types/game';

type CategoryId = keyof FullSettings;

const CATEGORIES: { id: CategoryId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'general', label: 'General', icon: Globe },
  { id: 'graphics', label: 'Graphics', icon: Monitor },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'gameplay', label: 'Gameplay', icon: Sliders },
  { id: 'controls', label: 'Controls', icon: Gamepad2 },
  { id: 'camera', label: 'Camera', icon: Camera },
  { id: 'hud', label: 'HUD', icon: Eye },
  { id: 'weather', label: 'Weather & Sky', icon: CloudSun },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'privacy', label: 'Account & Privacy', icon: Shield },
];

export const SettingsPage: React.FC = () => {
  const {
    settings,
    profile,
    authMode,
    cloudSync,
    updateSettings,
    restoreSettingsCategory,
    restoreAllSettings,
    resetAllProgress,
    exportAllDataJson,
    signOutSession,
    pushNotification,
  } = useGameStore();

  const [activeCat, setActiveCat] = useState<CategoryId>('general');
  const [draft, setDraft] = useState<FullSettings>(settings);
  const [dirty, setDirty] = useState(false);
  const [listeningKey, setListeningKey] = useState<keyof KeyBindings | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) setDraft(settings);
  }, [settings, dirty]);

  useEffect(() => {
    if (!listeningKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      const entries = Object.entries(draft.controls.bindings) as [keyof KeyBindings, string][];
      const conflict = entries.find(([k, code]) => k !== listeningKey && code === e.code);
      if (conflict) {
        pushNotification({
          title: 'Key Conflict',
          message: `${e.code} is already assigned to ${conflict[0]}.`,
          type: 'warning',
        });
        setListeningKey(null);
        return;
      }
      setDraft((d) => ({
        ...d,
        controls: {
          ...d.controls,
          bindings: { ...d.controls.bindings, [listeningKey]: e.code },
        },
      }));
      setDirty(true);
      setListeningKey(null);
    };
    window.addEventListener('keydown', onKey, { once: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [draft.controls.bindings, listeningKey, pushNotification]);

  const patch = <K extends CategoryId>(cat: K, partial: Partial<FullSettings[K]>) => {
    setDraft((d) => ({ ...d, [cat]: { ...d[cat], ...partial } }));
    setDirty(true);
  };

  const handleSave = () => {
    updateSettings(draft);
    setDirty(false);
    pushNotification({ title: 'Settings Saved', message: 'Preferences applied and persisted.', type: 'success' });
  };

  const handleCancel = () => {
    setDraft(settings);
    setDirty(false);
  };

  const playAudioTest = () => {
    if (draft.audio.muted) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 587.33;
      g.gain.value = 0.12 * draft.audio.master * draft.audio.ui;
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {
      // ignore
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportAllDataJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabhoyoddha-${profile.callsign.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearCache = () => {
    if ('caches' in window) {
      void caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
    }
    pushNotification({ title: 'Cache Cleared', message: 'Offline asset cache cleared safely.', type: 'info' });
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      setPassMsg('Password must be at least 8 characters.');
      return;
    }
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setPassMsg('Password updated successfully.');
    } catch (err) {
      setPassMsg(mapAuthError(err));
    }
  };

  const Toggle: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }> = ({
    label,
    checked,
    onChange,
    hint,
  }) => (
    <label className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 cursor-pointer">
      <div>
        <div className="text-xs font-semibold text-white">{label}</div>
        {hint && <div className="text-[10px] text-slate-400">{hint}</div>}
      </div>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-amber-400" />
    </label>
  );

  const Slider: React.FC<{ label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }> = ({
    label,
    value,
    min,
    max,
    step,
    unit = '',
    onChange,
  }) => (
    <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
      <div className="flex justify-between">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="font-mono text-amber-300">{Number(value.toFixed(2))}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-amber-400"
      />
    </div>
  );

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">System Configuration</div>
            <h1 className="font-heading text-2xl font-black text-white">Settings</h1>
          </div>
          {dirty && (
            <div className="rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200">
              Unsaved Changes — Click Save or Apply
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Category Sidebar / Mobile Tabs */}
          <aside className="flex gap-1.5 overflow-x-auto pb-2 lg:col-span-3 lg:flex-col lg:overflow-visible">
            {CATEGORIES.map((c) => {
              const Icon = c.icon;
              const active = activeCat === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCat(c.id)}
                  className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                      : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Main Settings Panel */}
          <section className="ny-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-9">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="font-heading text-lg font-bold text-cyan-300 uppercase">
                  {CATEGORIES.find((c) => c.id === activeCat)?.label} Settings
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    restoreSettingsCategory(activeCat);
                    setDirty(false);
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-amber-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Category
                </button>
              </div>

              {activeCat === 'general' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Language</div>
                    <select
                      value={draft.general.language}
                      onChange={(e) => patch('general', { language: e.target.value as 'en' | 'hi' })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिंदी (Hindi)</option>
                    </select>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Measurement Units</div>
                    <select
                      value={draft.general.units}
                      onChange={(e) => patch('general', { units: e.target.value as 'metric' | 'imperial' })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="metric">Metric (km/h, m MSL)</option>
                      <option value="imperial">Imperial (kts, ft MSL)</option>
                    </select>
                  </div>
                  <Toggle label="Automatic Login Preference" checked={draft.general.autoLogin} onChange={(v) => patch('general', { autoLogin: v })} />
                  <Toggle label="Startup Splash Animation" checked={draft.general.startupAnimation} onChange={(v) => patch('general', { startupAnimation: v })} />
                  <Toggle label="Tutorial Hints Visibility" checked={draft.general.tutorialVisibility} onChange={(v) => patch('general', { tutorialVisibility: v })} />
                  <Toggle label="Achievement & Flight Notifications" checked={draft.general.notifications} onChange={(v) => patch('general', { notifications: v })} />
                  <Toggle label="Cloud Synchronization" checked={draft.general.cloudSync} onChange={(v) => patch('general', { cloudSync: v })} />
                  <Toggle label="Automatic Save" checked={draft.general.autoSave} onChange={(v) => patch('general', { autoSave: v })} />
                </div>
              )}

              {activeCat === 'graphics' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {(['automatic', 'low', 'medium', 'high', 'ultra', 'cinematic'] as QualityPresetId[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => patch('graphics', { preset: p })}
                        className={`min-h-[42px] rounded-xl border text-xs font-bold capitalize ${
                          draft.graphics.preset === p ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/10 bg-slate-900/60 text-slate-300'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Render Resolution Scale" value={draft.graphics.resolutionScale} min={0.6} max={1.5} step={0.1} unit="x" onChange={(v) => patch('graphics', { resolutionScale: v })} />
                    <Slider label="Draw Distance" value={draft.graphics.drawDistance} min={20000} max={55000} step={2500} unit=" m" onChange={(v) => patch('graphics', { drawDistance: v })} />
                    <Slider label="Vegetation Density" value={draft.graphics.vegetationDensity} min={0} max={1} step={0.1} onChange={(v) => patch('graphics', { vegetationDensity: v })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">FPS Limit</div>
                      <select
                        value={draft.graphics.fpsLimit}
                        onChange={(e) => patch('graphics', { fpsLimit: Number(e.target.value) as 30 | 60 | 90 | 120 })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value={30}>30 FPS (Battery Saver)</option>
                        <option value={60}>60 FPS (Standard)</option>
                        <option value={90}>90 FPS (High Refresh)</option>
                        <option value={120}>120 FPS (Unlocked)</option>
                      </select>
                    </div>
                    <Toggle label="Dynamic Resolution Scaling" checked={draft.graphics.dynamicResolution} onChange={(v) => patch('graphics', { dynamicResolution: v })} />
                    <Toggle label="Anti-Aliasing" checked={draft.graphics.antiAliasing} onChange={(v) => patch('graphics', { antiAliasing: v })} />
                    <Toggle label="Ocean Wave Spectrum" checked={draft.graphics.waterQuality === 'spectrum'} onChange={(v) => patch('graphics', { waterQuality: v ? 'spectrum' : 'basic' })} />
                    <Toggle label="Volumetric Clouds" checked={draft.graphics.cloudQuality === 'volumetric'} onChange={(v) => patch('graphics', { cloudQuality: v ? 'volumetric' : 'flat' })} />
                    <Toggle label="Ridged Fractal Terrain" checked={draft.graphics.terrainDetail === 'ridged'} onChange={(v) => patch('graphics', { terrainDetail: v ? 'ridged' : 'basic' })} />
                    <Toggle label="Particle Effects" checked={draft.graphics.particleEffects} onChange={(v) => patch('graphics', { particleEffects: v })} />
                    <Toggle label="HDR Selective Bloom" checked={draft.graphics.bloom} onChange={(v) => patch('graphics', { bloom: v })} />
                    <Toggle label="Sun Shafts (God Rays)" checked={draft.graphics.sunShafts} onChange={(v) => patch('graphics', { sunShafts: v })} />
                    <Toggle label="Anamorphic Lens Flare" checked={draft.graphics.lensFlare} onChange={(v) => patch('graphics', { lensFlare: v })} />
                    <Toggle label="Atmospheric Scattering" checked={draft.graphics.atmosphericScattering} onChange={(v) => patch('graphics', { atmosphericScattering: v })} />
                    <Toggle label="Chromatic Aberration" checked={draft.graphics.chromaticAberration} onChange={(v) => patch('graphics', { chromaticAberration: v })} />
                    <Toggle label="Cinematic Color Grading" checked={draft.graphics.colorGrading} onChange={(v) => patch('graphics', { colorGrading: v })} />
                    <Toggle label="Heat Distortion" checked={draft.graphics.heatDistortion} onChange={(v) => patch('graphics', { heatDistortion: v })} />
                    <Toggle label="Wing Vapor & Shock Cone" checked={draft.graphics.vaporEffects} onChange={(v) => patch('graphics', { vaporEffects: v })} />
                    <Toggle label="Velocity Motion Blur" checked={draft.graphics.motionBlur} onChange={(v) => patch('graphics', { motionBlur: v })} />
                    <Slider label="Motion Blur Intensity" value={Math.round(draft.graphics.motionBlurIntensity * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => patch('graphics', { motionBlurIntensity: v / 100 })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Motion Blur Quality</div>
                      <select
                        value={draft.graphics.motionBlurQuality}
                        onChange={(e) => patch('graphics', { motionBlurQuality: e.target.value as MotionBlurQuality })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 capitalize"
                      >
                        <option value="low">Low (Fast Peripheral)</option>
                        <option value="medium">Medium (6 samples)</option>
                        <option value="high">High (10 samples)</option>
                        <option value="ultra">Ultra (16 samples)</option>
                        <option value="cinematic">Cinematic (24 samples)</option>
                      </select>
                    </div>
                    <Toggle label="Peripheral Speed Blur" checked={draft.graphics.peripheralBlur} onChange={(v) => patch('graphics', { peripheralBlur: v })} />
                    <Toggle label="Camera Motion Blur" checked={draft.graphics.cameraMotionBlur} onChange={(v) => patch('graphics', { cameraMotionBlur: v })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Shadow Quality</div>
                      <select
                        value={draft.graphics.shadowQuality}
                        onChange={(e) => patch('graphics', { shadowQuality: e.target.value as FullSettings['graphics']['shadowQuality'] })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 capitalize"
                      >
                        <option value="off">Off</option>
                        <option value="low">Low (512)</option>
                        <option value="medium">Medium (1024)</option>
                        <option value="high">High (2048)</option>
                      </select>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Reflection Quality</div>
                      <select
                        value={draft.graphics.reflectionQuality}
                        onChange={(e) => patch('graphics', { reflectionQuality: e.target.value as FullSettings['graphics']['reflectionQuality'] })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 capitalize"
                      >
                        <option value="off">Off</option>
                        <option value="low">Environment Only</option>
                        <option value="high">High (SSR + Env)</option>
                      </select>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Afterburner Exhaust Quality</div>
                      <select
                        value={draft.graphics.exhaustQuality}
                        onChange={(e) => patch('graphics', { exhaustQuality: e.target.value as FullSettings['graphics']['exhaustQuality'] })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 capitalize"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="ultra">Ultra</option>
                      </select>
                    </div>
                    <Toggle label="Show FPS Counter" checked={draft.graphics.fpsCounter} onChange={(v) => patch('graphics', { fpsCounter: v })} />
                  </div>
                </div>
              )}

              {activeCat === 'audio' && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Master Volume" value={draft.audio.master} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { master: v })} />
                    <Slider label="Engine Volume" value={draft.audio.engine} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { engine: v })} />
                    <Slider label="Wind Volume" value={draft.audio.wind} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { wind: v })} />
                    <Slider label="Environment Volume" value={draft.audio.environment} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { environment: v })} />
                    <Slider label="Interface Sounds" value={draft.audio.ui} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { ui: v })} />
                    <Slider label="Warning Alerts" value={draft.audio.warnings} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { warnings: v })} />
                    <Slider label="Checkpoint Chimes" value={draft.audio.checkpoints} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { checkpoints: v })} />
                    <Slider label="Soundtrack Level" value={draft.audio.music} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { music: v })} />
                    <Toggle label="Mute All Audio" checked={draft.audio.muted} onChange={(v) => patch('audio', { muted: v })} />
                    <Toggle label="Mute When Tab Hidden" checked={draft.audio.muteOnBackground} onChange={(v) => patch('audio', { muteOnBackground: v })} />
                  </div>
                  <button
                    type="button"
                    onClick={playAudioTest}
                    className="min-h-[44px] rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 text-xs font-bold text-cyan-200"
                  >
                    Play Audio Test Tone
                  </button>
                </div>
              )}

              {activeCat === 'gameplay' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Flight Handling</div>
                    <select
                      value={draft.gameplay.handling}
                      onChange={(e) => patch('gameplay', { handling: e.target.value as 'arcade' | 'advanced' })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="arcade">Arcade Handling (Auto-level assist)</option>
                      <option value="advanced">Advanced Handling (Manual roll hold)</option>
                    </select>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Difficulty</div>
                    <select
                      value={draft.gameplay.difficulty}
                      onChange={(e) => patch('gameplay', { difficulty: e.target.value as 'rookie' | 'pilot' | 'ace' })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="rookie">Rookie (Wide gate radius)</option>
                      <option value="pilot">Pilot (Standard Handbook rules)</option>
                      <option value="ace">Ace (Strict gates & competitive records)</option>
                    </select>
                  </div>
                  <Toggle label="Flight Assistance" checked={draft.gameplay.flightAssist} onChange={(v) => patch('gameplay', { flightAssist: v })} />
                  <Toggle label="Auto-Leveling" checked={draft.gameplay.autoLeveling} onChange={(v) => patch('gameplay', { autoLeveling: v })} />
                  <Toggle label="Stall Assistance" checked={draft.gameplay.stallAssist} onChange={(v) => patch('gameplay', { stallAssist: v })} />
                  <Toggle label="Collision Detection" checked={draft.gameplay.collisionDetection} onChange={(v) => patch('gameplay', { collisionDetection: v })} />
                  <Toggle label="Checkpoint Guidance Rings" checked={draft.gameplay.checkpointGuidance} onChange={(v) => patch('gameplay', { checkpointGuidance: v })} />
                  <Toggle label="Tutorial Hints" checked={draft.gameplay.tutorialHints} onChange={(v) => patch('gameplay', { tutorialHints: v })} />
                  <Toggle label="Auto-Restart on Crash" checked={draft.gameplay.autoRestart} onChange={(v) => patch('gameplay', { autoRestart: v })} />
                  <Toggle label="Unlimited Boost in Free Flight" checked={draft.gameplay.unlimitedBoostFreeFlight} onChange={(v) => patch('gameplay', { unlimitedBoostFreeFlight: v })} />
                </div>
              )}

              {activeCat === 'controls' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Mouse / Keyboard Sensitivity" value={draft.controls.mouseSensitivity} min={0.5} max={1.8} step={0.05} unit="x" onChange={(v) => patch('controls', { mouseSensitivity: v })} />
                    <Slider label="Touch Sensitivity" value={draft.controls.touchSensitivity} min={0.5} max={1.8} step={0.05} unit="x" onChange={(v) => patch('controls', { touchSensitivity: v })} />
                    <Slider label="Gamepad Sensitivity" value={draft.controls.gamepadSensitivity} min={0.5} max={1.8} step={0.05} unit="x" onChange={(v) => patch('controls', { gamepadSensitivity: v })} />
                    <Slider label="Gamepad Dead Zone" value={draft.controls.gamepadDeadZone} min={0.02} max={0.3} step={0.02} onChange={(v) => patch('controls', { gamepadDeadZone: v })} />
                    <Slider label="Touch Joystick Size" value={draft.controls.joystickSize} min={0.75} max={1.35} step={0.05} unit="x" onChange={(v) => patch('controls', { joystickSize: v })} />
                    <Slider label="Touch Controls Opacity" value={draft.controls.touchOpacity} min={0.35} max={1.0} step={0.05} onChange={(v) => patch('controls', { touchOpacity: v })} />
                    <Toggle label="Invert Pitch" checked={draft.controls.invertPitch} onChange={(v) => patch('controls', { invertPitch: v })} />
                    <Toggle label="Left-Handed Touch Layout" checked={draft.controls.leftHanded} onChange={(v) => patch('controls', { leftHanded: v })} />
                    <Toggle
                      label="Mobile Gyroscope Tilt"
                      checked={draft.controls.gyroscope}
                      onChange={(v) => {
                        if (v) {
                          const reqPerm = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })?.requestPermission;
                          if (typeof reqPerm === 'function') {
                            void reqPerm().then((res) => {
                              patch('controls', { gyroscope: res === 'granted' });
                            }).catch(() => patch('controls', { gyroscope: false }));
                            return;
                          }
                        }
                        patch('controls', { gyroscope: v });
                      }}
                    />
                    <Toggle label="Haptic / Rumble Feedback" checked={draft.controls.hapticFeedback} onChange={(v) => patch('controls', { hapticFeedback: v })} />
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold tracking-wider text-amber-300 uppercase">
                      Custom Keyboard Remapping (Click a key to rebind)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(Object.entries(draft.controls.bindings) as [keyof KeyBindings, string][]).map(([action, code]) => (
                        <button
                          key={action}
                          type="button"
                          onClick={() => setListeningKey(action)}
                          className={`flex min-h-[42px] items-center justify-between rounded-xl border px-3 text-xs ${
                            listeningKey === action ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/10 bg-slate-950/60'
                          }`}
                        >
                          <span className="capitalize text-slate-300">{action.replace(/([A-Z])/g, ' $1')}</span>
                          <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                            {listeningKey === action ? 'Press Key...' : code}
                          </kbd>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeCat === 'camera' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Default Camera</div>
                    <select
                      value={draft.camera.defaultCamera}
                      onChange={(e) => patch('camera', { defaultCamera: e.target.value as CameraModeId })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="chase">01 Dynamic Chase</option>
                      <option value="close-chase">02 Close Chase</option>
                      <option value="cockpit">03 First-Person Cockpit</option>
                      <option value="wing-mount">04 Wing Camera</option>
                      <option value="front-view">05 Front Tracking</option>
                      <option value="fly-by">06 Cinematic Fly-by</option>
                      <option value="free-orbit">07 Free Orbit</option>
                      <option value="cinematic-auto">08 Auto Director</option>
                    </select>
                  </div>
                  <Slider label="Base Field of View (FOV)" value={draft.camera.fov} min={45} max={82} step={1} unit="°" onChange={(v) => patch('camera', { fov: v })} />
                  <Slider label="Chase Distance" value={draft.camera.distance} min={18} max={42} step={1} unit=" m" onChange={(v) => patch('camera', { distance: v })} />
                  <Slider label="Chase Height" value={draft.camera.height} min={3} max={12} step={0.5} unit=" m" onChange={(v) => patch('camera', { height: v })} />
                  <Slider label="Camera Shake Intensity" value={Math.round(draft.camera.shakeIntensity * 100)} min={0} max={150} step={10} unit="%" onChange={(v) => patch('camera', { shakeIntensity: v / 100 })} />
                  <Slider label="Dynamic FOV Damping" value={draft.camera.fovDamping} min={3} max={14} step={0.5} onChange={(v) => patch('camera', { fovDamping: v })} />
                  <Toggle label="Camera Shake" checked={draft.camera.shake} onChange={(v) => patch('camera', { shake: v })} />
                  <Toggle label="Dynamic Afterburner FOV Zoom" checked={draft.camera.dynamicZoom} onChange={(v) => patch('camera', { dynamicZoom: v })} />
                  <Toggle label="Horizon Stabilization" checked={draft.camera.horizonStabilization} onChange={(v) => patch('camera', { horizonStabilization: v })} />
                  <Toggle label="9:16 Portrait Framing" checked={draft.camera.portraitFraming} onChange={(v) => patch('camera', { portraitFraming: v })} />
                </div>
              )}

              {activeCat === 'hud' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Slider label="HUD Opacity" value={draft.hud.opacity} min={0.4} max={1} step={0.05} onChange={(v) => patch('hud', { opacity: v })} />
                  <Slider label="HUD Scale" value={draft.hud.scale} min={0.85} max={1.25} step={0.05} unit="x" onChange={(v) => patch('hud', { scale: v })} />
                  <Toggle label="HUD Visible by Default" checked={draft.hud.visible} onChange={(v) => patch('hud', { visible: v })} />
                  <Toggle label="Mini-map Radar" checked={draft.hud.miniMap} onChange={(v) => patch('hud', { miniMap: v })} />
                  <Toggle label="Heading Compass Tape" checked={draft.hud.compass} onChange={(v) => patch('hud', { compass: v })} />
                  <Toggle label="Artificial Horizon Reticle" checked={draft.hud.artificialHorizon} onChange={(v) => patch('hud', { artificialHorizon: v })} />
                  <Toggle label="Speed & Altitude Tapes" checked={draft.hud.speedIndicator} onChange={(v) => patch('hud', { speedIndicator: v, altitudeIndicator: v })} />
                  <Toggle label="Checkpoint Target Diamond" checked={draft.hud.checkpointIndicator} onChange={(v) => patch('hud', { checkpointIndicator: v })} />
                  <Toggle label="Flight Warnings (TERRAIN / STALL)" checked={draft.hud.warnings} onChange={(v) => patch('hud', { warnings: v })} />
                  <Toggle label="High Contrast Instruments" checked={draft.hud.highContrast} onChange={(v) => patch('hud', { highContrast: v })} />
                </div>
              )}

              {activeCat === 'weather' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Weather Condition</div>
                    <select
                      value={draft.weather.condition}
                      onChange={(e) => patch('weather', { condition: e.target.value as WeatherId })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      {WEATHER_OPTIONS.map((w) => (
                        <option key={w.id} value={w.id}>{w.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Time of Day</div>
                    <select
                      value={draft.weather.timeOfDay}
                      onChange={(e) => patch('weather', { timeOfDay: e.target.value as TimeOfDayId })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      {TIME_OF_DAY_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <Slider label="Cloud Density" value={draft.weather.cloudDensity} min={0.3} max={1.5} step={0.1} onChange={(v) => patch('weather', { cloudDensity: v })} />
                  <Slider label="Atmospheric Visibility" value={draft.weather.visibilityKm} min={12} max={48} step={2} unit=" km" onChange={(v) => patch('weather', { visibilityKm: v })} />
                  <Slider label="Wind Intensity" value={draft.weather.windIntensity} min={0} max={1} step={0.05} onChange={(v) => patch('weather', { windIntensity: v })} />
                </div>
              )}

              {activeCat === 'accessibility' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Toggle label="Reduced Motion" checked={draft.accessibility.reducedMotion} onChange={(v) => patch('accessibility', { reducedMotion: v })} />
                  <Toggle label="High Contrast UI" checked={draft.accessibility.highContrast} onChange={(v) => patch('accessibility', { highContrast: v })} />
                  <Toggle label="Color-Blind Friendly Indicators" checked={draft.accessibility.colorBlindIndicators} onChange={(v) => patch('accessibility', { colorBlindIndicators: v })} />
                  <Toggle label="Larger Interface Text" checked={draft.accessibility.largerText} onChange={(v) => patch('accessibility', { largerText: v })} />
                  <Toggle label="Larger Touch Targets" checked={draft.accessibility.largerTouchTargets} onChange={(v) => patch('accessibility', { largerTouchTargets: v })} />
                  <Toggle label="Disable Camera Shake" checked={draft.accessibility.disableShake} onChange={(v) => patch('accessibility', { disableShake: v })} />
                  <Toggle label="Visual Warning Indicators" checked={draft.accessibility.visualWarnings} onChange={(v) => patch('accessibility', { visualWarnings: v })} />
                  <Toggle label="Screen Reader ARIA Labels" checked={draft.accessibility.screenReaderLabels} onChange={(v) => patch('accessibility', { screenReaderLabels: v })} />
                </div>
              )}

              {activeCat === 'privacy' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 text-xs space-y-1.5">
                    <div><span className="text-slate-400">Account Mode:</span> <strong className="text-amber-300 uppercase">{authMode}</strong></div>
                    <div><span className="text-slate-400">Provider:</span> <strong className="text-white">{profile.providerId}</strong></div>
                    <div><span className="text-slate-400">Email Verified:</span> <strong className="text-cyan-300">{profile.emailVerified ? 'Verified' : 'Guest / Unverified'}</strong></div>
                    <div><span className="text-slate-400">Cloud Sync Status:</span> <strong className="text-emerald-300 uppercase">{cloudSync}</strong></div>
                  </div>

                  <Toggle
                    label="Firebase Analytics Consent"
                    hint="Allows anonymized telemetry in production browsers only (always disabled in local tests)."
                    checked={draft.privacy.analyticsConsent}
                    onChange={(v) => patch('privacy', { analyticsConsent: v })}
                  />

                  {authMode === 'firebase' && profile.providerId === 'password' && (
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-2.5 text-xs">
                      <div className="font-bold text-white">Change Account Password</div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password (8+ chars)"
                          className="min-h-[42px] flex-1 rounded-lg border border-white/15 bg-slate-900 px-3"
                        />
                        <button type="button" onClick={handleChangePassword} className="min-h-[42px] rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-4 font-bold text-cyan-200">
                          Update Password
                        </button>
                      </div>
                      {passMsg && <div className="text-amber-300">{passMsg}</div>}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" onClick={handleExport} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200">
                      <Download className="h-4 w-4" /> Export Nabhoyoddha JSON
                    </button>
                    <button type="button" onClick={handleClearCache} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-bold text-slate-200">
                      Clear Offline Cache
                    </button>
                    <button type="button" onClick={() => setConfirmReset(true)} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 text-xs font-bold text-rose-200">
                      <Trash2 className="h-4 w-4" /> Reset Nabhoyoddha Progress
                    </button>
                    {authMode === 'firebase' && (
                      <button type="button" onClick={() => void signOutSession()} className="min-h-[44px] rounded-xl border border-white/20 px-4 text-xs font-bold text-slate-300">
                        Sign Out
                      </button>
                    )}
                  </div>

                  {confirmReset && (
                    <div className="rounded-xl border border-rose-500 bg-rose-950/80 p-4 text-xs space-y-2.5">
                      <div className="font-bold text-rose-200">
                        Confirm Progress Reset? This deletes ONLY Nabhoyoddha flight logs, XP, and achievements. Your Firebase account itself is preserved.
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setConfirmReset(false)} className="rounded-lg border border-white/20 px-3 py-1.5 font-bold">Cancel</button>
                        <button
                          type="button"
                          onClick={() => {
                            void resetAllProgress();
                            setConfirmReset(false);
                            pushNotification({ title: 'Progress Reset', message: 'Nabhoyoddha progress reset.', type: 'info' });
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
                        >
                          Confirm Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Bottom Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  restoreAllSettings();
                  setDirty(false);
                }}
                className="min-h-[44px] rounded-xl border border-white/15 px-4 text-xs font-bold text-slate-300 hover:border-amber-400"
              >
                Restore All Defaults
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={!dirty}
                  onClick={handleCancel}
                  className="min-h-[44px] rounded-xl border border-white/15 px-4 text-xs font-bold text-slate-300 disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="ny-btn-gold flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs"
                >
                  <Save className="h-4 w-4" /> Save & Apply
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
