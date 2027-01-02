import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  Activity,
  Camera,
  Download,
  Eye,
  Gamepad2,
  Gauge,
  Globe,
  HardDrive,
  Info,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Smartphone,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  ControlCurveGraph,
  HUDLayoutEditorPanel,
  SensorCalibrationPanel,
  VisualFiltersPanel,
} from '../../components/settings/SettingsSubpanels';
import {
  TIME_OF_DAY_OPTIONS,
  WEATHER_OPTIONS,
  type CameraModeId,
  type QualityPresetId,
  type TimeOfDayId,
  type WeatherId,
} from '../../data/worldData';
import { changeUserPassword, mapAuthError } from '../../services/authService';
import { useGameStore } from '../../store/useGameStore';
import type {
  ColorblindModeId,
  ControlCurveId,
  FullSettings,
  HudDisplayModeId,
  KeyBindings,
  TextureResolutionId,
  VoiceLanguageId,
} from '../../types/game';

type SettingsCategoryId =
  | 'general'
  | 'graphics'
  | 'advanced-graphics'
  | 'visual-filters'
  | 'controls'
  | 'sensitivity'
  | 'mobile-sensors'
  | 'hud'
  | 'audio'
  | 'gameplay'
  | 'accessibility'
  | 'performance'
  | 'privacy'
  | 'storage'
  | 'account'
  | 'about';

const CATEGORIES: {
  id: SettingsCategoryId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
}[] = [
  { id: 'general', label: 'General', icon: Globe, keywords: 'language units login notifications cloud' },
  { id: 'graphics', label: 'Graphics', icon: Monitor, keywords: 'preset fps resolution shadow water cloud weather' },
  { id: 'advanced-graphics', label: 'Advanced Graphics', icon: Sliders, keywords: 'textures anisotropic bloom god rays lighting' },
  { id: 'visual-filters', label: 'Visual Filters', icon: Palette, keywords: 'filters lut color grading contrast brightness' },
  { id: 'controls', label: 'Controls', icon: Gamepad2, keywords: 'keyboard mouse joystick layout remap' },
  { id: 'sensitivity', label: 'Sensitivity', icon: Gauge, keywords: 'pitch roll yaw dead zone curve' },
  { id: 'mobile-sensors', label: 'Mobile Sensors', icon: Smartphone, keywords: 'gyroscope accelerometer calibrate tilt' },
  { id: 'hud', label: 'HUD Customization', icon: Eye, keywords: 'hud opacity minimap radar layout editor' },
  { id: 'audio', label: 'Audio', icon: Volume2, keywords: 'volume voice hindi english subtitles music' },
  { id: 'gameplay', label: 'Gameplay', icon: Camera, keywords: 'assist difficulty camera fov shake weather' },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility, keywords: 'colorblind reduced motion contrast large text' },
  { id: 'performance', label: 'Performance', icon: Activity, keywords: 'fps overlay draw calls dynamic resolution' },
  { id: 'privacy', label: 'Permissions & Privacy', icon: Shield, keywords: 'motion permission wake lock analytics' },
  { id: 'storage', label: 'Storage & Resources', icon: HardDrive, keywords: 'packs cache export storage wifi' },
  { id: 'account', label: 'Account', icon: UserCheck, keywords: 'profile password sign out reset' },
  { id: 'about', label: 'About Game', icon: Info, keywords: 'skyroot nexora nabhoyoddha version credits' },
];

const GRAPHICS_PRESETS: { id: QualityPresetId; label: string; desc: string }[] = [
  { id: 'battery-saver', label: 'Battery Saver', desc: '30 FPS · Low power' },
  { id: 'smooth', label: 'Smooth', desc: '45–60 FPS · Fast' },
  { id: 'balanced', label: 'Balanced', desc: 'Recommended' },
  { id: 'hd', label: 'HD', desc: 'Sharp textures' },
  { id: 'hdr', label: 'HDR', desc: 'Bloom & lighting' },
  { id: 'ultra-hd', label: 'Ultra HD', desc: 'High density' },
  { id: 'extreme', label: 'Extreme', desc: 'Max fidelity' },
];

