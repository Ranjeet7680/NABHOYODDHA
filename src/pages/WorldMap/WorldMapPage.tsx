import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Anchor,
  Building2,
  Compass,
  Crosshair,
  Diamond,
  Droplets,
  FolderOpen,
  Grid,
  Layers,
  Maximize2,
  Minimize2,
  Mountain,
  Navigation,
  Plane,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Route,
  Save,
  Search,
  Ship,
  Swords,
  Tag,
  Trash2,
  Trees,
  Warehouse,
  Waypoints,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  BIOMES,
  EXPANDED_WORLD_SIZE_KM,
  EXPANDED_WORLD_SIZE_M,
  ROUTES,
  WAYPOINT_BY_ID,
  WAYPOINTS,
  WORLD_OFFSET_KM,
  WORLD_OFFSET_M,
  WORLD_ROADS,
  type CustomFlightRoute,
  type MarkerCategory,
  type RouteId,
  type WaypointDef,
} from '../../data/worldData';
import { useGameStore } from '../../store/useGameStore';
import { distanceToRiver, RIVER_POINTS, sampleTerrainHeight } from '../../world/TerrainHeight';

type MapDisplayMode =
  | 'satellite'
  | 'terrain'
  | 'topographic'
  | 'navigation'
  | 'mission'
  | 'weather'
  | '3d';

type TopTab = 'world-map' | 'missions' | 'weather' | 'routes';

const DISPLAY_MODES: { id: MapDisplayMode; label: string }[] = [
  { id: 'satellite', label: 'Satellite' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'topographic', label: 'Topographic' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'mission', label: 'Mission' },
  { id: 'weather', label: 'Weather' },
  { id: '3d', label: '3D View' },
];

const CATEGORY_OPTIONS: { id: MarkerCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All (36)' },
  { id: 'city', label: 'नगरम् · Cities' },
  { id: 'airport', label: 'विमानपत्तनम् · Airports' },
  { id: 'airbase', label: 'Airbases' },
  { id: 'harbor', label: 'Harbors' },
  { id: 'carrier', label: 'Carriers' },
  { id: 'mountain', label: 'पर्वतः · Mountains' },
  { id: 'forest', label: 'वनम् · Forests' },
  { id: 'bridge', label: 'सेतुः · Bridges' },
  { id: 'waterfall', label: 'Waterfalls' },
  { id: 'mission', label: 'Missions' },
  { id: 'tdm-arena', label: 'TDM Arenas' },
];

function worldToPercent(x: number, z: number): { left: number; top: number } {
  return {
    left: ((x + WORLD_OFFSET_M) / EXPANDED_WORLD_SIZE_M) * 100,
    top: ((z + WORLD_OFFSET_M) / EXPANDED_WORLD_SIZE_M) * 100,
  };
}

