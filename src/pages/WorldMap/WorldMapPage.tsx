import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Play, Printer, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import {
  ROUTES,
  WAYPOINT_BY_ID,
  WAYPOINTS,
  WORLD_SIZE_KM,
  WORLD_SIZE_M,
  type RouteId,
  type WaypointDef,
} from '../../data/worldData';
import { useGameStore } from '../../store/useGameStore';
import { distanceToRiver, sampleTerrainHeight } from '../../world/TerrainHeight';

function bakeWorldMapDataUrl(): string {
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      const x = (i / (size - 1)) * WORLD_SIZE_M;
      const z = (j / (size - 1)) * WORLD_SIZE_M;
      const h = sampleTerrainHeight(x, z, true);
      const dr = distanceToRiver(x, z);
      const idx = (j * size + i) * 4;
      let r = 9, g = 37, b = 59;
      if (h < -14) { r = 9; g = 37; b = 59; }
      else if (h < 0) { r = 19; g = 98; b = 114; }
      else if (dr < 340 && h < 220) { r = 42; g = 158; b = 176; }
      else if (h < 220) { r = 44; g = 95; b = 59; }
      else if (h < 760) { r = 86; g = 100; b = 82; }
      else { r = 216; g = 228; b = 240; }
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export const WorldMapPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSelectedMission, discoveredWaypoints } = useGameStore();
  const mapUrl = useMemo(() => bakeWorldMapDataUrl(), []);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedWp, setSelectedWp] = useState<WaypointDef>(WAYPOINTS[0]);
  const [destWp, setDestWp] = useState<WaypointDef>(WAYPOINTS[1]);
  const [previewRoute, setPreviewRoute] = useState<RouteId>('first-circuit');
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const distKm = Math.hypot(destWp.xKm - selectedWp.xKm, destWp.zKm - selectedWp.zKm);
  const bearingDeg = ((Math.atan2(destWp.xKm - selectedWp.xKm, -(destWp.zKm - selectedWp.zKm)) * 180) / Math.PI + 360) % 360;
  const elevM = Math.round(Math.max(0, sampleTerrainHeight(selectedWp.x, selectedWp.z, true)));

  const activeRoute = ROUTES.find((r) => r.id === previewRoute) ?? ROUTES[0];
  const polyPts = activeRoute.waypointIds
    .map((id) => {
      const w = WAYPOINT_BY_ID[id];
      return `${(w.xKm / WORLD_SIZE_KM) * 100},${(w.zKm / WORLD_SIZE_KM) * 100}`;
    })
    .join(' ');

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">48 × 48 km · 8 km Grid</div>
            <h1 className="font-heading text-2xl font-black text-white">The Nila Coast World Map</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setPreviewRoute(r.id)}
                className={`min-h-[40px] rounded-lg border px-3 text-xs font-bold ${
                  previewRoute === r.id ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-white/15 bg-slate-900/70 text-slate-300'
                }`}
              >
                {r.name} ({r.distanceKm} km)
              </button>
            ))}
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 px-3 text-xs font-bold text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" /> Print Map
            </button>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Map Canvas */}
          <div className="ny-panel-metallic relative aspect-square max-h-[640px] w-full overflow-hidden rounded-2xl lg:col-span-7">
            <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5 print:hidden">
              <button type="button" onClick={() => setZoom((z) => Math.min(3.5, z + 0.35))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Zoom In"><ZoomIn className="h-4 w-4" /></button>
              <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.35))} className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-cyan-400" aria-label="Zoom Out"><ZoomOut className="h-4 w-4" /></button>
              <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-slate-950/85 hover:border-amber-400" aria-label="Reset Map"><RotateCcw className="h-4 w-4" /></button>
            </div>

            <div
              className="relative h-full w-full cursor-grab active:cursor-grabbing touch-none"
              onWheel={(e) => setZoom((z) => Math.min(3.5, Math.max(1, z - e.deltaY * 0.0015)))}
              onPointerDown={(e) => {
                dragRef.current = { active: true, x: e.clientX - pan.x, y: e.clientY - pan.y };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
              }}
              onPointerUp={() => { dragRef.current.active = false; }}
            >
              <div
                className="relative h-full w-full transition-transform duration-75"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                <img src={mapUrl} alt="Nila Coast Topographic Map" className="h-full w-full object-cover" draggable={false} />

                {/* 6x6 Grid Lines & Route Overlay */}
                <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <React.Fragment key={i}>
                      <line x1={i * 16.6667} y1="0" x2={i * 16.6667} y2="100" stroke="rgba(255,255,255,0.16)" strokeWidth="0.25" strokeDasharray="1 1" />
                      <line x1="0" y1={i * 16.6667} x2="100" y2={i * 16.6667} stroke="rgba(255,255,255,0.16)" strokeWidth="0.25" strokeDasharray="1 1" />
                    </React.Fragment>
                  ))}
                  <polyline points={polyPts} fill="none" stroke={activeRoute.color} strokeWidth="0.9" strokeDasharray="1.8 1.2" />
                  <line
                    x1={(selectedWp.xKm / WORLD_SIZE_KM) * 100}
                    y1={(selectedWp.zKm / WORLD_SIZE_KM) * 100}
                    x2={(destWp.xKm / WORLD_SIZE_KM) * 100}
                    y2={(destWp.zKm / WORLD_SIZE_KM) * 100}
                    stroke="#FFFFFF"
                    strokeWidth="0.55"
                    opacity="0.7"
                  />
                </svg>

                {/* 12 Waypoint Markers */}
                {WAYPOINTS.map((w) => {
                  const isSel = selectedWp.id === w.id;
                  const isDest = destWp.id === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWp(w);
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-bold shadow ${
                        isSel
                          ? 'z-20 border-amber-300 bg-amber-400 text-slate-950 scale-110'
                          : isDest
                            ? 'z-10 border-cyan-300 bg-cyan-500 text-slate-950'
                            : 'border-white/40 bg-slate-950/90 text-white hover:border-amber-300'
                      }`}
                      style={{ left: `${(w.xKm / WORLD_SIZE_KM) * 100}%`, top: `${(w.zKm / WORLD_SIZE_KM) * 100}%` }}
                    >
                      <span>{w.id}</span>
                      <span className="hidden sm:inline">{w.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Inspector & Flight Planner */}
          <div className="ny-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                  <span>SECTOR {selectedWp.grid} · WAYPOINT {selectedWp.id}</span>
                  <span>{discoveredWaypoints.includes(selectedWp.id) ? 'DISCOVERED' : 'UNEXPLORED'}</span>
                </div>
                <h2 className="font-heading mt-1 text-2xl font-black text-white">{selectedWp.name}</h2>
                <p className="mt-1 text-xs text-slate-300">{selectedWp.feature} · Coords ({selectedWp.xKm.toFixed(2)} km, {selectedWp.zKm.toFixed(2)} km)</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Terrain Elevation</div>
                  <div className="mt-0.5 font-bold text-cyan-300">{elevM} m MSL</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Gate Altitude</div>
                  <div className="mt-0.5 font-bold text-amber-300">{elevM + selectedWp.gateAgl} m MSL</div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                  <Compass className="h-4 w-4" /> Navigation Calculator
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Destination:</span>
                  <select
                    value={destWp.id}
                    onChange={(e) => setDestWp(WAYPOINT_BY_ID[e.target.value])}
                    className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                  >
                    {WAYPOINTS.map((w) => (
                      <option key={w.id} value={w.id}>{w.id} {w.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-slate-300">Straight Distance: <strong className="text-white">{distKm.toFixed(1)} km</strong></span>
                  <span className="text-slate-300">Bearing: <strong className="text-amber-300">{Math.round(bearingDeg).toString().padStart(3, '0')}°</strong></span>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                <div className="font-bold text-white mb-1">Home Airbase — 01 Vayu Field</div>
                <div className="text-slate-400">Twin NE-SW 2,500m asphalt runways · 34m MSL · ATC & Hangar apron.</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedMission('free-flight', selectedWp.id);
                navigate(`/play?mode=free-flight&wp=${selectedWp.id}`);
              }}
              className="ny-btn-gold mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm"
            >
              <Play className="h-4 w-4 fill-current" /> Launch From {selectedWp.name}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