export const SettingsPage: React.FC = () => {
  const {
    settings,
    profile,
    authMode,
    cloudSync,
    updateSettings,
    restoreAllSettings,
    resetAllProgress,
    exportAllDataJson,
    signOutSession,
    pushNotification,
  } = useGameStore();

  const [activeCat, setActiveCat] = useState<SettingsCategoryId>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<FullSettings>(settings);
  const [dirty, setDirty] = useState(false);
  const [listeningKey, setListeningKey] = useState<keyof KeyBindings | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [packStatus, setPackStatus] = useState<Record<string, 'installed' | 'optional'>>({
    aircraft: 'installed',
    terrain: 'installed',
    city: 'installed',
    ocean: 'installed',
    clouds: 'installed',
    voices: 'installed',
  });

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

  const patch = <K extends keyof FullSettings>(cat: K, partial: Partial<FullSettings[K]>) => {
    setDraft((d) => ({ ...d, [cat]: { ...d[cat], ...partial } }));
    setDirty(true);
  };

  const applyPreset = (preset: QualityPresetId) => {
    const map: Record<string, Partial<FullSettings['graphics']>> = {
      'battery-saver': { preset: 'low', resolutionScale: 0.75, fpsLimit: 30, shadowQuality: 'off', cloudQuality: 'flat', waterQuality: 'basic', bloom: false, motionBlur: false },
      smooth: { preset: 'medium', resolutionScale: 0.85, fpsLimit: 60, shadowQuality: 'low', cloudQuality: 'flat', waterQuality: 'spectrum', bloom: false, motionBlur: true },
      balanced: { preset: 'automatic', resolutionScale: 1.0, fpsLimit: 60, shadowQuality: 'medium', cloudQuality: 'volumetric', waterQuality: 'spectrum', bloom: true, motionBlur: true },
      hd: { preset: 'high', resolutionScale: 1.0, fpsLimit: 60, shadowQuality: 'high', cloudQuality: 'volumetric', waterQuality: 'spectrum', bloom: true, sunShafts: true },
      hdr: { preset: 'high', resolutionScale: 1.1, fpsLimit: 60, shadowQuality: 'high', cloudQuality: 'volumetric', waterQuality: 'spectrum', bloom: true, sunShafts: true, lensFlare: true },
      'ultra-hd': { preset: 'ultra', resolutionScale: 1.25, fpsLimit: 90, shadowQuality: 'high', shadowResolution: 2048, cloudQuality: 'volumetric', waterQuality: 'spectrum', bloom: true, sunShafts: true },
      extreme: { preset: 'cinematic', resolutionScale: 1.5, fpsLimit: 120, shadowQuality: 'high', shadowResolution: 4096, cloudQuality: 'volumetric', waterQuality: 'spectrum', bloom: true, sunShafts: true, lensFlare: true },
    };
    patch('graphics', { ...(map[preset] ?? {}), preset });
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
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#42E8FF]" />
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
        <span className="font-mono text-[#FFB83D]">{Number(value.toFixed(2))}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#FFB83D]"
      />
    </div>
  );

  const filteredCats = searchQuery.trim()
    ? CATEGORIES.filter(
        (c) =>
          c.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.keywords.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : CATEGORIES;

  const isHeavyPreset =
    draft.graphics.preset === 'ultra-hd' ||
    draft.graphics.preset === 'extreme' ||
    draft.graphics.preset === 'ultra' ||
    draft.graphics.preset === 'cinematic';

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-[#42E8FF] uppercase">
              System Configuration · 16 Modules
            </div>
            <h1 className="font-heading text-2xl font-black text-white">Settings</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search settings..."
                className="min-h-[40px] rounded-xl border border-[#42E8FF]/25 bg-[#08131F]/80 pl-8 pr-3 text-xs text-white placeholder:text-slate-400"
              />
            </div>
            {dirty && (
              <div className="rounded-lg border border-[#FFB83D]/50 bg-[#FFB83D]/15 px-3 py-1.5 text-xs font-bold text-[#FFE49A]">
                Unsaved Changes
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* 16-Category Sidebar */}
          <aside className="flex gap-1.5 overflow-x-auto pb-2 lg:col-span-3 lg:flex-col lg:overflow-visible">
            {filteredCats.map((c) => {
              const Icon = c.icon;
              const active = activeCat === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCat(c.id)}
                  className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[#42E8FF] bg-[#42E8FF]/15 text-[#42E8FF]'
                      : 'border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Main Settings Content */}
          <section className="ny-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-9">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="font-heading text-lg font-bold text-[#42E8FF] uppercase">
                  {CATEGORIES.find((c) => c.id === activeCat)?.label} Settings
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    restoreAllSettings();
                    setDirty(false);
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-[#FFB83D]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {GRAPHICS_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`flex flex-col items-center justify-center rounded-xl border p-2 text-center text-xs ${
                          draft.graphics.preset === p.id
                            ? 'border-[#FFB83D] bg-[#FFB83D]/20 text-[#FFE49A]'
                            : 'border-white/10 bg-slate-900/60 text-slate-300'
                        }`}
                      >
                        <span className="font-bold">{p.label}</span>
                        <span className="text-[9px] text-slate-400">{p.desc}</span>
                      </button>
                    ))}
                  </div>

                  {/* Direct 1K / 2K / 4K Graphic & Texture Tier Selector */}
                  <div className="rounded-xl border border-[#42E8FF]/35 bg-[#061221]/85 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-heading font-black tracking-wider text-[#42E8FF] uppercase">
                        GRAPHIC RESOLUTION TIER (1K – 4K)
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#FFB83D]">
                        {draft.graphics.textureResolutions.aircraft === 'ultra'
                          ? '4K ULTRA ACTIVE'
                          : draft.graphics.textureResolutions.aircraft === 'high'
                            ? '2K HIGH ACTIVE'
                            : '1K STANDARD ACTIVE'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: '1k', label: '1K Standard', tex: 'medium' as TextureResolutionId, scale: 1.0, aniso: 4 as const, qual: 'medium' as const, desc: '1024px PBR · Fast' },
                          { id: '2k', label: '2K High', tex: 'high' as TextureResolutionId, scale: 1.25, aniso: 8 as const, qual: 'high' as const, desc: '2048px PBR · Balanced' },
                          { id: '4k', label: '4K Ultra', tex: 'ultra' as TextureResolutionId, scale: 1.5, aniso: 16 as const, qual: 'high' as const, desc: '4096px PBR · Maximum' },
                        ]
                      ).map((tier) => {
                        const active = draft.graphics.textureResolutions.aircraft === tier.tex;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() =>
                              patch('graphics', {
                                textureQuality: tier.qual,
                                resolutionScale: tier.scale,
                                anisotropicLevel: tier.aniso,
                                textureResolutions: {
                                  aircraft: tier.tex,
                                  terrain: tier.tex,
                                  city: tier.tex,
                                  ocean: tier.tex,
                                  clouds: tier.tex,
                                  effects: tier.tex,
                                },
                              })
                            }
                            className={`rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-[#FFB83D] bg-[#FFB83D]/18 text-[#FFE49A]'
                                : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-[#42E8FF]/45'
                            }`}
                          >
                            <div className="font-heading text-xs font-black">{tier.label}</div>
                            <div className="text-[10px] text-slate-400">{tier.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {isHeavyPreset && (
                    <div className="rounded-xl border border-[#FF8533]/50 bg-[#FF8533]/12 px-3.5 py-2 text-xs text-[#FF8533]">
                      High quality configuration may increase battery usage on mobile devices.
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Render Resolution Scale" value={Math.round(draft.graphics.resolutionScale * 100)} min={50} max={150} step={5} unit="%" onChange={(v) => patch('graphics', { resolutionScale: v / 100 })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Frame Rate Target</div>
                      <select
                        value={draft.graphics.fpsLimit}
                        onChange={(e) => patch('graphics', { fpsLimit: Number(e.target.value) as FullSettings['graphics']['fpsLimit'] })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value={24}>24 FPS (Cinematic)</option>
                        <option value={30}>30 FPS (Battery Saver)</option>
                        <option value={45}>45 FPS</option>
                        <option value={60}>60 FPS (Standard)</option>
                        <option value={90}>90 FPS</option>
                        <option value={120}>120 FPS</option>
                        <option value={0}>Unlimited</option>
                      </select>
                    </div>
                    <Slider label="Draw Distance" value={draft.graphics.drawDistance} min={20000} max={55000} step={2500} unit=" m" onChange={(v) => patch('graphics', { drawDistance: v })} />
                    <Slider label="Terrain Detail Distance" value={draft.graphics.terrainDetailDistance ?? 2400} min={800} max={6000} step={200} unit=" m" onChange={(v) => patch('graphics', { terrainDetailDistance: v })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Terrain Quality</div>
                      <select
                        value={draft.graphics.terrainQuality ?? 'high'}
                        onChange={(e) => {
                          const tq = e.target.value as 'low' | 'medium' | 'high' | 'ultra';
                          patch('graphics', {
                            terrainQuality: tq,
                            terrainDetail: tq === 'low' ? 'basic' : 'ridged',
                          });
                        }}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value="low">Low (Fast Flat/Smooth)</option>
                        <option value="medium">Medium (Balanced FBM)</option>
                        <option value="high">High (Satellite & Ridged)</option>
                        <option value="ultra">Ultra (Maximum Terrain Detail)</option>
                      </select>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Ground Texture Resolution</div>
                      <select
                        value={draft.graphics.textureResolutions.terrain}
                        onChange={(e) => {
                          const res = e.target.value as TextureResolutionId;
                          patch('graphics', {
                            textureResolutions: {
                              ...draft.graphics.textureResolutions,
                              terrain: res,
                              ground: res,
                            },
                          });
                        }}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value="low">512 px (Mobile Fast)</option>
                        <option value="medium">1024 px (Standard)</option>
                        <option value="high">2048 px (High)</option>
                        <option value="ultra">4096 px (Ultra)</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-200">Vegetation Density</span>
                        <span className="font-mono text-[#FFB83D]">{Math.round(draft.graphics.vegetationDensity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={1}
                        step={0.05}
                        value={draft.graphics.vegetationDensity}
                        onChange={(e) => patch('graphics', { vegetationDensity: Number(e.target.value) })}
                        className="w-full accent-[#FFB83D]"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {[0.25, 0.5, 0.75, 1.0].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => patch('graphics', { vegetationDensity: v })}
                            className={`rounded py-1 font-mono text-[10px] ${
                              Math.abs(draft.graphics.vegetationDensity - v) < 0.03
                                ? 'bg-[#FFB83D]/25 text-[#FFE49A] border border-[#FFB83D]/50'
                                : 'bg-slate-900 text-slate-400 border border-white/10'
                            }`}
                          >
                            {Math.round(v * 100)}%
                          </button>
                        ))}
                      </div>
                    </div>
                    <Toggle label="Dynamic Resolution Scaling" checked={draft.graphics.dynamicResolution} onChange={(v) => patch('graphics', { dynamicResolution: v })} />
                    <Toggle label="Anti-Aliasing (FXAA)" checked={draft.graphics.antiAliasing} onChange={(v) => patch('graphics', { antiAliasing: v })} />
                    <Toggle label="Ocean Wave Spectrum" checked={draft.graphics.waterQuality === 'spectrum'} onChange={(v) => patch('graphics', { waterQuality: v ? 'spectrum' : 'basic' })} />
                    <Toggle label="Volumetric Clouds" checked={draft.graphics.cloudQuality === 'volumetric'} onChange={(v) => patch('graphics', { cloudQuality: v ? 'volumetric' : 'flat' })} />
                  </div>
                </div>
              )}

              {activeCat === 'advanced-graphics' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Shadow Resolution</div>
                      <select
                        value={draft.graphics.shadowResolution}
                        onChange={(e) => {
                          const sr = Number(e.target.value) as FullSettings['graphics']['shadowResolution'];
                          patch('graphics', {
                            shadowResolution: sr,
                            shadowQuality: sr === 0 ? 'off' : sr <= 512 ? 'low' : sr <= 1024 ? 'medium' : 'high',
                          });
                        }}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value={0}>OFF</option>
                        <option value={512}>512 px</option>
                        <option value={1024}>1024 px</option>
                        <option value={2048}>2048 px</option>
                        <option value={4096}>4096 px</option>
                      </select>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Anisotropic Filtering</div>
                      <select
                        value={draft.graphics.anisotropicLevel}
                        onChange={(e) => patch('graphics', { anisotropicLevel: Number(e.target.value) as FullSettings['graphics']['anisotropicLevel'] })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value={1}>OFF</option>
                        <option value={2}>2X</option>
                        <option value={4}>4X</option>
                        <option value={8}>8X</option>
                        <option value={16}>16X</option>
                      </select>
                    </div>
                    <Toggle label="Bloom" checked={draft.graphics.bloom} onChange={(v) => patch('graphics', { bloom: v })} />
                    <Toggle label="God Rays (Sun Shafts)" checked={draft.graphics.sunShafts} onChange={(v) => patch('graphics', { sunShafts: v })} />
                    <Toggle label="Lens Flare" checked={draft.graphics.lensFlare} onChange={(v) => patch('graphics', { lensFlare: v })} />
                    <Toggle label="Ambient Occlusion" checked={draft.graphics.ambientOcclusion} onChange={(v) => patch('graphics', { ambientOcclusion: v })} />
                    <Toggle label="Heat Distortion" checked={draft.graphics.heatDistortion} onChange={(v) => patch('graphics', { heatDistortion: v })} />
                    <Toggle label="Wingtip Vapor & Shock Cone" checked={draft.graphics.vaporEffects} onChange={(v) => patch('graphics', { vaporEffects: v })} />
                    <Toggle label="Ocean Reflections & Foam" checked={draft.graphics.oceanReflections} onChange={(v) => patch('graphics', { oceanReflections: v, shorelineFoam: v })} />
                    <Toggle label="Ground Shadows (Aircraft & Terrain)" checked={draft.graphics.shadowQuality !== 'off'} onChange={(v) => patch('graphics', { shadowQuality: v ? 'high' : 'off', contactShadows: v })} />
                    <Toggle label="Cloud Shadows & Night Lights" checked={draft.graphics.cloudShadows} onChange={(v) => patch('graphics', { cloudShadows: v, nightLighting: v })} />
                    <Toggle label="Speed-Based Motion Blur" checked={draft.graphics.motionBlur} onChange={(v) => patch('graphics', { motionBlur: v })} />
                    <Slider label="Motion Blur Strength" value={Math.round(draft.graphics.motionBlurIntensity * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => patch('graphics', { motionBlurIntensity: v / 100 })} />
                  </div>

                  {/* Per-System Texture Resolution */}
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-2 text-xs">
                    <div className="font-hud font-bold text-[#42E8FF]">SYSTEM TEXTURE QUALITY (256px – 4096px)</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Object.entries(draft.graphics.textureResolutions).map(([sys, res]) => (
                        <label key={sys} className="flex flex-col gap-1 rounded-lg border border-white/10 bg-[#08131F]/70 p-2">
                          <span className="capitalize text-[11px] font-semibold">{sys}</span>
                          <select
                            value={res}
                            onChange={(e) =>
                              patch('graphics', {
                                textureResolutions: {
                                  ...draft.graphics.textureResolutions,
                                  [sys]: e.target.value as TextureResolutionId,
                                },
                              })
                            }
                            className="rounded border border-white/15 bg-slate-900 px-2 py-1 text-[11px]"
                          >
                            <option value="very-low">Very Low (256px)</option>
                            <option value="low">Low (512px)</option>
                            <option value="medium">Medium (1024px)</option>
                            <option value="high">High (2048px)</option>
                            <option value="ultra">Ultra (4096px)</option>
                          </select>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeCat === 'visual-filters' && (
                <VisualFiltersPanel
                  filter={draft.graphics.visualFilter}
                  cc={draft.graphics.colorCorrection}
                  customPresets={draft.graphics.customVisualPresets}
                  onChangeFilter={(id) => patch('graphics', { visualFilter: id })}
                  onChangeCC={(partial) =>
                    patch('graphics', { colorCorrection: { ...draft.graphics.colorCorrection, ...partial } })
                  }
                  onSavePreset={(name) =>
                    patch('graphics', {
                      customVisualPresets: [
                        ...draft.graphics.customVisualPresets,
                        { id: `vp-${Date.now()}`, name, values: { ...draft.graphics.colorCorrection } },
                      ],
                    })
                  }
                  onLoadPreset={(values) => patch('graphics', { colorCorrection: { ...values } })}
                />
              )}

              {activeCat === 'controls' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Joystick Mode</div>
                      <select
                        value={draft.controls.joystickMode}
                        onChange={(e) => patch('controls', { joystickMode: e.target.value as 'fixed' | 'floating' })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value="fixed">Fixed Position</option>
                        <option value="floating">Floating Under Thumb</option>
                      </select>
                    </div>
                    <Slider label="Joystick Size (px)" value={draft.controls.joystickSizePx} min={100} max={160} step={2} unit="px" onChange={(v) => patch('controls', { joystickSizePx: v })} />
                    <Slider label="Touch Controls Opacity" value={draft.controls.touchOpacity} min={0.35} max={1.0} step={0.05} onChange={(v) => patch('controls', { touchOpacity: v })} />
                    <Toggle label="Mouse Aircraft Steering" checked={draft.controls.mouseSteering} onChange={(v) => patch('controls', { mouseSteering: v })} />
                    <Toggle label="Invert Y Pitch" checked={draft.controls.invertPitch} onChange={(v) => patch('controls', { invertPitch: v })} />
                    <Toggle label="Left-Handed Touch Layout" checked={draft.controls.leftHanded} onChange={(v) => patch('controls', { leftHanded: v })} />
                    <Toggle label="Vibration / Haptic Feedback" checked={draft.controls.hapticFeedback} onChange={(v) => patch('controls', { hapticFeedback: v })} />
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold tracking-wider text-[#FFB83D] uppercase">
                      Keyboard & Input Remapping (Click a key to rebind)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(Object.entries(draft.controls.bindings) as [keyof KeyBindings, string][]).map(([action, code]) => (
                        <button
                          key={action}
                          type="button"
                          onClick={() => setListeningKey(action)}
                          className={`flex min-h-[42px] items-center justify-between rounded-xl border px-3 text-xs ${
                            listeningKey === action ? 'border-[#FFB83D] bg-[#FFB83D]/20 text-[#FFE49A]' : 'border-white/10 bg-slate-950/60'
                          }`}
                        >
                          <span className="capitalize text-slate-300">{action.replace(/([A-Z])/g, ' $1')}</span>
                          <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-[#42E8FF]">
                            {listeningKey === action ? 'Press Key...' : code}
                          </kbd>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeCat === 'sensitivity' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Pitch Sensitivity" value={Math.round(draft.controls.pitchSensitivity * 100)} min={20} max={150} step={5} unit="%" onChange={(v) => patch('controls', { pitchSensitivity: v / 100 })} />
                    <Slider label="Roll Sensitivity" value={Math.round(draft.controls.rollSensitivity * 100)} min={20} max={150} step={5} unit="%" onChange={(v) => patch('controls', { rollSensitivity: v / 100 })} />
                    <Slider label="Yaw Sensitivity" value={Math.round(draft.controls.yawSensitivity * 100)} min={20} max={150} step={5} unit="%" onChange={(v) => patch('controls', { yawSensitivity: v / 100 })} />
                    <Slider label="Joystick Dead Zone" value={Math.round(draft.controls.touchDeadZone * 100)} min={2} max={25} step={1} unit="%" onChange={(v) => patch('controls', { touchDeadZone: v / 100 })} />
                    <Slider label="Gyroscope Pitch" value={Math.round(draft.controls.gyroPitchSens * 100)} min={20} max={150} step={5} unit="%" onChange={(v) => patch('controls', { gyroPitchSens: v / 100 })} />
                    <Slider label="Gyroscope Roll" value={Math.round(draft.controls.gyroRollSens * 100)} min={20} max={150} step={5} unit="%" onChange={(v) => patch('controls', { gyroRollSens: v / 100 })} />
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">Response Curve</div>
                      <select
                        value={draft.controls.controlCurve}
                        onChange={(e) => patch('controls', { controlCurve: e.target.value as ControlCurveId })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value="linear">Linear</option>
                        <option value="smooth">Smooth</option>
                        <option value="progressive">Progressive</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                  </div>
                  <ControlCurveGraph curve={draft.controls.controlCurve} deadZone={draft.controls.touchDeadZone} />
                </div>
              )}

              {activeCat === 'mobile-sensors' && (
                <div className="space-y-4">
                  <SensorCalibrationPanel
                    controls={draft.controls}
                    onPatchControls={(p) => patch('controls', p)}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Slider label="Sensor Dead Zone (°)" value={draft.controls.gyroDeadZoneDeg} min={0} max={8} step={0.5} unit="°" onChange={(v) => patch('controls', { gyroDeadZoneDeg: v })} />
                    <Slider label="Max Tilt Angle (°)" value={draft.controls.gyroMaxTiltDeg} min={15} max={55} step={5} unit="°" onChange={(v) => patch('controls', { gyroMaxTiltDeg: v })} />
                    <Slider label="Motion Smoothing" value={Math.round(draft.controls.gyroSmoothing * 100)} min={0} max={90} step={5} unit="%" onChange={(v) => patch('controls', { gyroSmoothing: v / 100 })} />
                    <Toggle label="Invert Gyroscope Roll" checked={draft.controls.invertRoll} onChange={(v) => patch('controls', { invertRoll: v })} />
                  </div>
                </div>
              )}

              {activeCat === 'hud' && (
                <div className="space-y-4">
                  <HUDLayoutEditorPanel
                    controls={draft.controls}
                    onPatchControls={(p) => patch('controls', p)}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                      <div className="font-semibold mb-1.5">HUD Display Mode</div>
                      <select
                        value={draft.hud.mode}
                        onChange={(e) => patch('hud', { mode: e.target.value as HudDisplayModeId })}
                        className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                      >
                        <option value="full">Full Aviation HUD</option>
                        <option value="minimal">Minimal HUD</option>
                        <option value="off">Cinematic HUD Off</option>
                      </select>
                    </div>
                    <Slider label="HUD Opacity" value={draft.hud.opacity} min={0.4} max={1} step={0.05} onChange={(v) => patch('hud', { opacity: v })} />
                    <Slider label="Radar Size" value={draft.hud.radarSize} min={80} max={148} step={4} unit="px" onChange={(v) => patch('hud', { radarSize: v })} />
                    <Toggle label="Mini-map Radar" checked={draft.hud.miniMap} onChange={(v) => patch('hud', { miniMap: v })} />
                    <Toggle label="Speed & Altitude Tapes" checked={draft.hud.speedIndicator} onChange={(v) => patch('hud', { speedIndicator: v, altitudeIndicator: v })} />
                    <Toggle label="Health & Fuel Strip" checked={draft.hud.healthFuelIndicator} onChange={(v) => patch('hud', { healthFuelIndicator: v })} />
                  </div>
                </div>
              )}

              {activeCat === 'audio' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Slider label="Master Volume" value={draft.audio.master} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { master: v })} />
                  <Slider label="Aircraft Engine" value={draft.audio.engine} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { engine: v })} />
                  <Slider label="Wind Effects" value={draft.audio.wind} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { wind: v })} />
                  <Slider label="Explosion Effects" value={draft.audio.explosions} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { explosions: v })} />
                  <Slider label="Commander Voice" value={draft.audio.commanderVoice} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { commanderVoice: v })} />
                  <Slider label="Radio Communication" value={draft.audio.radioComms} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { radioComms: v })} />
                  <Slider label="Background & Victory Music" value={draft.audio.music} min={0} max={1} step={0.05} onChange={(v) => patch('audio', { music: v, victoryMusic: v })} />
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Radio Voice Language</div>
                    <select
                      value={draft.audio.voiceLanguage}
                      onChange={(e) => patch('audio', { voiceLanguage: e.target.value as VoiceLanguageId })}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="en">English</option>
                      <option value="hi">Hindi (हिंदी)</option>
                      <option value="hinglish">Hinglish</option>
                    </select>
                  </div>
                  <Toggle label="Enable Radio Subtitles" checked={draft.audio.subtitlesEnabled} onChange={(v) => patch('audio', { subtitlesEnabled: v })} />
                  <Toggle label="Mute All Audio" checked={draft.audio.muted} onChange={(v) => patch('audio', { muted: v })} />
                </div>
              )}

              {activeCat === 'gameplay' && (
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
                      <option value="cockpit">03 Cockpit</option>
                      <option value="wing-mount">04 Wing Camera</option>
                      <option value="fly-by">05 Cinematic Flyby</option>
                      <option value="free-orbit">06 Free Orbit</option>
                    </select>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Weather Preset</div>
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
                  <Slider label="Base FOV (°)" value={draft.camera.fov} min={50} max={90} step={1} unit="°" onChange={(v) => patch('camera', { fov: v })} />
                  <Slider label="Chase Distance (m)" value={draft.camera.distance} min={12} max={34} step={0.5} unit="m" onChange={(v) => patch('camera', { distance: v })} />
                  <Slider label="Camera Shake" value={Math.round(draft.camera.shakeIntensity * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => patch('camera', { shakeIntensity: v / 100 })} />
                  <Toggle label="Flight Assist & Auto-Level" checked={draft.gameplay.flightAssist} onChange={(v) => patch('gameplay', { flightAssist: v, autoLeveling: v })} />
                  <Toggle label="Collision Detection" checked={draft.gameplay.collisionDetection} onChange={(v) => patch('gameplay', { collisionDetection: v })} />
                </div>
              )}

              {activeCat === 'accessibility' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                    <div className="font-semibold mb-1.5">Colorblind HUD Filter</div>
                    <select
                      value={draft.hud.colorblindMode}
                      onChange={(e) => {
                        const m = e.target.value as ColorblindModeId;
                        patch('hud', { colorblindMode: m });
                        patch('accessibility', { colorblindMode: m, colorBlindIndicators: m !== 'none' });
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-white/15 bg-slate-900 px-2.5"
                    >
                      <option value="none">Standard (None)</option>
                      <option value="protanopia">Protanopia</option>
                      <option value="deuteranopia">Deuteranopia</option>
                      <option value="tritanopia">Tritanopia</option>
                    </select>
                  </div>
                  <Toggle label="Reduced Motion Mode" checked={draft.accessibility.reducedMotion} onChange={(v) => patch('accessibility', { reducedMotion: v })} />
                  <Toggle label="Reduced Flashing Effects" checked={draft.accessibility.reducedFlashing} onChange={(v) => patch('accessibility', { reducedFlashing: v })} />
                  <Toggle label="High Contrast UI" checked={draft.accessibility.highContrast} onChange={(v) => patch('accessibility', { highContrast: v })} />
                  <Toggle label="Larger Interface Text" checked={draft.accessibility.largerText} onChange={(v) => patch('accessibility', { largerText: v })} />
                  <Toggle label="Disable Camera Shake" checked={draft.accessibility.disableShake} onChange={(v) => patch('accessibility', { disableShake: v })} />
                  <Toggle label="Assisted Flight Mode" checked={draft.accessibility.assistedFlight} onChange={(v) => patch('accessibility', { assistedFlight: v })} />
                  <Toggle label="Simplified Controls" checked={draft.accessibility.simplifiedControls} onChange={(v) => patch('accessibility', { simplifiedControls: v })} />
                </div>
              )}

              {activeCat === 'performance' && (
                <div className="space-y-3 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Toggle label="Show FPS Counter" checked={draft.graphics.fpsCounter} onChange={(v) => patch('graphics', { fpsCounter: v })} />
                    <Toggle label="Real-Time Performance Overlay" checked={draft.graphics.performanceOverlay} onChange={(v) => patch('graphics', { performanceOverlay: v })} />
                    <Toggle label="Adaptive Dynamic Resolution" checked={draft.graphics.dynamicResolution} onChange={(v) => patch('graphics', { dynamicResolution: v })} />
                  </div>
                  <div className="rounded-xl border border-[#42E8FF]/25 bg-slate-950/60 p-3.5 space-y-1">
                    <div className="font-hud font-bold text-[#42E8FF]">DEVICE CAPABILITY REPORT</div>
                    <div>Hardware Cores: <strong>{typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 'N/A' : 'N/A'}</strong></div>
                    <div>Active Preset: <strong className="uppercase text-[#FFB83D]">{draft.graphics.preset}</strong></div>
                    <div>Resolution Scale: <strong>{Math.round(draft.graphics.resolutionScale * 100)}%</strong></div>
                  </div>
                </div>
              )}

              {activeCat === 'privacy' && (
                <div className="space-y-3 text-xs">
                  <Toggle
                    label="Screen Wake Lock During Flight"
                    hint="Prevents screen sleep while flying (where supported by browser)."
                    checked={draft.privacy.wakeLockEnabled}
                    onChange={(v) => patch('privacy', { wakeLockEnabled: v })}
                  />
                  <Toggle
                    label="Wi-Fi Only Optional Resource Downloads"
                    checked={draft.privacy.wifiOnlyDownloads}
                    onChange={(v) => patch('privacy', { wifiOnlyDownloads: v })}
                  />
                  <Toggle
                    label="Firebase Analytics Consent"
                    hint="Anonymized telemetry in production browsers only."
                    checked={draft.privacy.analyticsConsent}
                    onChange={(v) => patch('privacy', { analyticsConsent: v })}
                  />
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-slate-300">
                    Motion sensors are only activated when you enable gyroscope controls. Camera, microphone, contacts, and GPS are never required for gameplay.
                  </div>
                </div>
              )}

              {activeCat === 'storage' && (
                <div className="space-y-3 text-xs">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[
                      ['aircraft', 'HD Aircraft PBR Texture Pack (Procedural)', 'Bundled'],
                      ['terrain', 'Nila Coast 96×96km Terrain Pack', 'Bundled'],
                      ['city', 'Maya City Modular District Pack', 'Bundled'],
                      ['ocean', 'Gerstner Ocean & Foam Shaders', 'Bundled'],
                      ['clouds', 'Multi-Layer Volumetric Cloud Pack', 'Bundled'],
                      ['voices', 'Hindi / English / Hinglish Radio Subtitles', 'Bundled'],
                    ].map(([id, title, size]) => (
                      <div key={id} className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 p-3">
                        <div>
                          <div className="font-bold text-white">{title}</div>
                          <div className="text-[10px] text-[#42F5A1]">{size} · Ready</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPackStatus((s) => ({
                              ...s,
                              [id]: s[id] === 'installed' ? 'optional' : 'installed',
                            }))
                          }
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-[10px] font-bold"
                        >
                          {packStatus[id] === 'installed' ? 'Active' : 'Enable'}
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleExport} className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#42E8FF]/40 bg-[#42E8FF]/10 px-4 font-bold text-[#42E8FF]">
                      <Download className="h-4 w-4" /> Export Save JSON
                    </button>
                    <button type="button" onClick={handleClearCache} className="min-h-[42px] rounded-xl border border-white/20 px-4 font-bold text-slate-200">
                      Clear Offline Cache
                    </button>
                  </div>
                </div>
              )}

              {activeCat === 'account' && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-1.5">
                    <div><span className="text-slate-400">Account Mode:</span> <strong className="text-[#FFB83D] uppercase">{authMode}</strong></div>
                    <div><span className="text-slate-400">Provider:</span> <strong className="text-white">{profile.providerId}</strong></div>
                    <div><span className="text-slate-400">Cloud Sync Status:</span> <strong className="text-[#42F5A1] uppercase">{cloudSync}</strong></div>
                  </div>
                  {authMode === 'firebase' && profile.providerId === 'password' && (
                    <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-2.5">
                      <div className="font-bold text-white">Change Account Password</div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password (8+ chars)"
                          className="min-h-[42px] flex-1 rounded-lg border border-white/15 bg-slate-900 px-3"
                        />
                        <button type="button" onClick={handleChangePassword} className="min-h-[42px] rounded-lg border border-[#42E8FF]/40 bg-[#42E8FF]/15 px-4 font-bold text-[#42E8FF]">
                          Update Password
                        </button>
                      </div>
                      {passMsg && <div className="text-[#FFB83D]">{passMsg}</div>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setConfirmReset(true)} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 font-bold text-rose-200">
                      <Trash2 className="h-4 w-4" /> Reset Nabhoyoddha Progress
                    </button>
                    {authMode === 'firebase' && (
                      <button type="button" onClick={() => void signOutSession()} className="min-h-[44px] rounded-xl border border-white/20 px-4 font-bold text-slate-300">
                        Sign Out
                      </button>
                    )}
                  </div>
                  {confirmReset && (
                    <div className="rounded-xl border border-rose-500 bg-rose-950/80 p-4 space-y-2.5">
                      <div className="font-bold text-rose-200">Confirm Progress Reset?</div>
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

              {activeCat === 'about' && (
                <div className="rounded-2xl border border-[#42E8FF]/25 bg-slate-950/65 p-5 space-y-2 text-xs">
                  <div className="font-heading text-xl font-black text-[#FFB83D]">NABHOYODDHA · नभोयोद्धा</div>
                  <div className="text-[#42E8FF] font-bold">SKYROOT GAMING TECHNOLOGY & NEXORA TEAM</div>
                  <p className="text-slate-300">
                    Next-generation 3D WebGL 2 aerial flight & combat simulator featuring the 96×96 km Nila Coast open world, Maya City metropolis, Surya Airbase, Kaalgarh Island, PBR aircraft, and cross-platform Android & desktop controls.
                  </p>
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
                className="min-h-[44px] rounded-xl border border-white/15 px-4 text-xs font-bold text-slate-300 hover:border-[#FFB83D]"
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
