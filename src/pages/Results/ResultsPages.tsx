import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, Compass, Play, RotateCcw, Settings, Star, Trophy } from 'lucide-react';
import artSunset from '../../assets/art-sunset-coast.jpg';
import { ACHIEVEMENTS } from '../../data/gameCatalog';
import { GAME_MODES } from '../../data/worldData';
import { maybeShowInterstitialAd } from '../../services/adsService';
import { useGameStore } from '../../store/useGameStore';

export const MissionCompletePage: React.FC = () => {
  const navigate = useNavigate();
  const { lastFlightSummary, setSelectedMission } = useGameStore();

  useEffect(() => {
    if (lastFlightSummary) {
      void maybeShowInterstitialAd();
    }
  }, [lastFlightSummary]);

  if (!lastFlightSummary) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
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

  return (
    <div className="scrollable-page relative flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <img src={artSunset} alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-25" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#040810] via-[#071321]/75 to-[#040810]" />

      <div className="relative z-10 ny-panel-metallic w-full max-w-xl rounded-2xl p-6 sm:p-8 text-center">
        <div className="text-xs font-bold tracking-[0.25em] text-emerald-400 uppercase">Sortie Accomplished</div>
        <h1 className="font-heading mt-1 text-2xl sm:text-3xl font-black text-white">{record.missionName}</h1>

        {/* Stars */}
        <div className="mt-4 flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-8 w-8 ${record.stars >= s ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(255,179,65,0.6)]' : 'text-slate-700'}`}
            />
          ))}
        </div>

        {record.personalBest && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3.5 py-1 text-xs font-bold text-amber-300">
            <Trophy className="h-3.5 w-3.5" /> New Personal Best!
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
            <div className="text-slate-400">Time</div>
            <div className="font-heading mt-0.5 text-base font-bold text-white">{record.durationSec}s</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
            <div className="text-slate-400">Penalties</div>
            <div className="font-heading mt-0.5 text-base font-bold text-rose-300">+{record.penaltiesSec}s</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
            <div className="text-slate-400">Max Speed</div>
            <div className="font-heading mt-0.5 text-base font-bold text-cyan-300">{record.maxSpeedKmh} km/h</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3">
            <div className="text-slate-400">XP Earned</div>
            <div className="font-heading mt-0.5 text-base font-bold text-amber-300">+{record.xpEarned}</div>
          </div>
        </div>

        {newlyUnlockedIds.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-left text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1.5">
              <Award className="h-4 w-4" /> Achievements Unlocked
            </div>
            {newlyUnlockedIds.map((id) => {
              const def = ACHIEVEMENTS.find((a) => a.id === id);
              return def ? (
                <div key={id} className="text-slate-200">• <strong>{def.title}</strong> (+{def.xpReward} XP)</div>
              ) : null;
            })}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedMission(nextMode.id);
              navigate(`/play?mode=${nextMode.id}`);
            }}
            className="ny-btn-gold flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl text-xs"
          >
            <Play className="h-4 w-4 fill-current" /> Next: {nextMode.name}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/play?mode=${record.missionId}`)}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-bold"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
          <Link to="/hangar" className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200">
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
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#040810] p-4 text-white">
      <div className="ny-panel-metallic w-full max-w-md rounded-2xl p-6 text-center border-rose-500/45">
        <AlertTriangle className="mx-auto h-11 w-11 text-rose-400" />
        <div className="mt-2 text-xs font-bold tracking-[0.2em] text-rose-400 uppercase">Flight Failed</div>
        <h1 className="font-heading mt-1 text-2xl font-black text-white">
          {lastFlightSummary?.crashReason || 'Aircraft Impact'}
        </h1>

        <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-slate-950/70 p-4 text-xs text-left">
          <div className="flex justify-between"><span className="text-slate-400">Mission</span><strong className="text-white">{rec?.missionName ?? 'Sortie'}</strong></div>
          <div className="flex justify-between"><span className="text-slate-400">Duration</span><strong className="text-white">{rec?.durationSec ?? 0}s</strong></div>
          <div className="flex justify-between"><span className="text-slate-400">Last Checkpoint</span><strong className="text-amber-300">Waypoint {lastFlightSummary?.lastCheckpoint ?? '01'}</strong></div>
          <div className="pt-1 text-cyan-200">
            <strong>Tip:</strong> {lastFlightSummary?.recoveryTip ?? 'Pull nose up earlier and maintain speed above 320 km/h.'}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate(`/play?mode=${rec?.missionId ?? 'free-flight'}`)}
            className="ny-btn-gold flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs"
          >
            <RotateCcw className="h-4 w-4" /> Retry Mission
          </button>
          <Link to="/settings" className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/20 px-4 text-xs font-bold">
            <Settings className="h-4 w-4" /> Settings
          </Link>
          <Link to="/hangar" className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200">
            Hangar
          </Link>
        </div>
      </div>
    </div>
  );
};
