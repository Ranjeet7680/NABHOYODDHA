import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  Flag,
  Layers,
  Paintbrush,
  Plane,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Sliders,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  JetPreviewCanvas,
  type HangarCameraPreset,
  type HangarLightingPreset,
} from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  CANOPY_TINT_HEX,
  createDefaultCustomizationConfig,
  MATERIAL_FINISH_PROPS,
  SANSKRIT_AIRCRAFT_NAMES,
  SKIN_PRESETS,
} from '../../game/customization/AircraftPresets';
import {
  CONTINENTS,
  COUNTRY_BY_CODE,
  getCountryFlagUrl,
  pickRandomCountry,
  searchCountries,
} from '../../game/customization/CountryRegistry';
import { CustomizationHistory } from '../../game/customization/CustomizationHistory';
import {
  loadLocalCountryPrefs,
  saveLocalCountryPrefs,
} from '../../game/customization/CustomizationStorage';
import { LiveryManager } from '../../game/customization/LiveryManager';
import type {
  AircraftCustomizationConfig,
  CanopyTintId,
  FlagPositionId,
  FlagVariantId,
  MarkingFontId,
  MaterialFinishId,
  PaintRegionId,
} from '../../game/customization/types';
import { useGameStore } from '../../store/useGameStore';

type StudioTab =
  | 'skins'
  | 'paint'
  | 'materials'
  | 'flags'
  | 'decals'
  | 'markings'
  | 'saved';

const PAINT_REGIONS: Array<{ id: PaintRegionId; label: string }> = [
  { id: 'mainBody', label: 'Main Body' },
  { id: 'upperFuselage', label: 'Upper Fuselage' },
  { id: 'lowerFuselage', label: 'Lower Fuselage' },
  { id: 'leftWing', label: 'Left Wing' },
  { id: 'rightWing', label: 'Right Wing' },
  { id: 'nose', label: 'Nose Radome' },
  { id: 'verticalTail', label: 'Vertical Tail' },
  { id: 'horizontalStab', label: 'Horizontal Stabs' },
  { id: 'wingTips', label: 'Wing Tips' },
  { id: 'engineHousing', label: 'Engine Housing' },
  { id: 'engineNozzles', label: 'Nozzle Trim' },
  { id: 'canopyTint', label: 'Canopy Tint' },
];

const FLAG_POSITIONS: Array<{ id: FlagPositionId; label: string }> = [
  { id: 'dual-tail', label: 'Dual Tail Fins (L & R)' },
  { id: 'left-tail', label: 'Left Vertical Stabilizer' },
  { id: 'right-tail', label: 'Right Vertical Stabilizer' },
  { id: 'left-fuselage', label: 'Left Fuselage' },
  { id: 'right-fuselage', label: 'Right Fuselage' },
  { id: 'left-wing', label: 'Left Wing' },
  { id: 'right-wing', label: 'Right Wing' },
  { id: 'upper-wing', label: 'Upper Wing' },
  { id: 'lower-wing', label: 'Lower Wing' },
  { id: 'nose', label: 'Nose Section' },
  { id: 'engine-housing', label: 'Engine Housing' },
];

