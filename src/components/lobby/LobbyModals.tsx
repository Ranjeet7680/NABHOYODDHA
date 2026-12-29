import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Check,
  Coins,
  Gem,
  Mail,
  Package,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { SKIN_PRESETS } from '../../game/customization/AircraftPresets';
import { LiveryManager } from '../../game/customization/LiveryManager';
import {
  CLAN_DIRECTORY,
  LOBBY_EVENTS,
  STORE_ITEMS,
} from '../../game/progression/LobbyProgression';
import { useGameStore } from '../../store/useGameStore';

export type LobbyModalKind = 'store' | 'events' | 'inventory' | 'clan' | 'mail' | 'friends' | 'notifications' | null;

interface LobbyModalsProps {
  activeModal: LobbyModalKind;
  onClose: () => void;
}

export const LobbyModals: React.FC<LobbyModalsProps> = ({ activeModal, onClose }) => {
  const navigate = useNavigate();
  const {
    lobbyState,
    activeAircraftConfig,
    saveAircraftCustomization,
    purchaseStoreItem,
    equipFlarePack,
    joinClan,
    notifications,
    dismissNotification,
    pushNotification,
  } = useGameStore();

  if (!activeModal) return null;

  const equipStoreSkin = async (skinId: string) => {
    const next = LiveryManager.applySkinPreset(activeAircraftConfig, skinId);
    await saveAircraftCustomization(next, true);
    pushNotification({
      title: 'Livery Equipped',
      message: `${SKIN_PRESETS.find((s) => s.id === skinId)?.name ?? skinId} applied to VY-01.`,
      type: 'success',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#55E6FF]/50 bg-[#061322]/95 shadow-[0_0_48px_rgba(34,211,238,0.22)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {activeModal === 'store' && <ShoppingBag className="h-5 w-5 text-[#FFB341]" />}
            {activeModal === 'events' && <Calendar className="h-5 w-5 text-[#55E6FF]" />}
            {activeModal === 'inventory' && <Package className="h-5 w-5 text-[#43E99A]" />}
            {activeModal === 'clan' && <Shield className="h-5 w-5 text-[#FFB341]" />}
            {activeModal === 'mail' && <Mail className="h-5 w-5 text-[#55E6FF]" />}
            {activeModal === 'friends' && <Users className="h-5 w-5 text-[#43E99A]" />}
            {activeModal === 'notifications' && <Bell className="h-5 w-5 text-[#FFB341]" />}
            <h2 className="font-heading text-base sm:text-lg font-black tracking-wider text-white uppercase">
              {activeModal === 'store' && 'SKYROOT Tactical Store'}
              {activeModal === 'events' && 'Live Airspace Events'}
              {activeModal === 'inventory' && 'Pilot Arsenal & Inventory'}
              {activeModal === 'clan' && 'Squadrons & Clan Command'}
              {activeModal === 'mail' && 'Command Comms Inbox'}
              {activeModal === 'friends' && 'Wingmen & Squad Roster'}
              {activeModal === 'notifications' && 'Flight Deck Alerts'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs font-bold">
              <span className="flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-amber-300">
                <Coins className="h-3.5 w-3.5" /> {lobbyState.coins.toLocaleString()}
              </span>
              <span className="flex items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-1 text-cyan-200">
                <Gem className="h-3.5 w-3.5" /> {lobbyState.diamonds.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Dialog"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeModal === 'store' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {STORE_ITEMS.map((item) => {
                const owned = lobbyState.unlockedItemIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-white/15 bg-slate-950/70 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                          {item.badge ?? item.category.toUpperCase()}
                        </span>
                        {owned && (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                            <Check className="h-3.5 w-3.5" /> OWNED
                          </span>
                        )}
                      </div>
                      <div className="mt-2 font-heading text-sm font-black text-white">{item.name}</div>
                      <p className="mt-1 text-xs text-slate-400">{item.tagline}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-amber-300">
                        {item.priceDiamonds
                          ? `💎 ${item.priceDiamonds}`
                          : item.priceCoins
                            ? `🪙 ${item.priceCoins.toLocaleString()}`
                            : 'FREE'}
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.category === 'flare') equipFlarePack(item.id);
                            else if (item.skinId) void equipStoreSkin(item.skinId);
                            else {
                              onClose();
                              navigate('/story');
                            }
                          }}
                          className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          {item.category === 'flare' && lobbyState.equippedFlareId === item.id
                            ? 'Equipped'
                            : item.category === 'pass'
                              ? 'Open Pass'
                              : 'Equip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => purchaseStoreItem(item.id)}
                          className="ny-btn-gold rounded-lg px-3.5 py-1.5 text-xs font-black"
                        >
                          Unlock
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeModal === 'events' && (
            <div className="space-y-3">
              {LOBBY_EVENTS.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#55E6FF]/30 bg-slate-950/75 p-4"
                >
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[#FFB341] uppercase">
                      {ev.windowLabel} · {ev.timeOfDay.replace('-', ' ')} · {ev.weather}
                    </div>
                    <div className="font-heading text-base font-black text-white mt-0.5">{ev.title}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{ev.subtitle}</div>
                    <div className="text-xs font-bold text-emerald-300 mt-1.5">Rewards: {ev.rewardText}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/play?mode=${ev.modeId}`);
                    }}
                    className="ny-btn-gold flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-black"
                  >
                    <Play className="h-4 w-4 fill-current" /> Deploy Event
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeModal === 'inventory' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-xs font-bold tracking-widest text-cyan-300 uppercase">
                  Countermeasure Flare Salvos (Press F in flight)
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {STORE_ITEMS.filter((i) => i.category === 'flare').map((f) => {
                    const unlocked = lobbyState.unlockedItemIds.includes(f.id);
                    const equipped = lobbyState.equippedFlareId === f.id;
                    return (
                      <div
                        key={f.id}
                        className={`rounded-xl border p-3 ${
                          equipped
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-white/10 bg-slate-950/70'
                        }`}
                      >
                        <div className="text-xs font-bold text-white">{f.name}</div>
                        <div className="mt-1 text-[11px] text-slate-400">{f.tagline}</div>
                        <div className="mt-2.5">
                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => equipFlarePack(f.id)}
                              className="w-full rounded-lg border border-cyan-400/40 bg-cyan-500/15 py-1.5 text-[11px] font-bold text-cyan-200"
                            >
                              {equipped ? 'Equipped ✓' : 'Equip Salvo'}
                            </button>
                          ) : (
                            <span className="text-[11px] text-amber-300">Unlock in Store</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
                <div>
                  <div className="font-bold text-white">Need custom paint, 249 ISO flags &amp; tail IDs?</div>
                  <div className="text-slate-400">Open the 3D Workshop Studio to customize every airframe surface.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/customize');
                  }}
                  className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3.5 py-2 font-bold text-amber-200"
                >
                  Open Workshop
                </button>
              </div>
            </div>
          )}

          {activeModal === 'clan' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-xs">
                <div className="text-[10px] font-bold tracking-widest text-amber-300 uppercase">ACTIVE SQUADRON</div>
                <div className="mt-1 font-heading text-base font-black text-white">
                  [{lobbyState.clanTag}] {lobbyState.clanName}
                </div>
                <div className="text-slate-300 mt-0.5">Role: {lobbyState.clanRole}</div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                {CLAN_DIRECTORY.map((c) => {
                  const isJoined = lobbyState.clanId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                        isJoined ? 'border-cyan-400 bg-cyan-500/10' : 'border-white/15 bg-slate-950/70'
                      }`}
                    >
                      <div>
                        <div className="text-xl">{c.emblem}</div>
                        <div className="mt-1 font-heading text-sm font-black text-white">
                          [{c.tag}] {c.name}
                        </div>
                        <div className="text-[11px] text-slate-400">{c.region}</div>
                        <div className="mt-1 text-[11px] italic text-cyan-200">"{c.motto}"</div>
                        <div className="mt-2 text-[10px] text-slate-400">
                          {c.members}/{c.maxMembers} Pilots
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isJoined}
                        onClick={() => joinClan({ id: c.id, name: c.name, tag: c.tag })}
                        className={`mt-3 w-full rounded-lg py-1.5 text-xs font-bold ${
                          isJoined
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'border border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                        }`}
                      >
                        {isJoined ? 'Active Wing ✓' : 'Join Squadron'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(activeModal === 'mail' || activeModal === 'friends' || activeModal === 'notifications') && (
            <div className="space-y-2.5 text-xs">
              {activeModal === 'mail' && (
                <>
                  <div className="rounded-xl border border-cyan-400/35 bg-slate-950/75 p-3.5">
                    <div className="font-bold text-amber-300">SEASON 01: RISE OF GARUDA TRANSMISSION</div>
                    <p className="mt-1 text-slate-300">
                      Commander Veer cleared Sector 01 for your VY-01 Bharat Edition sortie. Enter Story Mode to recover Captain Aditya&apos;s logs.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-slate-950/65 p-3.5">
                    <div className="font-bold text-cyan-300">FLARE SYSTEM ARMED (KEY F)</div>
                    <p className="mt-1 text-slate-300">
                      Dual-cartridge countermeasure flares are now operational across Free Flight, Stunt Mode, and Story chapters.
                    </p>
                  </div>
                </>
              )}
              {activeModal === 'friends' && (
                <div className="space-y-2">
                  {[
                    { name: 'TARA-02 (Aarya)', status: 'AI Wingman Ready · Duo / Squad' },
                    { name: 'GARUDA-LEAD', status: 'Patrolling Setu Bridge' },
                    { name: 'TEJAS-07', status: 'At Vayu Field Runway 14R' },
                  ].map((f) => (
                    <div key={f.name} className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/70 p-3">
                      <div>
                        <div className="font-bold text-white">{f.name}</div>
                        <div className="text-[11px] text-emerald-300">{f.status}</div>
                      </div>
                      <Sparkles className="h-4 w-4 text-cyan-300" />
                    </div>
                  ))}
                </div>
              )}
              {activeModal === 'notifications' && (
                <div className="space-y-2">
                  {notifications.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-slate-400">
                      All flight deck alerts cleared.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="flex items-center justify-between rounded-xl border border-white/15 bg-slate-950/75 p-3">
                        <div>
                          <div className="font-bold text-white">{n.title}</div>
                          <div className="text-slate-300">{n.message}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => dismissNotification(n.id)}
                          className="text-[11px] text-cyan-300 hover:underline"
                        >
                          Dismiss
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