function bakeExpandedWorldMap(mode: MapDisplayMode): string {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  const step = EXPANDED_WORLD_SIZE_M / (size - 1);

  for (let j = 0; j < size; j += 1) {
    const z = -WORLD_OFFSET_M + j * step;
    for (let i = 0; i < size; i += 1) {
      const x = -WORLD_OFFSET_M + i * step;
      const h = sampleTerrainHeight(x, z, true);
      const hx = sampleTerrainHeight(x + 260, z, true) - sampleTerrainHeight(x - 260, z, true);
      const hz = sampleTerrainHeight(x, z + 260, true) - sampleTerrainHeight(x, z - 260, true);
      const shade = Math.max(0.58, Math.min(1.25, 0.94 - (hx + hz) * 0.00055));
      const dr = distanceToRiver(x, z);
      const idx = (j * size + i) * 4;

      let r = 8;
      let g = 32;
      let b = 56;

      if (mode === 'navigation') {
        if (h < 0) {
          r = 6; g = 18; b = 34;
        } else {
          r = 12; g = 34; b = 52;
        }
      } else if (h < -16) {
        r = 7; g = 31; b = 54;
      } else if (h < 0) {
        const shallow = Math.max(0, Math.min(1, (h + 16) / 16));
        r = 12 + shallow * 16;
        g = 64 + shallow * 72;
        b = 96 + shallow * 48;
      } else if (dr < 420 && h < 220) {
        r = 36; g = 152; b = 172;
      } else if (x < 0 && z < 32000) {
        // Maru Bhoomi desert & sandstone
        r = 186; g = 140; b = 88;
      } else if (h < 18) {
        r = 194; g = 172; b = 126;
      } else if (h < 240) {
        r = mode === 'terrain' ? 54 : 38;
        g = mode === 'terrain' ? 116 : 92;
        b = mode === 'terrain' ? 68 : 54;
      } else if (h < 820) {
        r = 88; g = 98; b = 90;
      } else {
        r = 216; g = 228; b = 242;
      }

      // Topographic contour lines every 120 m
      if (mode === 'topographic' && h > 0) {
        const mod = h % 120;
        if (mod < 16) {
          r *= 0.65;
          g *= 0.72;
          b *= 0.75;
        }
      }

      // Weather tint overlay
      if (mode === 'weather') {
        if (z < 6000) {
          r = r * 0.7 + 180 * 0.3;
          g = g * 0.7 + 210 * 0.3;
          b = b * 0.7 + 245 * 0.3;
        } else if (x > 36000 && z > 24000) {
          r = r * 0.75 + 56 * 0.25;
          g = g * 0.75 + 189 * 0.25;
          b = b * 0.75 + 248 * 0.25;
        }
      }

      img.data[idx] = Math.min(255, Math.max(0, Math.round(r * shade)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g * shade)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b * shade)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function MarkerIcon({ category, className }: { category?: MarkerCategory; className?: string }) {
  const cls = className ?? 'h-3.5 w-3.5';
  switch (category) {
    case 'city':
      return <Building2 className={cls} />;
    case 'airport':
      return <Plane className={cls} />;
    case 'airbase':
      return <Warehouse className={cls} />;
    case 'harbor':
      return <Anchor className={cls} />;
    case 'carrier':
      return <Ship className={cls} />;
    case 'mountain':
      return <Mountain className={cls} />;
    case 'forest':
      return <Trees className={cls} />;
    case 'bridge':
      return <Waypoints className={cls} />;
    case 'waterfall':
      return <Droplets className={cls} />;
    case 'tdm-arena':
      return <Swords className={cls} />;
    default:
      return <Diamond className={cls} />;
  }
}

export const WorldMapPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    setSelectedMission,
    discoveredWaypoints,
    departureWaypoint,
    customRouteWaypoints,
    savedCustomRoutes,
    setCustomRouteWaypoints,
    saveCustomRoute,
    deleteCustomRoute,
    clearCustomRoute,
  } = useGameStore();

  const [topTab, setTopTab] = useState<TopTab>('world-map');
  const [displayMode, setDisplayMode] = useState<MapDisplayMode>('satellite');
  const [zoom, setZoom] = useState(1.15);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MarkerCategory | 'all'>('all');
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showRivers, setShowRivers] = useState(true);

  const [selectedWp, setSelectedWp] = useState<WaypointDef>(WAYPOINT_BY_ID[departureWaypoint] ?? WAYPOINTS[0]);
  const [previewRouteId, setPreviewRouteId] = useState<RouteId>('first-circuit');
  const [routeNameInput, setRouteNameInput] = useState('Custom Sortie');
  const [cursorCoords, setCursorCoords] = useState({ xKm: WAYPOINTS[0].xKm, zKm: WAYPOINTS[0].zKm });

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const mapUrl = useMemo(() => bakeExpandedWorldMap(displayMode), [displayMode]);

  const filteredWaypoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WAYPOINTS.filter((w) => {
      if (categoryFilter !== 'all' && w.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.sanskritName?.toLowerCase().includes(q) ?? false) ||
        (w.biome?.toLowerCase().includes(q) ?? false) ||
        w.feature.toLowerCase().includes(q) ||
        w.id.includes(q)
      );
    });
  }, [searchQuery, categoryFilter]);

  const playerWp = WAYPOINT_BY_ID[departureWaypoint] ?? WAYPOINTS[0];
  const distFromPlayerKm = Math.hypot(selectedWp.xKm - playerWp.xKm, selectedWp.zKm - playerWp.zKm);
  const elevM = Math.round(Math.max(0, sampleTerrainHeight(selectedWp.x, selectedWp.z, true)));
  const selectedBiome = BIOMES.find((b) => b.id === selectedWp.biome) ?? BIOMES[3];

  const activeRouteIds =
    customRouteWaypoints.length > 0
      ? customRouteWaypoints
      : (ROUTES.find((r) => r.id === previewRouteId) ?? ROUTES[0]).waypointIds;

  const activeRouteColor =
    customRouteWaypoints.length > 0
      ? '#55E6FF'
      : (ROUTES.find((r) => r.id === previewRouteId) ?? ROUTES[0]).color;

  const routeDistanceKm = useMemo(() => {
    let total = 0;
    for (let i = 0; i < activeRouteIds.length - 1; i += 1) {
      const a = WAYPOINT_BY_ID[activeRouteIds[i]];
      const b = WAYPOINT_BY_ID[activeRouteIds[i + 1]];
      if (a && b) total += Math.hypot(b.xKm - a.xKm, b.zKm - a.zKm);
    }
    return total;
  }, [activeRouteIds]);

  const estDurationMin = Math.max(1, Math.round((routeDistanceKm / 920) * 60));

  const activePolyline = activeRouteIds
    .map((id) => WAYPOINT_BY_ID[id])
    .filter(Boolean)
    .map((w) => {
      const p = worldToPercent(w.x, w.z);
      return `${p.left.toFixed(2)},${p.top.toFixed(2)}`;
    })
    .join(' ');

  const riverPolyline = RIVER_POINTS.map(([rx, rz]) => {
    const p = worldToPercent(rx, rz);
    return `${p.left.toFixed(2)},${p.top.toFixed(2)}`;
  }).join(' ');

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void mapContainerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const centerOnWaypoint = (w: WaypointDef) => {
    const p = worldToPercent(w.x, w.z);
    setZoom(2.1);
    setPan({
      x: (50 - p.left) * 4.5,
      y: (50 - p.top) * 4.5,
    });
  };

  const handleAddToRoute = (wpId: string) => {
    const base = customRouteWaypoints.length > 0 ? customRouteWaypoints : [departureWaypoint];
    if (base[base.length - 1] === wpId) return;
    setCustomRouteWaypoints([...base, wpId]);
  };

  const handleSaveRoute = () => {
    if (customRouteWaypoints.length < 2) return;
    const newRoute: CustomFlightRoute = {
      id: `route-${Date.now()}`,
      name: routeNameInput.trim() || `Sortie ${savedCustomRoutes.length + 1}`,
      color: '#55E6FF',
      waypointIds: customRouteWaypoints,
      departureId: customRouteWaypoints[0],
      arrivalId: customRouteWaypoints[customRouteWaypoints.length - 1],
      distanceKm: Number(routeDistanceKm.toFixed(1)),
      createdAt: Date.now(),
    };
    saveCustomRoute(newRoute);
  };

  const handleStartFlight = () => {
    const depId = customRouteWaypoints[0] ?? selectedWp.id;
    setSelectedMission('free-flight', depId);
    navigate(`/play?mode=free-flight&wp=${depId}`);
  };

  return (
    <div className="scrollable-page flex min-h-[100dvh] flex-col bg-[#040810] text-white">
      <TopNavBar />

      {/* Top Navigation Tabs + Display Modes */}
      <div className="border-b border-white/10 bg-[#071321]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[10px] font-bold tracking-[0.22em] text-amber-400 uppercase">
                विश्वमानचित्रम् · {EXPANDED_WORLD_SIZE_KM} × {EXPANDED_WORLD_SIZE_KM} km Open World
              </div>
              <h1 className="font-heading text-lg font-black tracking-wider text-white sm:text-xl">
                NILA COAST WORLD MAP
              </h1>
            </div>

            <div className="hidden md:flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-1">
              {(
                [
                  ['world-map', 'WORLD MAP'],
                  ['missions', 'MISSIONS'],
                  ['weather', 'WEATHER'],
                  ['routes', 'ROUTES'],
                ] as [TopTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTopTab(id);
                    if (id === 'weather') setDisplayMode('weather');
                    if (id === 'missions') setDisplayMode('mission');
                    if (id === 'world-map') setDisplayMode('satellite');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-wider transition ${
                    topTab === id
                      ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DISPLAY_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDisplayMode(m.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  displayMode === m.id
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 3-Column Tactical Map Layout */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-4 p-3 sm:p-4 lg:grid-cols-12">
        {/* Left Sidebar: Search, Locations, Filters & Saved Routes */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#071321]/85 p-3.5 backdrop-blur-md lg:col-span-3 lg:max-h-[calc(100dvh-190px)] lg:overflow-y-auto">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-300" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 36 POIs, Sanskrit, biome..."
              className="w-full rounded-xl border border-white/15 bg-slate-950/80 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as MarkerCategory | 'all')}
            aria-label="Filter locations by category"
            className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-semibold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Layer Toggles */}
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setShowRoads((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold ${
                showRoads ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200' : 'border-white/10 text-slate-400'
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Roads & Rail
            </button>
            <button
              type="button"
              onClick={() => setShowRivers((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold ${
                showRivers ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200' : 'border-white/10 text-slate-400'
              }`}
            >
              <Droplets className="h-3.5 w-3.5" /> Rivers
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold ${
                showGrid ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200' : 'border-white/10 text-slate-400'
              }`}
            >
              <Grid className="h-3.5 w-3.5" /> Grid
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold ${
                showLabels ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200' : 'border-white/10 text-slate-400'
              }`}
            >
              <Tag className="h-3.5 w-3.5" /> Labels
            </button>
          </div>

          {/* 36 Locations List */}
          <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Points of Interest ({filteredWaypoints.length})
          </div>
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 min-h-[180px]">
            {filteredWaypoints.map((w) => {
              const isSel = selectedWp.id === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSelectedWp(w);
                    centerOnWaypoint(w);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                    isSel
                      ? 'border-amber-400 bg-amber-400/15 text-amber-100'
                      : 'border-white/10 bg-slate-950/50 text-slate-200 hover:border-cyan-400/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-cyan-300">
                      <MarkerIcon category={w.category} className="h-3.5 w-3.5" />
                    </span>
                    <div className="truncate">
                      <div className="font-bold truncate">{w.id} · {w.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {w.sanskritName ?? w.feature}
                      </div>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-[10px] font-semibold text-cyan-300">
                    {w.grid}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Saved Custom Routes */}
          {savedCustomRoutes.length > 0 && (
            <div className="border-t border-white/10 pt-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                <FolderOpen className="h-3.5 w-3.5" /> Saved Routes ({savedCustomRoutes.length})
              </div>
              <div className="space-y-1">
                {savedCustomRoutes.map((sr) => (
                  <div
                    key={sr.id}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setCustomRouteWaypoints(sr.waypointIds)}
                      className="truncate text-left font-semibold text-cyan-200 hover:text-white"
                    >
                      {sr.name} ({sr.distanceKm} km)
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomRoute(sr.id)}
                      aria-label={`Delete ${sr.name}`}
                      className="ml-2 text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Center: Interactive Satellite/Topographic Map */}
        <section
          ref={mapContainerRef}
          className="ny-panel-metallic relative min-h-[440px] lg:min-h-[600px] overflow-hidden rounded-2xl border border-cyan-400/25 lg:col-span-6"
        >
          {/* Map Controls Overlay */}
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5">
            <button type="button" onClick={() => setZoom((z) => Math.min(4.5, z + 0.4))} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Zoom In"><ZoomIn className="h-4 w-4" /></button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.85, z - 0.4))} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Zoom Out"><ZoomOut className="h-4 w-4" /></button>
            <button type="button" onClick={() => setRotation((r) => (r + 15) % 360)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Rotate Map"><RotateCw className="h-4 w-4" /></button>
            <button type="button" onClick={() => centerOnWaypoint(playerWp)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-amber-400" aria-label="Center on Aircraft"><Crosshair className="h-4 w-4 text-amber-300" /></button>
            <button type="button" onClick={toggleFullscreen} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Toggle Fullscreen">{isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
            <button type="button" onClick={() => { setZoom(1.15); setPan({ x: 0, y: 0 }); setRotation(0); }} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-amber-400" aria-label="Reset View"><RotateCcw className="h-4 w-4" /></button>
          </div>

          {/* Preset Route Quick Selector */}
          <div className="absolute left-3 top-3 z-20 flex flex-wrap gap-1.5">
            {ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  clearCustomRoute();
                  setPreviewRouteId(r.id);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md transition ${
                  customRouteWaypoints.length === 0 && previewRouteId === r.id
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-slate-950/75 text-slate-300 hover:border-cyan-400'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          <div
            className="relative h-full w-full cursor-grab active:cursor-grabbing touch-none"
            style={displayMode === '3d' ? { perspective: '900px' } : undefined}
            onWheel={(e) => setZoom((z) => Math.min(4.5, Math.max(0.85, z - e.deltaY * 0.0015)))}
            onPointerDown={(e) => {
              dragRef.current = { active: true, x: e.clientX - pan.x, y: e.clientY - pan.y };
            }}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const nz = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
              setCursorCoords({
                xKm: nx * EXPANDED_WORLD_SIZE_KM - WORLD_OFFSET_KM,
                zKm: nz * EXPANDED_WORLD_SIZE_KM - WORLD_OFFSET_KM,
              });
              if (!dragRef.current.active) return;
              setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
            }}
            onPointerUp={() => { dragRef.current.active = false; }}
          >
            <div
              className="relative h-full w-full transition-transform duration-100"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg) ${
                  displayMode === '3d' ? 'rotateX(34deg)' : ''
                }`,
              }}
            >
              <img
                src={mapUrl}
                alt="Nila Coast Satellite & Topographic Map"
                className="h-full w-full object-cover"
                draggable={false}
              />

              {/* Vector Overlay: Grid, Rivers, Roads, Railways & Animated Route */}
              <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
                {showGrid &&
                  Array.from({ length: 11 }, (_, idx) => idx + 1).map((i) => (
                    <React.Fragment key={i}>
                      <line x1={(i / 12) * 100} y1="0" x2={(i / 12) * 100} y2="100" stroke="rgba(85,230,255,0.14)" strokeWidth="0.18" strokeDasharray="0.8 0.8" />
                      <line x1="0" y1={(i / 12) * 100} x2="100" y2={(i / 12) * 100} stroke="rgba(85,230,255,0.14)" strokeWidth="0.18" strokeDasharray="0.8 0.8" />
                    </React.Fragment>
                  ))}

                {showRivers && (
                  <polyline
                    points={riverPolyline}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="0.55"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.85"
                  />
                )}

                {showRoads &&
                  WORLD_ROADS.map((road) => {
                    const pts = road.points
                      .map(([rx, rz]) => {
                        const p = worldToPercent(rx, rz);
                        return `${p.left.toFixed(2)},${p.top.toFixed(2)}`;
                      })
                      .join(' ');
                    return (
                      <polyline
                        key={road.id}
                        points={pts}
                        fill="none"
                        stroke={road.kind === 'railway' ? '#f59e0b' : '#cbd5e1'}
                        strokeWidth={road.kind === 'highway' ? '0.45' : '0.3'}
                        strokeDasharray={road.kind === 'railway' ? '0.9 0.7' : undefined}
                        opacity="0.72"
                      />
                    );
                  })}

                {activePolyline && (
                  <polyline
                    points={activePolyline}
                    fill="none"
                    stroke={activeRouteColor}
                    strokeWidth="0.75"
                    strokeDasharray="1.6 1.1"
                  />
                )}
              </svg>

              {/* 36 Named POI Markers */}
              {filteredWaypoints.map((w) => {
                const pos = worldToPercent(w.x, w.z);
                const isSel = selectedWp.id === w.id;
                const isInRoute = activeRouteIds.includes(w.id);
                const isDep = activeRouteIds[0] === w.id;
                const isArr = activeRouteIds.length > 1 && activeRouteIds[activeRouteIds.length - 1] === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedWp(w);
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold shadow transition ${
                      isSel
                        ? 'z-30 border-amber-300 bg-amber-400 text-slate-950 scale-115'
                        : isDep
                          ? 'z-20 border-emerald-300 bg-emerald-500 text-slate-950'
                          : isArr
                            ? 'z-20 border-rose-300 bg-rose-500 text-white'
                            : isInRoute
                              ? 'z-10 border-cyan-300 bg-cyan-500 text-slate-950'
                              : w.category === 'tdm-arena'
                                ? 'border-rose-400/70 bg-rose-950/90 text-rose-200 hover:border-amber-300'
                                : 'border-white/35 bg-slate-950/90 text-white hover:border-cyan-300'
                    }`}
                    style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                    title={`${w.name} (${w.sanskritName ?? ''})`}
                  >
                    <MarkerIcon category={w.category} className="h-2.5 w-2.5 shrink-0" />
                    {showLabels && <span className="hidden sm:inline whitespace-nowrap">{w.name}</span>}
                  </button>
                );
              })}

              {/* Animated Player Aircraft Icon */}
              {(() => {
                const pPos = worldToPercent(playerWp.x, playerWp.z);
                return (
                  <div
                    className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${pPos.left}%`, top: `${pPos.top}%` }}
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-full border border-cyan-300 bg-cyan-400/25 shadow-[0_0_16px_rgba(34,211,238,0.8)] animate-pulse">
                      <Navigation className="h-3.5 w-3.5 text-cyan-200" />
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </section>

        {/* Right Sidebar: Selected Location Info & Custom Flight Route Planner */}
        <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#071321]/85 p-4 backdrop-blur-md lg:col-span-3 lg:max-h-[calc(100dvh-190px)] lg:overflow-y-auto">
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-amber-400 uppercase">
                <span>{selectedBiome.name} · {selectedWp.category ?? 'waypoint'}</span>
                <span>{discoveredWaypoints.includes(selectedWp.id) ? 'DISCOVERED' : 'UNEXPLORED'}</span>
              </div>
              <h2 className="font-heading mt-1 text-xl font-black text-white">{selectedWp.name}</h2>
              {selectedWp.sanskritName && (
                <div className="text-xs font-semibold text-cyan-300">{selectedWp.sanskritName}</div>
              )}
              <p className="mt-1 text-xs text-slate-300">{selectedWp.feature}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Coordinates</div>
                <div className="mt-0.5 font-bold text-white tabular-nums">
                  {selectedWp.xKm.toFixed(1)}, {selectedWp.zKm.toFixed(1)} km
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Distance</div>
                <div className="mt-0.5 font-bold text-cyan-300 tabular-nums">{distFromPlayerKm.toFixed(1)} km</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Elevation</div>
                <div className="mt-0.5 font-bold text-amber-300 tabular-nums">{elevM} m MSL</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5">
                <div className="text-[10px] text-slate-400 uppercase">Weather</div>
                <div className="mt-0.5 font-bold text-emerald-300 capitalize">
                  {(selectedWp.weatherPreset ?? 'clear').replace('-', ' ')}
                </div>
              </div>
            </div>

            {/* Available Missions */}
            {selectedWp.availableMissions && selectedWp.availableMissions.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Available Missions
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedWp.availableMissions.map((m) => (
                    <span
                      key={m}
                      className="rounded-md border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-200"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedMission('free-flight', selectedWp.id)}
                className="flex-1 rounded-xl border border-cyan-400/50 bg-cyan-400/15 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-400/25"
              >
                Set Waypoint
              </button>
              <button
                type="button"
                onClick={() => handleAddToRoute(selectedWp.id)}
                className="flex items-center justify-center gap-1 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
              >
                <Plus className="h-3.5 w-3.5" /> Add to Route
              </button>
            </div>

            {/* Custom Flight Route Planner */}
            <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-cyan-300">
                  <Route className="h-4 w-4" /> Flight Route Planner
                </span>
                {customRouteWaypoints.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCustomRoute}
                    className="text-[11px] font-semibold text-rose-400 hover:text-rose-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex justify-between text-[11px] text-slate-300">
                <span>Legs: <strong className="text-white">{Math.max(0, activeRouteIds.length - 1)}</strong></span>
                <span>Distance: <strong className="text-cyan-300">{routeDistanceKm.toFixed(1)} km</strong></span>
                <span>Est: <strong className="text-amber-300">~{estDurationMin} min</strong></span>
              </div>

              <div className="flex flex-wrap gap-1">
                {activeRouteIds.map((id, idx) => {
                  const w = WAYPOINT_BY_ID[id];
                  if (!w) return null;
                  return (
                    <span
                      key={`${id}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {idx + 1}. {w.name}
                      {customRouteWaypoints.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomRouteWaypoints(customRouteWaypoints.filter((_, i) => i !== idx))
                          }
                          className="text-rose-400 hover:text-rose-200"
                          aria-label={`Remove ${w.name}`}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>

              {customRouteWaypoints.length >= 2 && (
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={routeNameInput}
                    onChange={(e) => setRouteNameInput(e.target.value)}
                    placeholder="Route name"
                    className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSaveRoute}
                    className="flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:brightness-110"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartFlight}
            className="ny-btn-gold flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-black tracking-wider uppercase"
          >
            <Play className="h-4 w-4 fill-current" /> START FLIGHT · {selectedWp.name}
          </button>
        </aside>
      </main>

      {/* Bottom Telemetry, Scale, Compass & Legend Bar */}
      <footer className="border-t border-white/10 bg-[#071321]/90 px-4 py-2 text-[11px] text-slate-300">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 tabular-nums">
            <span>CURSOR: <strong className="text-cyan-300">{cursorCoords.xKm.toFixed(1)} km, {cursorCoords.zKm.toFixed(1)} km</strong></span>
            <span>SCALE: <strong className="text-white">1:{Math.round(96000 / zoom).toLocaleString()}</strong></span>
            <span className="flex items-center gap-1"><Compass className="h-3.5 w-3.5 text-amber-300" /> HDG {((360 - rotation) % 360).toString().padStart(3, '0')}°</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px]">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Departure</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" /> Destination / TDM</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-cyan-400" /> Route</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> Selected</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