const FLAG_VARIANTS: Array<{ id: FlagVariantId; label: string }> = [
  { id: 'full-color', label: 'Full Color' },
  { id: 'tail-small', label: 'Small Tail' },
  { id: 'tail-large', label: 'Large Tail' },
  { id: 'low-vis', label: 'Low-Vis Tactical' },
  { id: 'national-stripes', label: 'National Stripes' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [Math.round((h / 6) * 360), Math.round(s * 100), Math.round(l * 100)];
}

export const CustomizePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    authMode,
    cloudSync,
    profile,
    activeAircraftConfig,
    savedCustomLiveries,
    saveAircraftCustomization,
    saveCustomLiveryPreset,
    deleteCustomLiveryPreset,
    pushNotification,
  } = useGameStore();

  const historyRef = useRef(new CustomizationHistory());
  const baselineRef = useRef<AircraftCustomizationConfig>(structuredClone(activeAircraftConfig));
  const [draft, setDraft] = useState<AircraftCustomizationConfig>(() =>
    structuredClone(activeAircraftConfig),
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('skins');
  const [activeRegion, setActiveRegion] = useState<PaintRegionId>('mainBody');
  const [beforeAfter, setBeforeAfter] = useState(false);

  // Studio 3D viewport states
  const [hangarLighting, setHangarLighting] = useState<HangarLightingPreset>('sunrise');
  const [cameraPreset, setCameraPreset] = useState<HangarCameraPreset>('hero');
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGear, setShowGear] = useState(true);
  const [openCanopy, setOpenCanopy] = useState(false);
  const [enginePreview, setEnginePreview] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);

  // Country & Livery search/filter states
  const [countrySearch, setCountrySearch] = useState('');
  const [continentFilter, setContinentFilter] = useState('All');
  const [sortAlpha, setSortAlpha] = useState(true);
  const [countryPrefs, setCountryPrefs] = useState(() =>
    loadLocalCountryPrefs(profile.uid, authMode !== 'firebase'),
  );
  const [presetName, setPresetName] = useState('My Custom Squadron');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(structuredClone(activeAircraftConfig));
    baselineRef.current = structuredClone(activeAircraftConfig);
    historyRef.current.clear();
  }, [activeAircraftConfig.aircraftId]);

  const commitChange = (updater: (prev: AircraftCustomizationConfig) => AircraftCustomizationConfig) => {
    setDraft((prev) => {
      historyRef.current.push(prev);
      const next = updater(prev);
      return { ...next, updatedAt: new Date().toISOString() };
    });
  };

  const handleUndo = () => {
    const prev = historyRef.current.undo(draft);
    if (prev) setDraft(prev);
  };

  const handleRedo = () => {
    const next = historyRef.current.redo(draft);
    if (next) setDraft(next);
  };

  const handleApplyAndSave = async (andFly = false) => {
    await saveAircraftCustomization(draft, true);
    baselineRef.current = structuredClone(draft);
    pushNotification({
      title: 'Aircraft Customization Saved',
      message: `${draft.aircraftName} (${draft.countryName || 'No Flag'} · ${draft.tailNumber}) synced.`,
      type: 'success',
    });
    if (andFly) {
      navigate('/play?mode=free-flight');
    }
  };

  const handleRestoreDefaults = () => {
    commitChange(() =>
      createDefaultCustomizationConfig(
        draft.aircraftId,
        draft.aircraftName,
        'bharat-edition',
        profile.callsign,
      ),
    );
  };

  const filteredCountries = useMemo(() => {
    const list = searchCountries(countrySearch, continentFilter);
    return sortAlpha ? list : [...list].reverse();
  }, [countrySearch, continentFilter, sortAlpha]);

  const updateCountryPrefs = (updater: (p: typeof countryPrefs) => typeof countryPrefs) => {
    setCountryPrefs((prev) => {
      const next = updater(prev);
      saveLocalCountryPrefs(profile.uid, authMode !== 'firebase', next);
      return next;
    });
  };

  const selectCountry = (code: string) => {
    if (!code) {
      commitChange((p) => ({
        ...p,
        countryCode: '',
        countryName: 'No Flag',
        flagEnabled: false,
      }));
      return;
    }
    const c = COUNTRY_BY_CODE[code];
    if (!c) return;
    commitChange((p) => ({
      ...p,
      countryCode: c.code,
      countryName: c.name,
      flagEnabled: true,
    }));
    updateCountryPrefs((prefs) => ({
      ...prefs,
      recents: [c.code, ...prefs.recents.filter((x) => x !== c.code)].slice(0, 8),
    }));
  };

  const activeHex = draft.regions[activeRegion];
  const [rgbR, rgbG, rgbB] = hexToRgb(activeHex);
  const [hslH, hslS, hslL] = rgbToHsl(rgbR, rgbG, rgbB);
  const displayedConfig = beforeAfter ? baselineRef.current : draft;

  const tabs: Array<{ id: StudioTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'skins', label: 'Skins (26)', icon: Sparkles },
    { id: 'paint', label: 'Paint', icon: Paintbrush },
    { id: 'materials', label: 'Materials', icon: Layers },
    { id: 'flags', label: 'Flags (249)', icon: Flag },
    { id: 'decals', label: 'Placement', icon: Sliders },
    { id: 'markings', label: 'Pilot & ID', icon: Type },
    { id: 'saved', label: 'Saved', icon: Save },
  ];

  const renderPanelContent = () => {
    if (activeTab === 'skins') {
      return (
        <div className="space-y-3">
          <div className="text-xs font-bold tracking-wider text-amber-300 uppercase">
            26 Official &amp; Special Edition Liveries
          </div>
          <div className="grid grid-cols-1 gap-2 max-h-[430px] overflow-y-auto pr-1">
            {SKIN_PRESETS.map((skin) => {
              const active = draft.skinId === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  onClick={() => commitChange((p) => LiveryManager.applySkinPreset(p, skin.id))}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-white/10 bg-slate-950/60 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex h-9 w-12 shrink-0 overflow-hidden rounded-lg border border-white/20">
                    <span className="w-1/2" style={{ background: skin.regions.mainBody }} />
                    <span className="w-1/4" style={{ background: skin.regions.nose }} />
                    <span className="w-1/4" style={{ background: skin.regions.wingTips }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white truncate">
                      <span>{skin.name}</span>
                      {skin.isBharatEdition && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          INDIA
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{skin.tagline}</div>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTab === 'paint') {
      return (
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-bold tracking-wider text-cyan-300 uppercase">
              Aircraft Surface Region
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PAINT_REGIONS.map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setActiveRegion(reg.id)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${
                    activeRegion === reg.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-white/10 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  <span className="truncate">{reg.label}</span>
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                    style={{ background: draft.regions[reg.id] }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <input
                type="color"
                aria-label="Color Picker"
                value={activeHex}
                onChange={(e) => {
                  const val = e.target.value;
                  commitChange((p) => ({
                    ...p,
                    regions: { ...p.regions, [activeRegion]: val },
                  }));
                }}
                className="h-10 w-14 cursor-pointer rounded border border-white/20 bg-transparent"
              />
              <input
                type="text"
                value={activeHex.toUpperCase()}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                    commitChange((p) => ({ ...p, regions: { ...p.regions, [activeRegion]: v } }));
                  }
                }}
                className="w-24 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const rnd = rgbToHex(Math.random() * 220, Math.random() * 220, Math.random() * 220);
                  commitChange((p) => ({ ...p, regions: { ...p.regions, [activeRegion]: rnd } }));
                }}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-amber-400"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* RGB Sliders */}
            <div className="space-y-1.5 text-[11px]">
              {[
                { label: 'R', val: rgbR, set: (v: number) => rgbToHex(v, rgbG, rgbB) },
                { label: 'G', val: rgbG, set: (v: number) => rgbToHex(rgbR, v, rgbB) },
                { label: 'B', val: rgbB, set: (v: number) => rgbToHex(rgbR, rgbG, v) },
              ].map((ch) => (
                <label key={ch.label} className="flex items-center gap-2">
                  <span className="w-4 font-mono text-slate-400">{ch.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={ch.val}
                    onChange={(e) => {
                      const hex = ch.set(Number(e.target.value));
                      commitChange((p) => ({
                        ...p,
                        regions: { ...p.regions, [activeRegion]: hex },
                      }));
                    }}
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="w-7 text-right font-mono text-slate-300">{ch.val}</span>
                </label>
              ))}
              <div className="text-[10px] text-slate-400 font-mono">
                HSL({hslH}°, {hslS}%, {hslL}%)
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {countryPrefs.savedColors.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Color swatch ${col}`}
                    onClick={() =>
                      commitChange((p) => ({ ...p, regions: { ...p.regions, [activeRegion]: col } }))
                    }
                    className="h-5 w-5 rounded-full border border-white/30"
                    style={{ background: col }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateCountryPrefs((p) => ({
                    ...p,
                    savedColors: [activeHex, ...p.savedColors.filter((c) => c !== activeHex)].slice(0, 8),
                  }))
                }
                className="text-[11px] font-bold text-cyan-300 hover:underline"
              >
                + Pin Color
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'materials') {
      return (
        <div className="space-y-4 text-xs">
          <div>
            <div className="mb-2 font-bold tracking-wider text-amber-300 uppercase">
              Surface Finish Preset
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(MATERIAL_FINISH_PROPS) as MaterialFinishId[]).map((fid) => {
                const def = MATERIAL_FINISH_PROPS[fid];
                const active = draft.finish === fid;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() =>
                      commitChange((p) => ({
                        ...p,
                        finish: fid,
                        metallic: def.metallic,
                        roughness: def.roughness,
                        clearcoat: def.clearcoat,
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold ${
                      active
                        ? 'border-amber-400 bg-amber-400/15 text-white'
                        : 'border-white/10 bg-slate-950/60 text-slate-300'
                    }`}
                  >
                    {def.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-3">
            {[
              { label: 'Metallic', key: 'metallic' as const, min: 0, max: 1 },
              { label: 'Roughness', key: 'roughness' as const, min: 0.1, max: 0.95 },
              { label: 'Clearcoat', key: 'clearcoat' as const, min: 0, max: 1 },
              { label: 'Reflections', key: 'reflectionIntensity' as const, min: 0.2, max: 1.6 },
              { label: 'Weathering', key: 'weathering' as const, min: 0, max: 1 },
              { label: 'Dirt & Wear', key: 'dirt' as const, min: 0, max: 1 },
            ].map((s) => (
              <label key={s.key} className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{s.label}</span>
                  <span className="font-mono text-cyan-300">{Math.round(draft[s.key] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={0.02}
                  value={draft[s.key]}
                  onChange={(e) =>
                    commitChange((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-400"
                />
              </label>
            ))}

            <div className="pt-2">
              <div className="mb-1.5 text-[11px] font-bold text-slate-300">Canopy Glass Tint</div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(CANOPY_TINT_HEX) as CanopyTintId[]).map((tint) => (
                  <button
                    key={tint}
                    type="button"
                    onClick={() =>
                      commitChange((p) => ({
                        ...p,
                        canopyTintPreset: tint,
                        regions: { ...p.regions, canopyTint: CANOPY_TINT_HEX[tint] },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      draft.canopyTintPreset === tint
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {tint}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (activeTab === 'flags') {
      return (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search 249 ISO countries..."
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-950/80 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500"
              />
            </div>
            <button
              type="button"
              onClick={() => selectCountry(pickRandomCountry().code)}
              title="Random Country"
              className="rounded-lg border border-white/15 bg-white/5 p-2 text-amber-300 hover:border-amber-400"
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSortAlpha((s) => !s)}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-bold text-slate-200"
            >
              {sortAlpha ? 'A-Z' : 'Z-A'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['All', ...CONTINENTS].map((cont) => (
              <button
                key={cont}
                type="button"
                onClick={() => setContinentFilter(cont)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                  continentFilter === cont
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-white/10 bg-slate-950/60 text-slate-400'
                }`}
              >
                {cont}
              </button>
            ))}
            <button
              type="button"
              onClick={() => selectCountry('')}
              className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                !draft.flagEnabled || !draft.countryCode
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-white/15 bg-slate-950 text-slate-300'
              }`}
            >
              No Flag
            </button>
          </div>

          {/* Favorites & Recents */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-400 uppercase">Pinned:</span>
            {countryPrefs.favorites.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => selectCountry(code)}
                className="flex items-center gap-1 rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-[10px]"
              >
                <img src={getCountryFlagUrl(code)} alt={code} className="h-3 w-4 object-contain" />
                <span>{code}</span>
              </button>
            ))}
          </div>

          <div className="max-h-[300px] space-y-1 overflow-y-auto pr-1">
            {filteredCountries.map((c) => {
              const selected = draft.flagEnabled && draft.countryCode === c.code;
              const isFav = countryPrefs.favorites.includes(c.code);
              return (
                <div
                  key={c.code}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                    selected
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-white/10 bg-slate-950/60 hover:border-cyan-400/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectCountry(c.code)}
                    className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                  >
                    <img
                      src={getCountryFlagUrl(c.code)}
                      alt={c.name}
                      loading="lazy"
                      className="h-5 w-7 shrink-0 rounded-sm object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-white">{c.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {c.code} · {c.continent}
                        {c.nonRectangular ? ' · Non-rectangular silhouette preserved' : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Favorite ${c.name}`}
                    onClick={() =>
                      updateCountryPrefs((p) => ({
                        ...p,
                        favorites: isFav
                          ? p.favorites.filter((x) => x !== c.code)
                          : [c.code, ...p.favorites].slice(0, 12),
                      }))
                    }
                    className="p-1 text-slate-400 hover:text-amber-300"
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTab === 'decals') {
      return (
        <div className="space-y-3 text-xs">
          <div>
            <div className="mb-1.5 font-bold text-cyan-300 uppercase">Flag Position Anchor</div>
            <select
              value={draft.flagPosition}
              onChange={(e) =>
                commitChange((p) => ({ ...p, flagPosition: e.target.value as FlagPositionId }))
              }
              className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {FLAG_POSITIONS.map((pos) => (
                <option key={pos.id} value={pos.id}>
                  {pos.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 font-bold text-slate-300">Flag Variant</div>
            <div className="flex flex-wrap gap-1.5">
              {FLAG_VARIANTS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => commitChange((p) => ({ ...p, flagVariant: v.id }))}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    draft.flagVariant === v.id
                      ? 'border-amber-400 bg-amber-400/15 text-white'
                      : 'border-white/10 bg-slate-950 text-slate-300'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-3">
            {[
              { label: 'Scale', key: 'flagScale' as const, min: 0.5, max: 1.8, step: 0.05 },
              { label: 'Horizontal Offset', key: 'flagOffsetX' as const, min: -0.5, max: 0.5, step: 0.02 },
              { label: 'Vertical Offset', key: 'flagOffsetY' as const, min: -0.5, max: 0.5, step: 0.02 },
              { label: 'Rotation (°)', key: 'flagRotationDeg' as const, min: -45, max: 45, step: 1 },
              { label: 'Opacity', key: 'flagOpacity' as const, min: 0.2, max: 1.0, step: 0.05 },
            ].map((s) => (
              <label key={s.key} className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{s.label}</span>
                  <span className="font-mono text-cyan-300">{draft[s.key]}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={draft[s.key]}
                  onChange={(e) =>
                    commitChange((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-cyan-400"
                />
              </label>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
              {[
                { label: 'Show Flag', key: 'flagEnabled' as const },
                { label: 'Symmetrical', key: 'flagSymmetry' as const },
                { label: 'Flag Border', key: 'flagBorder' as const },
                { label: 'Country Name', key: 'showCountryName' as const },
                { label: 'Country Code', key: 'showCountryCode' as const },
                { label: 'Squadron Emblem', key: 'showEmblem' as const },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft[t.key]}
                    onChange={(e) => commitChange((p) => ({ ...p, [t.key]: e.target.checked }))}
                    className="accent-amber-400"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                commitChange((p) => ({
                  ...p,
                  flagPosition: 'dual-tail',
                  flagScale: 1.0,
                  flagOffsetX: 0,
                  flagOffsetY: 0,
                  flagRotationDeg: 0,
                  flagOpacity: 1.0,
                }))
              }
              className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 py-1.5 text-[11px] font-bold text-slate-200"
            >
              Reset Decal Placement
            </button>
          </div>
        </div>
      );
    }

    if (activeTab === 'markings') {
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Pilot Callsign</span>
              <input
                type="text"
                maxLength={16}
                value={draft.pilotName}
                onChange={(e) => commitChange((p) => ({ ...p, pilotName: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs font-bold text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Tail Number</span>
              <input
                type="text"
                maxLength={10}
                value={draft.tailNumber}
                onChange={(e) => commitChange((p) => ({ ...p, tailNumber: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs font-bold font-mono text-amber-300"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Squadron</span>
              <input
                type="text"
                maxLength={14}
                value={draft.squadron}
                onChange={(e) => commitChange((p) => ({ ...p, squadron: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Sanskrit Designation</span>
              <select
                value={draft.sanskritName}
                onChange={(e) => commitChange((p) => ({ ...p, sanskritName: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-2 py-2 text-xs text-white"
              >
                {SANSKRIT_AIRCRAFT_NAMES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-3">
            <label className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Show Tail Number &amp; Pilot Text</span>
              <input
                type="checkbox"
                checked={draft.showMarkings}
                onChange={(e) => commitChange((p) => ({ ...p, showMarkings: e.target.checked }))}
                className="accent-cyan-400"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">Font (English &amp; Devanagari)</span>
              <select
                value={draft.fontFamily}
                onChange={(e) =>
                  commitChange((p) => ({ ...p, fontFamily: e.target.value as MarkingFontId }))
                }
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Rajdhani">Rajdhani (Aerospace)</option>
                <option value="Orbitron">Orbitron (HUD Geometric)</option>
                <option value="Noto Sans Devanagari">Noto Sans Devanagari (देवनागरी)</option>
                <option value="monospace">Military Stencil Mono</option>
              </select>
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-300">Text Size</span>
                <span className="font-mono text-cyan-300">{draft.fontSize.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.05}
                value={draft.fontSize}
                onChange={(e) => commitChange((p) => ({ ...p, fontSize: Number(e.target.value) }))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name..."
            className="flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => void saveCustomLiveryPreset(presetName, draft)}
            className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 font-bold text-slate-950"
          >
            <Save className="h-3.5 w-3.5" /> Save
          </button>
        </div>

        <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
          {savedCustomLiveries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-slate-400">
              No custom presets saved yet. Save your active build above.
            </div>
          ) : (
            savedCustomLiveries.map((item) => (
              <div
                key={item.liveryId}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/70 p-2.5"
              >
                <button
                  type="button"
                  onClick={() => commitChange(() => structuredClone(item.config))}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="font-bold text-white truncate">{item.name}</div>
                  <div className="text-[10px] text-slate-400">
                    {item.config.countryName || 'No Flag'} · {item.config.tailNumber}
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Duplicate"
                    onClick={() => void saveCustomLiveryPreset(`${item.name} Copy`, item.config)}
                    className="p-1.5 text-slate-400 hover:text-cyan-300"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  {confirmDeleteId === item.liveryId ? (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteCustomLiveryPreset(item.liveryId);
                        setConfirmDeleteId(null);
                      }}
                      className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.liveryId)}
                      className="p-1.5 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const json = LiveryManager.exportJson(draft);
                setImportText(json);
                void navigator.clipboard?.writeText(json);
                pushNotification({
                  title: 'Livery JSON Exported',
                  message: 'Configuration JSON placed in editor & clipboard.',
                  type: 'info',
                });
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-1.5 font-bold"
            >
              <Download className="h-3.5 w-3.5 text-cyan-300" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                const parsed = LiveryManager.importJson(
                  importText,
                  draft.aircraftId,
                  draft.aircraftName,
                  profile.callsign,
                );
                if (parsed) commitChange(() => parsed);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-1.5 font-bold"
            >
              <Upload className="h-3.5 w-3.5 text-amber-300" /> Import JSON
            </button>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported livery JSON here..."
            rows={3}
            className="w-full rounded-lg border border-white/10 bg-slate-900 p-2 font-mono text-[10px] text-slate-300"
          />
        </div>
      </div>
    );
  };

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white flex flex-col">
      <TopNavBar />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 px-3 py-3 sm:px-5">
        {/* Top Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#071321]/85 px-4 py-2.5">
          <div>
            <div className="text-[10px] font-bold tracking-[0.2em] text-cyan-300 uppercase">
              Hangar → Aircraft → Customize · {cloudSync.toUpperCase()}
            </div>
            <h1 className="font-heading text-lg font-black text-white">
              {draft.aircraftName} · {draft.sanskritName}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/aircraft')}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold hover:border-cyan-400"
            >
              <Plane className="mr-1.5 inline h-3.5 w-3.5 text-cyan-300" /> Change Aircraft
            </button>
            <button
              type="button"
              onClick={() => void handleApplyAndSave(false)}
              className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              <Check className="mr-1 inline h-3.5 w-3.5" /> Apply &amp; Save
            </button>
            <button
              type="button"
              onClick={() => void handleApplyAndSave(true)}
              className="ny-btn-gold rounded-xl px-4 py-2 text-xs font-black tracking-wide"
            >
              <Play className="mr-1 inline h-3.5 w-3.5 fill-current" /> Test Flight
            </button>
          </div>
        </div>

        {/* Desktop 3-Column / Mobile Stacked Configurator */}
        <div className="grid flex-1 gap-3 lg:grid-cols-12">
          {/* Left Category Sidebar (Horizontal Scroll on Mobile) */}
          <aside className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#071321]/75 p-2 lg:col-span-2 lg:flex-col">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileSheetOpen(true);
                  }}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-amber-500/25 to-cyan-500/15 text-amber-200 border border-amber-400/40'
                      : 'text-slate-300 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-amber-300' : 'text-cyan-300'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Center 3D Aircraft Hangar Stage */}
          <section className="ny-panel-metallic relative min-h-[260px] sm:min-h-[380px] lg:min-h-[460px] overflow-hidden rounded-2xl lg:col-span-6 flex flex-col">
            <div className="relative flex-1">
              <JetPreviewCanvas
                aircraftId={displayedConfig.aircraftId}
                liveryId={displayedConfig.skinId}
                customization={displayedConfig}
                interactive
                backdropMode="hangar"
                hangarLighting={hangarLighting}
                cameraPreset={cameraPreset}
                autoRotate={autoRotate}
                showLandingGear={showGear}
                openCanopy={openCanopy}
                enginePreview={enginePreview}
                resetSignal={resetSignal}
                onFallbackNotice={setFallbackNotice}
              />

              {fallbackNotice && (
                <div className="pointer-events-none absolute bottom-3 left-3 max-w-sm rounded-xl border border-amber-400/50 bg-[#071321]/90 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                  {fallbackNotice}
                </div>
              )}

              {/* Top-left Active Flag & Tail Summary */}
              <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#040810]/80 px-3 py-2 backdrop-blur-md">
                {displayedConfig.flagEnabled && displayedConfig.countryCode && (
                  <img
                    src={getCountryFlagUrl(displayedConfig.countryCode)}
                    alt={displayedConfig.countryName}
                    className="h-5 w-7 rounded-sm object-contain"
                  />
                )}
                <div className="text-[11px]">
                  <div className="font-bold text-white">
                    {displayedConfig.tailNumber} · {displayedConfig.pilotName}
                  </div>
                  <div className="text-[10px] text-amber-300">
                    {displayedConfig.countryName || 'No Flag'} · {MATERIAL_FINISH_PROPS[displayedConfig.finish].label}
                  </div>
                </div>
              </div>

              {/* Studio Camera & Hangar Lighting Quick Strip */}
              <div className="absolute right-3 top-3 flex flex-wrap justify-end gap-1.5">
                {(['sunrise', 'rainlit', 'studio'] as HangarLightingPreset[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHangarLighting(m)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold uppercase backdrop-blur-md ${
                      hangarLighting === m
                        ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                        : 'border-white/15 bg-slate-950/75 text-slate-300'
                    }`}
                  >
                    <Sun className="mr-1 inline h-3 w-3" />
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom Studio Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#050f1c]/90 px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1">
                {(['hero', 'tail', 'cockpit', 'top', 'side', 'gear'] as HangarCameraPreset[]).map((cp) => (
                  <button
                    key={cp}
                    type="button"
                    onClick={() => setCameraPreset(cp)}
                    className={`rounded-md px-2 py-1 font-bold uppercase ${
                      cameraPreset === cp ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Camera className="mr-1 inline h-3 w-3" />
                    {cp}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`rounded-lg border px-2 py-1 font-bold ${
                    autoRotate ? 'border-cyan-400/50 text-cyan-200' : 'border-white/15 text-slate-400'
                  }`}
                >
                  Rotate
                </button>
                <button
                  type="button"
                  onClick={() => setShowGear((v) => !v)}
                  className={`rounded-lg border px-2 py-1 font-bold ${
                    showGear ? 'border-emerald-400/50 text-emerald-200' : 'border-white/15 text-slate-400'
                  }`}
                >
                  Gear
                </button>
                <button
                  type="button"
                  onClick={() => setOpenCanopy((v) => !v)}
                  className={`rounded-lg border px-2 py-1 font-bold ${
                    openCanopy ? 'border-amber-400/50 text-amber-200' : 'border-white/15 text-slate-400'
                  }`}
                >
                  Canopy
                </button>
                <button
                  type="button"
                  onClick={() => setEnginePreview((v) => !v)}
                  className={`rounded-lg border px-2 py-1 font-bold ${
                    enginePreview ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/15 text-slate-400'
                  }`}
                >
                  Engines
                </button>
                <button
                  type="button"
                  onClick={() => setBeforeAfter((v) => !v)}
                  className={`rounded-lg border px-2 py-1 font-bold ${
                    beforeAfter ? 'border-amber-400 text-amber-200' : 'border-white/15 text-slate-300'
                  }`}
                >
                  <Eye className="mr-1 inline h-3 w-3" />
                  {beforeAfter ? 'Before' : 'After'}
                </button>
                <button
                  type="button"
                  aria-label="Undo"
                  onClick={handleUndo}
                  disabled={!historyRef.current.canUndo()}
                  className="rounded-lg border border-white/15 p-1 text-slate-300 disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Redo"
                  onClick={handleRedo}
                  disabled={!historyRef.current.canRedo()}
                  className="rounded-lg border border-white/15 p-1 text-slate-300 disabled:opacity-40"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Reset Camera"
                  onClick={() => setResetSignal((s) => s + 1)}
                  className="rounded-lg border border-white/15 p-1 text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* Right Customization Inspector (Collapsible Bottom Sheet on Mobile, Scrollable on Desktop) */}
          <aside className="rounded-2xl border border-white/10 bg-[#071321]/85 p-3.5 lg:col-span-4 lg:max-h-[calc(100dvh-180px)] flex flex-col justify-between overflow-hidden">
            <div className="flex-1 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => setMobileSheetOpen((v) => !v)}
                className="mb-2 flex w-full items-center justify-between lg:hidden text-xs font-bold text-amber-300"
              >
                <span>Customization Settings ({activeTab.toUpperCase()})</span>
                {mobileSheetOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
              </button>
              <div className={mobileSheetOpen ? 'block' : 'hidden lg:block'}>
                {renderPanelContent()}
              </div>
            </div>

            <div className="mt-3 shrink-0 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-bold text-slate-300 hover:border-amber-400"
              >
                Restore Defaults
              </button>
              <button
                type="button"
                onClick={() => void handleApplyAndSave(false)}
                className="ny-btn-gold rounded-xl px-4 py-2 text-xs font-black"
              >
                Apply Customization
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
