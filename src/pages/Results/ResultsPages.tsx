import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Compass,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import artSunset from '../../assets/art-sunset-coast.jpg';
import { ACHIEVEMENTS, computeRankAndLevel } from '../../data/gameCatalog';
import { GAME_MODES } from '../../data/worldData';
import { maybeShowInterstitialAd } from '../../services/adsService';
import { useGameStore } from '../../store/useGameStore';

type RewardRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

const RARITY_COLORS: Record<RewardRarity, { border: string; text: string; bg: string }> = {
  COMMON: { border: '#94A3B8', text: '#E2E8F0', bg: 'rgba(148,163,184,0.12)' },
  UNCOMMON: { border: '#42F5A1', text: '#42F5A1', bg: 'rgba(66,245,161,0.12)' },
  RARE: { border: '#42E8FF', text: '#42E8FF', bg: 'rgba(66,232,255,0.12)' },
  EPIC: { border: '#A855F7', text: '#D8B4FE', bg: 'rgba(168,85,247,0.14)' },
  LEGENDARY: { border: '#FFBC32', text: '#FFE49A', bg: 'rgba(255,188,50,0.16)' },
  MYTHIC: { border: '#FF404D', text: '#FDA4AF', bg: 'rgba(255,64,77,0.16)' },
};

export const MissionCompletePage: React.FC = () => {
  const navigate = useNavigate();
  const { lastFlightSummary, setSelectedMission, profile, settings } = useGameStore();

  const [cinematicActive, setCinematicActive] = useState(
    () => !settings.accessibility.reducedMotion,
  );
  const [cinematicSec, setCinematicSec] = useState(0);
  const [revealedStars, setRevealedStars] = useState(0);
  const [countRatio, setCountRatio] = useState(0);
  const [cardsFlipped, setCardsFlipped] = useState(false);

  useEffect(() => {
    if (lastFlightSummary) {
      void maybeShowInterstitialAd();
    }
  }, [lastFlightSummary]);

  // 20s Victory Cinematic sequence (skippable anytime)
  useEffect(() => {
    if (!cinematicActive || !lastFlightSummary) return;
    const t = window.setInterval(() => {
      setCinematicSec((s) => {
        if (s + 0.25 >= 7.5) {
          setCinematicActive(false);
          return 7.5;
        }
        return s + 0.25;
      });
    }, 250);
    return () => window.clearInterval(t);
  }, [cinematicActive, lastFlightSummary]);

  // Sequential 3-Star reveal + 1.4s stat count-up + Reward Card flip
  useEffect(() => {
    if (cinematicActive || !lastFlightSummary) return;
    const s1 = window.setTimeout(() => setRevealedStars(1), 150);
    const s2 = window.setTimeout(() => setRevealedStars(2), 650);
    const s3 = window.setTimeout(() => setRevealedStars(3), 1150);
    const cf = window.setTimeout(() => setCardsFlipped(true), 800);

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1400);
      setCountRatio(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      clearTimeout(s1);
      clearTimeout(s2);
      clearTimeout(s3);
      clearTimeout(cf);
      cancelAnimationFrame(raf);
    };
  }, [cinematicActive, lastFlightSummary]);

  if (!lastFlightSummary) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#060D18] p-4 text-white">
        <div className="ny-glass rounded-2xl p-6 text-center">
          <h1 className="font-heading text-xl font-bold">No Active Result</h1>
          <Link to="/hangar" className="ny-btn-gold mt-4 inline-flex min-h-[44px] items-center rounded-xl px-5 text-xs">
            Return to Hangar
          </Link>
        </div>
      </div>
    );
  }

  const { record, newlyUnlockedIds } = lastFlightSummary;
  const idx = GAME_MODES.findIndex((m) => m.id === record.missionId);
  const nextMode = GAME_MODES[(idx + 1) % GAME_MODES.length];
  const rankInfo = computeRankAndLevel(profile.xp);
  const xpBarPct = Math.min(100, Math.round((rankInfo.levelProgressXp / rankInfo.levelSpanXp) * 100));

  if (cinematicActive) {
    const phaseText =
      cinematicSec < 2.0
        ? 'OBJECTIVE COMPLETED'
        : cinematicSec < 4.5
          ? 'MISSION ACCOMPLISHED'
          : `${record.missionName.toUpperCase()} · SUCCESS`;
    return (
      <div className="relative flex min-h-[100dvh] flex-col items-center justify-between bg-[#060D18] p-6 text-white overflow-hidden">
        <img src={artSunset} alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-45 scale-105 transition-transform duration-1000" />
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/80 via-transparent to-black/85" />
        <div className="relative z-10 flex w-full justify-between items-center">
          <span className="font-hud text-xs tracking-[0.25em] text-[#36E7FF]">GARUDA-01 · VICTORY FEED</span>
          <button
            type="button"
            onClick={() => setCinematicActive(false)}
            className="flex items-center gap-1.5 rounded-xl border border-[#FFBC32]/60 bg-[#060D18]/80 px-4 py-2 font-hud text-xs font-bold text-[#FFE49A]"
          >
            <SkipForward className="h-4 w-4" /> Skip Cinematic
          </button>
        </div>

        <div className="relative z-10 text-center space-y-3">
          <div className="font-hud text-xs font-bold tracking-[0.35em] text-[#36F5A1]">
            WINNER WINNER CHOLA BATORA DINNER!
          </div>
          <h1 className="font-heading text-4xl sm:text-6xl font-black tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-[#FFBC32] via-[#FFE49A] to-[#FFBC32] drop-shadow-[0_4px_24px_rgba(255,188,50,0.45)]">
            {phaseText}
          </h1>
          <div className="font-hud text-sm tracking-[0.22em] text-[#F4F7FF]/85">
            COMMANDER ARJUN: “Outstanding flying, Pilot. Return to hangar for debrief.”
          </div>
        </div>

        <div className="relative z-10 w-full max-w-sm h-1 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full bg-[#FFBC32]" style={{ width: `${(cinematicSec / 7.5) * 100}%` }} />
        </div>
      </div>
    );
  }

  const rewardCards: { title: string; value: string; rarity: RewardRarity }[] = [
    { title: 'Pilot XP', value: `+${record.xpEarned} XP`, rarity: 'RARE' },
    { title: 'Flight Credits', value: `+${Math.max(150, record.stars * 300)} CR`, rarity: 'UNCOMMON' },
    ...(record.stars === 3
      ? [{ title: 'Perfect Pilot Medal', value: '3-STAR HONOR', rarity: 'LEGENDARY' as RewardRarity }]
      : []),
    ...(newlyUnlockedIds.length > 0
      ? [{ title: 'Achievement Unlocked', value: `${newlyUnlockedIds.length} BADGE`, rarity: 'EPIC' as RewardRarity }]
      : []),
  ];

  return (
    <div className="scrollable-page relative flex min-h-[100dvh] items-center justify-center bg-[#060D18] p-4 text-[#F4F7FF]">
      <img src={artSunset} alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#060D18] via-[#060D18]/80 to-[#060D18]" />

      <div className="relative z-10 w-full max-w-4xl rounded-3xl border border-[#FFBC32]/40 bg-[#060D18]/90 p-5 sm:p-7 backdrop-blur-xl shadow-2xl space-y-5">
        {/* TOP CENTER */}
        <div className="text-center">
          <div className="inline-block rounded-full border border-[#FFB83D]/55 bg-[#FFB83D]/15 px-4 py-1 text-xs font-black tracking-[0.22em] text-[#FFE49A] uppercase">
            WINNER WINNER CHOLA BATORA DINNER!
          </div>
          <div className="mt-2 text-xs font-bold tracking-[0.28em] text-[#36F5A1] uppercase">
            MISSION ACCOMPLISHED
          </div>
          <h1 className="font-heading mt-1 text-2xl sm:text-4xl font-black text-white">
            {record.missionName}
          </h1>

          {/* Sequential 3-Star Rating */}
          <div className="mt-3 flex justify-center gap-3">
            {[1, 2, 3].map((s) => {
              const earned = record.stars >= s && revealedStars >= s;
              return (
                <Star
                  key={s}
                  className={`h-9 w-9 transition-all duration-300 ${
                    earned
                      ? 'scale-110 text-[#FFBC32] fill-[#FFBC32] drop-shadow-[0_0_14px_rgba(255,188,50,0.75)]'
                      : 'scale-95 text-slate-700'
                  }`}
                />
              );
            })}
          </div>
          {record.stars === 3 && revealedStars >= 3 && (
            <div className="mt-1.5 font-hud text-xs font-extrabold tracking-[0.24em] text-[#FFE49A]">
              PERFECT MISSION
            </div>
          )}
          {record.personalBest && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#FFBC32]/50 bg-[#FFBC32]/15 px-3.5 py-1 text-xs font-bold text-[#FFE49A]">
              <Trophy className="h-3.5 w-3.5" /> New Personal Best!
            </div>
          )}
        </div>

        {/* LEFT STATS + RIGHT REWARDS */}
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-6 rounded-2xl border border-[#36E7FF]/25 bg-slate-950/70 p-4 space-y-3">
            <div className="font-hud text-xs font-bold tracking-[0.2em] text-[#36E7FF]">
              MISSION PERFORMANCE
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="rounded-xl border border-white/10 bg-[#060D18]/80 p-2.5">
                <div className="text-[#A9B8CC]">Time</div>
                <div className="font-heading text-base font-bold text-white">
                  {Math.round(record.durationSec * countRatio)}s
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#060D18]/80 p-2.5">
                <div className="text-[#A9B8CC]">Max Speed</div>
                <div className="font-heading text-base font-bold text-[#36E7FF]">
                  {Math.round(record.maxSpeedKmh * countRatio)} km/h
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#060D18]/80 p-2.5">
                <div className="text-[#A9B8CC]">Checkpoints</div>
                <div className="font-heading text-base font-bold text-[#36F5A1]">
                  {record.checkpointsCompleted}/{record.totalCheckpoints}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#060D18]/80 p-2.5">
                <div className="text-[#A9B8CC]">Penalties</div>
                <div className="font-heading text-base font-bold text-[#FF404D]">
                  +{record.penaltiesSec}s
                </div>
              </div>
            </div>

            {/* XP & Sanskrit Pilot Rank Bar */}
            <div className="rounded-xl border border-white/10 bg-[#060D18]/80 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-hud">
                <span className="font-bold text-[#FFE49A]">
                  LVL {String(rankInfo.level).padStart(2, '0')} · {rankInfo.rank}
                </span>
                <span className="text-[#36E7FF] tabular-nums">
                  {rankInfo.levelProgressXp} / {rankInfo.levelSpanXp} XP
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-[#36E7FF] to-[#FFBC32] transition-all duration-700"
                  style={{ width: `${xpBarPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-6 rounded-2xl border border-[#FFBC32]/30 bg-slate-950/70 p-4 space-y-3">
            <div className="font-hud text-xs font-bold tracking-[0.2em] text-[#FFBC32]">
              MISSION REWARDS
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {rewardCards.map((c) => {
                const st = RARITY_COLORS[c.rarity];
                return (
                  <div
                    key={c.title}
                    className={`rounded-xl border p-3 text-left transition-all duration-500 ${
                      cardsFlipped ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                    }`}
                    style={{ borderColor: st.border, backgroundColor: st.bg }}
                  >
                    <div className="font-hud text-[9px] font-extrabold tracking-widest" style={{ color: st.text }}>
                      {c.rarity}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-white">{c.title}</div>
                    <div className="font-heading mt-1 text-sm font-black" style={{ color: st.text }}>
                      {c.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {newlyUnlockedIds.length > 0 && (
              <div className="rounded-xl border border-[#FFBC32]/40 bg-[#FFBC32]/10 p-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#FFE49A] mb-1">
                  <Award className="h-4 w-4" /> Achievements Unlocked
                </div>
                {newlyUnlockedIds.map((id) => {
                  const def = ACHIEVEMENTS.find((a) => a.id === id);
                  return def ? (
                    <div key={id} className="text-slate-200">
                      • <strong>{def.title}</strong> (+{def.xpReward} XP)
                    </div>
                  ) : null;
                })}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM ACTIONS */}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedMission(nextMode.id);
              navigate(`/play?mode=${nextMode.id}`);
            }}
            className="ny-btn-gold flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-black ring-2 ring-[#FFBC32]/50"
          >
            <Play className="h-4 w-4 fill-current" /> Next: {nextMode.name}
          </button>
          <button
            type="button"
            onClick={() => navigate('/story/agni-prahar')}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#FF8533]/50 bg-[#FF8533]/15 px-4 text-xs font-bold text-[#FFE49A]"
          >
            <Sparkles className="h-4 w-4" /> Mission 02: Agni Prahar
          </button>
          <button
            type="button"
            onClick={() => navigate(`/play?mode=${record.missionId}`)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-bold"
          >
            <RotateCcw className="h-4 w-4" /> Replay
          </button>
          <Link
            to="/hangar"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#36E7FF]/40 bg-[#36E7FF]/10 px-4 text-xs font-bold text-[#36E7FF]"
          >
            <Compass className="h-4 w-4" /> Hangar
          </Link>
        </div>
      </div>
    </div>
  );
};

export const FlightFailedPage: React.FC = () => {
  const navigate = useNavigate();
  const { lastFlightSummary } = useGameStore();
  const rec = lastFlightSummary?.record;

  useEffect(() => {
    if (lastFlightSummary) {
      void maybeShowInterstitialAd();
    }
  }, [lastFlightSummary]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#060D18] p-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-[#FF404D]/55 bg-[#08131F]/92 p-6 text-center shadow-2xl">
        <AlertTriangle className="mx-auto h-11 w-11 text-[#FF404D]" />
        <div className="mt-2 font-hud text-sm font-black tracking-[0.22em] text-[#FFB83D] uppercase">
          NEXT TIME BETTER LUCK
        </div>
        <div className="mt-0.5 font-hud text-[11px] font-bold tracking-[0.25em] text-[#FF404D] uppercase">
          MISSION FAILED
        </div>
        <h1 className="font-heading mt-1 text-2xl font-black text-white">
          {lastFlightSummary?.crashReason || 'AIRCRAFT LOST'}
        </h1>

        <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-slate-950/75 p-4 text-xs text-left">
          <div className="flex justify-between">
            <span className="text-slate-400">Mission</span>
            <strong className="text-white">{rec?.missionName ?? 'Sortie'}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Duration</span>
            <strong className="text-white">{rec?.durationSec ?? 0}s</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Last Checkpoint</span>
            <strong className="text-[#FFBC32]">Waypoint {lastFlightSummary?.lastCheckpoint ?? '01'}</strong>
          </div>
          <div className="pt-1 text-[#36E7FF]">
            <strong>Commander Arjun:</strong>{' '}
            {lastFlightSummary?.recoveryTip ?? 'Regroup, check your altitude clearance, and scramble again.'}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate(`/play?mode=${rec?.missionId ?? 'free-flight'}`)}
            className="ny-btn-gold flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs"
          >
            <RotateCcw className="h-4 w-4" /> Retry Mission
          </button>
          <Link
            to="/aircraft"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 px-3.5 text-xs font-bold"
          >
            Change Aircraft
          </Link>
          <Link
            to="/settings"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 px-3.5 text-xs font-bold"
          >
            <Settings className="h-4 w-4" /> Settings
          </Link>
          <Link
            to="/hangar"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#36E7FF]/40 bg-[#36E7FF]/10 px-4 text-xs font-bold text-[#36E7FF]"
          >
            Hangar
          </Link>
        </div>
      </div>
    </div>
  );
};
