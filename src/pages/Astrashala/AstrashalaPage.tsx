import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Crosshair, Flame, Save, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { AIRCRAFT_SPECS } from '../../data/gameCatalog';
import {
  ASTRA_WEAPONS,
  getRankByRp,
  getWeaponById,
  loadWeaponLoadout,
  saveWeaponLoadout,
  type AstraWeapon,
  type WeaponLoadout,
  type WeaponRarity,
  type WeaponSlot,
} from '../../game/combat/CombatCatalog';
import { useGameStore } from '../../store/useGameStore';

const SLOT_META: Array<{ id: WeaponSlot; label: string; sanskrit: string; keyHint: string; icon: React.ReactNode }> = [
  { id: 'primary', label: 'Primary Cannon', sanskrit: 'मुख्य अस्त्र', keyHint: 'SPACE / LMB', icon: <Crosshair className="h-4 w-4 text-[#55E6FF]" /> },
  { id: 'secondary', label: 'Secondary', sanskrit: 'द्वितीय अस्त्र', keyHint: 'E / RMB', icon: <Flame className="h-4 w-4 text-[#FF7B29]" /> },
  { id: 'special', label: 'Special Astra', sanskrit: 'विशेष अस्त्र', keyHint: 'Q', icon: <Zap className="h-4 w-4 text-[#FDE047]" /> },
  { id: 'defensive', label: 'Defensive', sanskrit: 'रक्षा कवच', keyHint: 'F', icon: <Shield className="h-4 w-4 text-[#43E99A]" /> },
  { id: 'ultimate', label: 'Ultimate', sanskrit: 'परम अस्त्र', keyHint: 'R', icon: <Sparkles className="h-4 w-4 text-[#F43F5E]" /> },
];

const RARITY_STYLES: Record<WeaponRarity, string> = {
  common: 'border-slate-500/40 bg-slate-800/70 text-slate-200',
  rare: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
  epic: 'border-purple-400/50 bg-purple-500/15 text-purple-200',
  legendary: 'border-amber-400/60 bg-amber-500/15 text-amber-200',
  mythic: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
};

