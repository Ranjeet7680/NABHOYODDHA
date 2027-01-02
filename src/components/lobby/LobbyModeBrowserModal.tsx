import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crosshair, Flame, Play, Shield, Sparkles, Swords, Target, Trophy, Users, X } from 'lucide-react';
import {
  COMBAT_MODES,
  LOBBY_MODE_CATEGORIES,
  type CombatModeId,
  type LobbyCategoryId,
} from '../../game/combat/CombatCatalog';
import { GAME_MODES } from '../../data/worldData';
import { useGameStore } from '../../store/useGameStore';
import type { SquadModeId } from '../../types/game';

interface LobbyModeBrowserModalProps {
  open: boolean;
  initialCategory?: LobbyCategoryId;
  onClose: () => void;
}

export const LobbyModeBrowserModal: React.FC<LobbyModeBrowserModalProps> = ({
  open,
  initialCategory = 'multiplayer',
  onClose,
}) => {
  const navigate = useNavigate();
  const { lobbyState, setSquadMode, setSelectedMission } = useGameStore();
  const [activeTab, setActiveTab] = useState<LobbyCategoryId>(initialCategory);

  if (!open) return null;

  const currentCategory =
    LOBBY_MODE_CATEGORIES.find((c) => c.id === activeTab) ?? LOBBY_MODE_CATEGORIES[0];

  const launchCombat = (modeId: CombatModeId, squadOverride?: SquadModeId) => {
    if (squadOverride) setSquadMode(squadOverride);
    onClose();
    navigate(`/tdm?mode=${modeId}&squad=${squadOverride ?? lobbyState.squadMode}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Warzone Tactical Lobby Mode Selector"
    >
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#42E8FF]/45 bg-[#061220]/96 shadow-[0_0_52px_rgba(66,232,255,0.22)]">
        {/* Top Warzone Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#040c17]/95 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold tracking-[0.24em] text-[#FFB83D] uppercase">
              <Flame className="h-3.5 w-3.5" /> TACTICAL OPERATIONS PLAYLIST
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-black tracking-wide text-white uppercase">
              DEPLOY · SELECT COMBAT OR FLIGHT MODE
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mode Selector"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:border-[#42E8FF] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 5 Recommended Lobby Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#050f1c] px-4 py-2.5 no-scrollbar">
          {LOBBY_MODE_CATEGORIES.map((cat) => {
            const active = cat.id === activeTab;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-black tracking-wider uppercase transition ${
                  active
                    ? 'border-[#FFB83D] bg-[#FFB83D]/18 text-[#FFE49A] shadow-[0_0_16px_rgba(255,184,61,0.22)]'
                    : 'border-white/10 bg-[#081526]/80 text-slate-300 hover:border-[#42E8FF]/45 hover:text-white'
                }`}
              >
                {cat.id === 'multiplayer' && <Swords className="h-3.5 w-3.5 text-[#42E8FF]" />}
                {cat.id === 'battle-royale' && <Target className="h-3.5 w-3.5 text-[#FFB83D]" />}
                {cat.id === 'special' && <Sparkles className="h-3.5 w-3.5 text-orange-400" />}
                {cat.id === 'ranked' && <Trophy className="h-3.5 w-3.5 text-amber-300" />}
                {cat.id === 'training' && <Shield className="h-3.5 w-3.5 text-[#42F5A1]" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{currentCategory.tagline}</span>
            {activeTab === 'battle-royale' && (
              <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#040b14] p-1 text-[10px] font-bold">
                <Users className="mx-1 h-3.5 w-3.5 text-[#42E8FF]" />
                {(['solo', 'duo', 'squad'] as SquadModeId[]).map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => setSquadMode(sq)}
                    className={`rounded-md px-2.5 py-1 uppercase transition ${
                      lobbyState.squadMode === sq
                        ? 'bg-[#FFB83D] text-[#071321] font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sq}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Battle Royale 3 dedicated squad-tier launch cards */}
          {activeTab === 'battle-royale' ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {(['solo', 'duo', 'squad'] as SquadModeId[]).map((sq) => {
                const brDef = COMBAT_MODES['battle-royale'];
                return (
                  <div
                    key={sq}
                    className="flex flex-col justify-between rounded-2xl border border-[#FFB83D]/45 bg-gradient-to-br from-[#0a1d36] via-[#081322] to-[#23140b] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-black tracking-wider">
                        <span className="rounded bg-[#FFB83D]/20 px-2 py-0.5 text-[#FFB83D] uppercase">
                          32 JETS · {sq}
                        </span>
                        <span className="text-[#42E8FF]">PRIORITY</span>
                      </div>
                      <h3 className="font-heading mt-2 text-lg font-black text-white uppercase">
                        BR · {sq}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">{brDef.gameplaySummary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => launchCombat('battle-royale', sq)}
                      className="ny-btn-gold mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-xs font-black text-[#071321]"
                    >
                      <Play className="h-4 w-4 fill-current" /> DROP IN ({sq.toUpperCase()})
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {currentCategory.combatModes.map((cid) => {
                const def = COMBAT_MODES[cid];
                return (
                  <div
                    key={def.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      def.priorityFeatured
                        ? 'border-[#FFB83D]/55 bg-gradient-to-br from-[#0b1f38] to-[#081322]'
                        : 'border-white/12 bg-[#081526]/85 hover:border-[#42E8FF]/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                        <span className="rounded bg-[#42E8FF]/15 px-2 py-0.5 text-[#42E8FF]">
                          {def.playersLabel}
                        </span>
                        {def.priorityFeatured && (
                          <span className="rounded bg-[#FFB83D]/20 px-2 py-0.5 text-[#FFB83D]">
                            FEATURED
                          </span>
                        )}
                      </div>
                      <h3 className="font-heading mt-2 text-base font-black text-white">
                        {def.name}
                      </h3>
                      <div className="text-[11px] font-bold text-[#FFB83D]">{def.sanskrit}</div>
                      <p className="mt-1.5 text-xs text-slate-300">{def.gameplaySummary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => launchCombat(def.id)}
                      className="mt-4 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#FFB83D]/60 bg-[#FFB83D]/15 text-xs font-black text-[#FFE49A] transition hover:bg-[#FFB83D] hover:text-[#071321]"
                    >
                      <Crosshair className="h-3.5 w-3.5" /> DEPLOY
                    </button>
                  </div>
                );
              })}

              {currentCategory.flightModes?.map((fid) => {
                const fm = GAME_MODES.find((g) => g.id === fid);
                if (!fm) return null;
                return (
                  <div
                    key={fm.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#42E8FF]/30 bg-[#071728]/85 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="rounded bg-[#42F5A1]/15 px-2 py-0.5 text-[#42F5A1]">
                          OPEN WORLD
                        </span>
                        <span className="text-slate-400">{fm.num}</span>
                      </div>
                      <h3 className="font-heading mt-2 text-base font-black text-white">
                        {fm.name}
                      </h3>
                      <div className="text-[11px] text-[#42E8FF]">{fm.subtitle}</div>
                      <p className="mt-1.5 text-xs text-slate-300">{fm.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMission(fm.id);
                        onClose();
                        navigate(`/play?mode=${fm.id}`);
                      }}
                      className="mt-4 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#42E8FF]/50 bg-[#42E8FF]/15 text-xs font-black text-[#42E8FF] transition hover:bg-[#42E8FF] hover:text-[#071321]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" /> LAUNCH FLIGHT
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
