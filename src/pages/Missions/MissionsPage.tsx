import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Sparkles, Star, Trophy } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { MISSION_BRIEFINGS } from '../../data/gameCatalog';
import { GAME_MODES } from '../../data/worldData';
import { useGameStore } from '../../store/useGameStore';

export const MissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { progress, selectedMission, setSelectedMission } = useGameStore();

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">Seven Ways to Fly</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">Select Mission</h1>
          </div>
          <Link to="/world-map" className="min-h-[44px] flex items-center rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200">
            Open Interactive World Map →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAME_MODES.map((m, idx) => {
            const brief = MISSION_BRIEFINGS[m.id];
            const prog = progress[m.id];
            const isSel = selectedMission === m.id;
            return (
              <div
                key={m.id}
                style={{ animationDelay: `${Math.min(idx * 45, 270)}ms` }}
                className={`ny-glass ny-card-hover ny-enter flex flex-col justify-between rounded-2xl p-5 ${
                  isSel ? 'border-amber-400/70 ny-pulse-glow' : 'hover:border-cyan-400/45'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold tracking-wider">
                    <span className="text-amber-400">{m.num} · {m.subtitle}</span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-cyan-200">
                      {brief.difficulty}
                    </span>
                  </div>
                  <h2 className="font-heading mt-2 text-lg font-extrabold text-white flex items-center gap-2">
                    {m.name}
                    {m.id === 'graphics-evolution' && <Sparkles className="h-4 w-4 text-amber-400" />}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{m.description}</p>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-2.5 text-[11px]">
                    <div><span className="text-slate-400">Distance:</span> <strong className="text-white">{brief.distanceKm} km</strong></div>
                    <div><span className="text-slate-400">Duration:</span> <strong className="text-white">{brief.estimatedDuration}</strong></div>
                    {prog?.bestTimeSec ? (
                      <div className="col-span-2 flex items-center gap-1 text-amber-300">
                        <Trophy className="h-3.5 w-3.5" /> Best: {prog.bestTimeSec.toFixed(1)}s
                      </div>
                    ) : (
                      <div className="col-span-2 text-slate-400">Reward: +{brief.xpReward} XP</div>
                    )}
                    {prog && prog.bestStars > 0 && (
                      <div className="col-span-2 flex items-center gap-1 text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-current" /> {prog.bestStars}/3 Stars
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMission(m.id);
                      navigate(`/briefing/${m.id}`);
                    }}
                    className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-slate-200 hover:bg-white/10"
                  >
                    Briefing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMission(m.id);
                      navigate(`/play?mode=${m.id}`);
                    }}
                    className="ny-btn-gold ny-sheen flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Launch
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