export const AstrashalaPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, activeAircraftConfig, lobbyState, pushNotification } = useGameStore();
  const aircraft = AIRCRAFT_SPECS.find((a) => a.id === profile.selectedAircraft) ?? AIRCRAFT_SPECS[0];
  const playerRank = getRankByRp(lobbyState.rankPoints);

  const [loadout, setLoadout] = useState<WeaponLoadout>(() => loadWeaponLoadout());
  const [activeSlot, setActiveSlot] = useState<WeaponSlot>('primary');
  const [savedFlag, setSavedFlag] = useState(false);

  const slotWeapons = useMemo(
    () => ASTRA_WEAPONS.filter((w) => w.slot === activeSlot),
    [activeSlot],
  );
  const equippedWeapon: AstraWeapon = getWeaponById(loadout[activeSlot]);

  const selectWeapon = (weapon: AstraWeapon) => {
    setLoadout((prev) => ({ ...prev, [weapon.slot]: weapon.id }));
    setSavedFlag(false);
  };

  const handleSave = () => {
    saveWeaponLoadout(loadout);
    setSavedFlag(true);
    pushNotification({
      title: 'Astrashala Loadout Saved',
      message: 'Your Sanskrit Astra configuration is ready for Akasha Yuddha.',
      type: 'success',
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#040914] text-white">
      <TopNavBar />
      <div className="border-b border-white/10 bg-[#050e1c]/70 px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-baseline justify-between">
          <h1 className="font-heading text-base font-black tracking-wider text-white uppercase">
            ASTRASHALA · अस्त्रशाला
          </h1>
          <span className="text-[11px] text-[#55E6FF]">Fictional Arcade Weapon Loadout &amp; Equipment</span>
        </div>
      </div>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-4 p-4 lg:grid-cols-12">
        {/* LEFT: 5 Equipment Slots */}
        <section className="flex flex-col gap-2.5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/hangar')}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#071321] px-3 py-1.5 text-xs font-bold text-slate-300 hover:border-cyan-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Hangar
            </button>
            <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
              {playerRank.name} ({playerRank.sanskrit})
            </span>
          </div>

          <div className="space-y-2 rounded-2xl border border-[#55E6FF]/30 bg-[#061425]/90 p-3 backdrop-blur-md">
            <div className="px-1 text-[10px] font-bold tracking-[0.2em] text-[#55E6FF] uppercase">
              // EQUIPMENT SLOTS
            </div>
            {SLOT_META.map((slot) => {
              const eq = getWeaponById(loadout[slot.id]);
              const selected = activeSlot === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveSlot(slot.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-[#FFB341] bg-[#FFB341]/12 shadow-[0_0_16px_rgba(255,179,65,0.2)]'
                      : 'border-white/10 bg-[#040c17]/80 hover:border-cyan-400/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {slot.icon}
                      <span>{slot.label}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="font-heading text-sm font-black text-white">{eq.name}</span>
                      <span className="text-[11px] text-[#FFB341]">{eq.sanskrit}</span>
                    </div>
                  </div>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                    {slot.keyHint}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* CENTER: Interactive 3D Aircraft Preview + Active Weapon Stats */}
        <section className="flex flex-col gap-3 lg:col-span-5">
          <div className="relative h-[300px] sm:h-[360px] overflow-hidden rounded-2xl border border-[#55E6FF]/35 bg-[#050d1a]">
            <JetPreviewCanvas
              aircraftId={aircraft.id}
              liveryId={profile.selectedLivery}
              customization={activeAircraftConfig}
              interactive
              backdropMode="hangar"
              cameraPreset="hero"
              autoRotate
            />
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/15 bg-[#040b15]/80 px-3 py-1.5 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-widest text-[#FFB341] uppercase">
                {aircraft.code} · ARMED CONFIGURATION
              </div>
              <div className="font-heading text-sm font-black text-white">{aircraft.name}</div>
            </div>
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#040b15]/82 px-3 py-2 backdrop-blur-md">
              <div>
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">SELECTED ASTRA</span>
                <div className="flex items-center gap-2">
                  <span className="font-heading text-base font-black" style={{ color: equippedWeapon.color }}>
                    {equippedWeapon.name}
                  </span>
                  <span className="text-sm text-amber-200">{equippedWeapon.sanskrit}</span>
                </div>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${RARITY_STYLES[equippedWeapon.rarity]}`}>
                {equippedWeapon.rarity}
              </span>
            </div>
          </div>

          {/* Comparison / Telemetry Panel */}
          <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/12 bg-[#061425]/90 p-3.5">
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">Arcade Power</div>
              <div className="mt-0.5 font-mono text-lg font-black text-[#FFB341]">{equippedWeapon.damage}</div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#FFB341]"
                  style={{ width: `${Math.min(100, (equippedWeapon.damage / 125) * 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">Cooldown</div>
              <div className="mt-0.5 font-mono text-lg font-black text-[#55E6FF]">{equippedWeapon.cooldownSec}s</div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#55E6FF]"
                  style={{ width: `${Math.max(8, 100 - (equippedWeapon.cooldownSec / 28) * 92)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">Energy Cost</div>
              <div className="mt-0.5 font-mono text-lg font-black text-[#43E99A]">{equippedWeapon.energyCost}</div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#43E99A]"
                  style={{ width: `${Math.min(100, (equippedWeapon.energyCost / 80) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleSave}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#55E6FF]/55 bg-[#55E6FF]/15 font-heading text-xs font-black tracking-wider text-[#55E6FF] uppercase hover:bg-[#55E6FF]/25"
            >
              {savedFlag ? <Check className="h-4 w-4 text-[#43E99A]" /> : <Save className="h-4 w-4" />}
              <span>{savedFlag ? 'Loadout Saved' : 'Save Loadout'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                saveWeaponLoadout(loadout);
                navigate('/tdm?mode=tdm');
              }}
              className="ny-btn-gold flex min-h-[48px] items-center justify-center gap-2 rounded-xl font-heading text-xs font-black tracking-wider text-[#071321] uppercase"
            >
              <Swords className="h-4 w-4" />
              <span>Launch 4v4 TDM</span>
            </button>
          </div>
        </section>

        {/* RIGHT: Selectable Sanskrit Weapons List */}
        <section className="flex flex-col gap-2.5 lg:col-span-4">
          <div className="rounded-2xl border border-white/12 bg-[#061425]/90 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-[0.2em] text-[#55E6FF] uppercase">
                // {SLOT_META.find((s) => s.id === activeSlot)?.label} ARSENAL
              </span>
              <span className="text-[10px] text-slate-400">{ASTRA_WEAPONS.length} Total Astras</span>
            </div>

            <div className="space-y-2.5">
              {slotWeapons.map((w) => {
                const isEquipped = loadout[activeSlot] === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => selectWeapon(w)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isEquipped
                        ? 'border-[#43E99A] bg-[#43E99A]/12'
                        : 'border-white/12 bg-[#040c17]/80 hover:border-[#55E6FF]/55'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: w.color }} />
                          <span className="font-heading text-sm font-black text-white">{w.name}</span>
                          <span className="text-xs text-[#FFB341]">{w.sanskrit}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold text-cyan-300 uppercase">
                          {w.effectTag} · Unlock: {w.unlockRank}
                        </div>
                      </div>
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${RARITY_STYLES[w.rarity]}`}>
                        {w.rarity}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{w.description}</p>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-amber-300">DMG {w.damage}</span>
                      <span className="text-cyan-300">CD {w.cooldownSec}s</span>
                      <span className="text-emerald-300">ENG {w.energyCost}</span>
                      {isEquipped && (
                        <span className="rounded bg-[#43E99A]/25 px-1.5 py-0.5 text-[9px] font-black text-[#43E99A]">
                          EQUIPPED
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/8 p-3 text-[11px] text-amber-100/90">
            All Sanskrit Astras are fictional arcade-game energy abilities designed exclusively for NABHOYODDHA gameplay entertainment.
          </div>
        </section>
      </main>
    </div>
  );
};
