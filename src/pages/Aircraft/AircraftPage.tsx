import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, RotateCcw } from 'lucide-react';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { AIRCRAFT_SPECS, LIVERIES } from '../../data/gameCatalog';
import { useGameStore } from '../../store/useGameStore';
import type { LiveryId } from '../../types/game';

export const AircraftPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, setLivery, pushNotification } = useGameStore();
  const [previewLivery, setPreviewLivery] = useState<LiveryId>(profile.selectedLivery);
  const [resetSignal, setResetSignal] = useState(0);
  const spec = AIRCRAFT_SPECS[0];

  const handleSave = () => {
    setLivery(previewLivery);
    pushNotification({
      title: 'Livery Equipped',
      message: `${LIVERIES.find((l) => l.id === previewLivery)?.name} saved to your airframe.`,
      type: 'success',
    });
    navigate('/hangar');
  };

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* 3D Inspection Bay */}
          <div className="ny-panel-metallic relative h-[360px] sm:h-[460px] overflow-hidden rounded-2xl lg:col-span-7">
            <JetPreviewCanvas liveryId={previewLivery} interactive resetSignal={resetSignal} />
            <div className="absolute left-4 top-4 rounded-xl border border-white/15 bg-slate-950/80 px-3.5 py-2 text-xs">
              <div className="font-bold text-amber-300">{spec.code} INSPECTION BAY</div>
              <div className="text-slate-300">Drag 360° · Scroll to Zoom</div>
            </div>
            <button
              type="button"
              onClick={() => setResetSignal((s) => s + 1)}
              className="absolute right-4 top-4 flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/80 px-3 text-xs font-bold hover:border-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5 text-cyan-300" /> Reset Camera
            </button>
          </div>

          {/* Specs & Liveries */}
          <div className="ny-glass flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">{spec.role}</div>
                <h1 className="font-heading mt-1 text-2xl font-black text-white">{spec.name}</h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{spec.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Engine</div>
                  <div className="mt-0.5 font-semibold text-white">{spec.engine}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Maximum Speed</div>
                  <div className="mt-0.5 font-bold text-amber-300">{spec.maxSpeedKmh} km/h</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Service Ceiling</div>
                  <div className="mt-0.5 font-bold text-cyan-300">{spec.ceilingM} m MSL</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Handling Agility</div>
                  <div className="mt-0.5 font-bold text-emerald-400">{spec.handlingRating} / 100</div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold tracking-widest text-amber-300 uppercase">
                  Select Squadron Livery (6)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LIVERIES.map((liv) => {
                    const active = previewLivery === liv.id;
                    return (
                      <button
                        key={liv.id}
                        type="button"
                        onClick={() => setPreviewLivery(liv.id)}
                        className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs ${
                          active
                            ? 'border-amber-400 bg-amber-400/15 text-white'
                            : 'border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-full border border-white/30"
                          style={{ background: `linear-gradient(135deg, ${liv.baseHex}, ${liv.accentHex})` }}
                        />
                        <span className="font-semibold truncate">{liv.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="ny-btn-gold mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm"
            >
              <Check className="h-4 w-4" /> Select & Save Aircraft
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
