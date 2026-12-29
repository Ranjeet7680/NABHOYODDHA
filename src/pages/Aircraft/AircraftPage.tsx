import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  GitCompare,
  Paintbrush,
  Play,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  AIRCRAFT_BY_ID,
  AIRCRAFT_COLLECTIONS,
  WORLD_AIRCRAFT,
  type AircraftCategoryId,
} from '../../game/aircraft/AircraftRegistry';
import { getCountryFlagUrl } from '../../game/customization/CountryRegistry';
import { useGameStore } from '../../store/useGameStore';

const CATEGORIES: Array<{ id: 'all' | AircraftCategoryId | 'favorites' | 'customized'; label: string }> = [
  { id: 'all', label: 'All (38)' },
  { id: 'fighter', label: 'Fighter' },
  { id: 'stealth', label: 'Stealth' },
  { id: 'flying-wing', label: 'Flying Wing' },
  { id: 'commercial', label: 'Commercial' },
  { id: 'cargo', label: 'Cargo' },
  { id: 'business', label: 'Business' },
  { id: 'trainer', label: 'Trainer' },
  { id: 'aerobatic', label: 'Aerobatic' },
  { id: 'experimental', label: 'Experimental' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'customized', label: 'Customized' },
];

export const AircraftPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    aircraftConfigs,
    setSelectedAircraft,
    saveAircraftCustomization,
    activeAircraftConfig,
    pushNotification,
  } = useGameStore();

  const [inspectedId, setInspectedId] = useState<string>(profile.selectedAircraft || 'vayu-mk1');
  const [collectionFilter, setCollectionFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [resetSignal, setResetSignal] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>(['vayu-mk1', 'garuda-gold', 'f22-inspired']);
  const [showCompare, setShowCompare] = useState(false);

  const inspectedSpec = AIRCRAFT_BY_ID[inspectedId] ?? WORLD_AIRCRAFT[0];
  const inspectedCustom = aircraftConfigs[inspectedSpec.id];

  const filteredAircraft = useMemo(() => {
    const q = search.trim().toLowerCase();
    return WORLD_AIRCRAFT.filter((a) => {
      if (collectionFilter !== 'All' && a.collection !== collectionFilter) return false;
      if (categoryFilter === 'favorites') {
        if (!aircraftConfigs[a.id]?.favorite) return false;
      } else if (categoryFilter === 'customized') {
        if (!aircraftConfigs[a.id]) return false;
      } else if (categoryFilter !== 'all' && a.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.originName.toLowerCase().includes(q) ||
        a.studio.toLowerCase().includes(q)
      );
    });
  }, [collectionFilter, categoryFilter, search, aircraftConfigs]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleEquipAircraft = (andCustomize = false, andFly = false) => {
    setSelectedAircraft(inspectedSpec.id, inspectedSpec.name);
    pushNotification({
      title: 'Aircraft Equipped',
      message: `${inspectedSpec.name} (${inspectedSpec.code}) ready in hangar.`,
      type: 'success',
    });
    if (andCustomize) navigate('/customize');
    else if (andFly) navigate('/play?mode=free-flight');
  };

  const toggleFav = (id: string) => {
    const spec = AIRCRAFT_BY_ID[id];
    if (!spec) return;
    const base = aircraftConfigs[id] ?? {
      ...activeAircraftConfig,
      aircraftId: spec.id,
      aircraftName: spec.name,
      skinId: spec.defaultSkinId,
      favorite: false,
    };
    void saveAircraftCustomization({ ...base, favorite: !base.favorite }, true);
  };

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#071321]/85 px-5 py-3.5">
          <div>
            <div className="text-[11px] font-bold tracking-[0.22em] text-cyan-300 uppercase">
              SKYROOT INTERNATIONAL FLEET REGISTRY · {WORLD_AIRCRAFT.length} AIRFRAMES
            </div>
            <h1 className="font-heading text-2xl font-black text-white">
              WORLD AIRCRAFT COLLECTION
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search aircraft, country, code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-56 sm:w-64 rounded-xl border border-white/15 bg-slate-950/80 py-2 pl-9 pr-3 text-xs text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                showCompare
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:border-cyan-400'
              }`}
            >
              <GitCompare className="h-4 w-4 text-amber-300" /> Compare ({compareIds.length}/3)
            </button>
          </div>
        </div>

        {/* Side-by-Side 3-Aircraft Comparison Drawer */}
        {showCompare && (
          <section className="rounded-2xl border border-amber-400/35 bg-[#071321]/90 p-4 overflow-x-auto">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-heading text-sm font-bold text-amber-300">
                AIRCRAFT PERFORMANCE COMPARISON (CONFIGURED GAMEPLAY SPECS)
              </span>
              <span className="text-[11px] text-slate-400">
                Design origin and custom flag choice remain independent.
              </span>
            </div>
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2">Specification</th>
                  {compareIds.map((cid) => {
                    const c = AIRCRAFT_BY_ID[cid];
                    return (
                      <th key={cid} className="py-2 text-white font-bold">
                        {c?.name} ({c?.code})
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {[
                  { label: 'Design Origin', fn: (a: typeof WORLD_AIRCRAFT[0]) => a.originName },
                  { label: 'Class', fn: (a: typeof WORLD_AIRCRAFT[0]) => a.category.toUpperCase() },
                  { label: 'Top Speed', fn: (a: typeof WORLD_AIRCRAFT[0]) => `${a.maxSpeedKmh} km/h` },
                  { label: 'Ceiling', fn: (a: typeof WORLD_AIRCRAFT[0]) => `${a.ceilingM} m MSL` },
                  { label: 'Climb Rate', fn: (a: typeof WORLD_AIRCRAFT[0]) => `${a.climbRateMs} m/s` },
                  { label: 'Handling', fn: (a: typeof WORLD_AIRCRAFT[0]) => `${a.handlingRating} / 100` },
                  { label: 'Stability', fn: (a: typeof WORLD_AIRCRAFT[0]) => `${a.stabilityRating} / 100` },
                  { label: 'Afterburner', fn: (a: typeof WORLD_AIRCRAFT[0]) => (a.hasAfterburner ? 'Equipped' : 'High-Bypass Turbofan') },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-1.5 text-slate-400">{row.label}</td>
                    {compareIds.map((cid) => {
                      const c = AIRCRAFT_BY_ID[cid];
                      return (
                        <td key={cid} className="py-1.5 font-mono text-cyan-200">
                          {c ? row.fn(c) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Inspector + Collection Grid */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Live 3D Inspector */}
          <div className="lg:col-span-5 space-y-3">
            <div className="ny-panel-metallic relative h-[320px] sm:h-[380px] overflow-hidden rounded-2xl">
              <JetPreviewCanvas
                aircraftId={inspectedSpec.id}
                liveryId={inspectedCustom?.skinId ?? inspectedSpec.defaultSkinId}
                customization={inspectedCustom}
                interactive
                resetSignal={resetSignal}
              />
              <div className="absolute left-3 top-3 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5 text-xs">
                <img
                  src={getCountryFlagUrl(inspectedSpec.originCode)}
                  alt={inspectedSpec.originName}
                  className="h-4 w-6 rounded-sm object-contain"
                />
                <div>
                  <div className="font-bold text-amber-300">
                    {inspectedSpec.code} · {inspectedSpec.originName}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {inspectedSpec.studio}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetSignal((s) => s + 1)}
                className="absolute right-3 top-3 flex min-h-[38px] items-center gap-1 rounded-xl border border-white/20 bg-slate-950/80 px-2.5 text-xs font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5 text-cyan-300" />
              </button>
            </div>

            <div className="ny-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
                    {inspectedSpec.category} · {inspectedSpec.engineCount}× Engine{inspectedSpec.engineCount > 1 ? 's' : ''}
                    {inspectedSpec.isFictional ? ' · FICTIONAL DESIGN' : ''}
                  </div>
                  <h2 className="font-heading text-xl font-black text-white">{inspectedSpec.name}</h2>
                </div>
                {!inspectedSpec.hasVerticalTail && (
                  <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200">
                    TAILLESS WING
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{inspectedSpec.description}</p>

              <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                  <div className="text-slate-400">Speed</div>
                  <div className="font-bold text-amber-300">{inspectedSpec.maxSpeedKmh}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                  <div className="text-slate-400">Handling</div>
                  <div className="font-bold text-emerald-300">{inspectedSpec.handlingRating}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                  <div className="text-slate-400">Stability</div>
                  <div className="font-bold text-cyan-300">{inspectedSpec.stabilityRating}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2">
                  <div className="text-slate-400">Ceiling</div>
                  <div className="font-bold text-white">{inspectedSpec.ceilingM}m</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleEquipAircraft(false, false)}
                  className="ny-btn-gold flex min-h-[44px] items-center justify-center gap-1 rounded-xl text-xs font-black"
                >
                  <Check className="h-4 w-4" /> Select
                </button>
                <button
                  type="button"
                  onClick={() => handleEquipAircraft(true, false)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-cyan-400/45 bg-cyan-500/15 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Paintbrush className="h-3.5 w-3.5" /> Customize
                </button>
                <button
                  type="button"
                  onClick={() => handleEquipAircraft(false, true)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-emerald-400/45 bg-emerald-500/15 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Test Flight
                </button>
              </div>
            </div>
          </div>

          {/* Right Filterable 38-Aircraft Fleet Grid */}
          <div className="lg:col-span-7 space-y-3">
            {/* Country Collection Strip */}
            <div className="flex flex-wrap gap-1.5">
              {['All', ...AIRCRAFT_COLLECTIONS].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setCollectionFilter(col)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                    collectionFilter === col
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-white/10 bg-slate-950/70 text-slate-300'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>

            {/* Class Strip */}
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase ${
                    categoryFilter === cat.id
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/10 bg-slate-950/50 text-slate-400'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Cards Grid */}
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredAircraft.map((a) => {
                const isInspected = a.id === inspectedId;
                const isEquipped = a.id === profile.selectedAircraft;
                const isFav = Boolean(aircraftConfigs[a.id]?.favorite);
                const inCompare = compareIds.includes(a.id);

                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-3 transition ${
                      isInspected
                        ? 'border-amber-400 bg-amber-400/12'
                        : 'border-white/10 bg-[#071321]/75 hover:border-cyan-400/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectedId(a.id)}
                        className="flex flex-1 items-center gap-2 text-left min-w-0"
                      >
                        <img
                          src={getCountryFlagUrl(a.originCode)}
                          alt={a.originName}
                          className="h-4 w-6 shrink-0 rounded-sm object-contain"
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-cyan-300">
                            {a.code} · {a.category.toUpperCase()}
                          </div>
                          <div className="font-heading text-xs font-black text-white truncate">
                            {a.name}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFav(a.id)}
                        aria-label={`Favorite ${a.name}`}
                        className="p-1 text-slate-400 hover:text-amber-300"
                      >
                        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{a.originName} · {a.engineCount}E</span>
                      <span className="font-mono text-amber-300">{a.maxSpeedKmh} km/h</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectedId(a.id)}
                        className="flex-1 rounded-lg border border-white/15 bg-white/5 py-1 text-[10px] font-bold hover:border-cyan-400"
                      >
                        {isEquipped ? 'Equipped ✓' : 'Inspect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(a.id)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          inCompare ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/15 text-slate-400'
                        }`}
                      >
                        {inCompare ? 'Compared' : '+Cmp'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
