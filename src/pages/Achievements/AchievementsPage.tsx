import React, { useState } from 'react';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { ACHIEVEMENTS } from '../../data/gameCatalog';
import { useGameStore } from '../../store/useGameStore';
import type { AchievementDef } from '../../types/game';

export const AchievementsPage: React.FC = () => {
  const { achievements, profile, discoveredWaypoints, completedLessons } = useGameStore();
  const [filter, setFilter] = useState<'all' | AchievementDef['category']>('all');

  const list = filter === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === filter);
  const unlockedCount = Object.keys(achievements).length;

  const getProgress = (a: AchievementDef): number => {
    if (achievements[a.id]) return a.target;
    if (a.id.startsWith('club-')) return Math.min(a.target, profile.totalDistanceKm);
    if (a.id === 'sky-explorer') return discoveredWaypoints.length;
    if (a.id === 'academy-grad') return completedLessons.length;
    if (a.id === 'veteran-10') return Math.min(10, profile.totalFlights);
    if (a.id === 'master-nabhoyoddha') return Math.min(2800, profile.xp);
    return 0;
  };

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-amber-400 uppercase">Pilot Honors</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">
              Achievements ({unlockedCount} / {ACHIEVEMENTS.length})
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'flight', 'exploration', 'mastery', 'weather', 'stunt'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold capitalize ${
                  filter === cat ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-white/10 bg-slate-900/60 text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((a) => {
            const unlocked = achievements[a.id];
            const prog = getProgress(a);
            const pct = Math.min(100, Math.round((prog / Math.max(1, a.target)) * 100));
            return (
              <div
                key={a.id}
                className={`ny-glass rounded-2xl p-4 transition ${
                  unlocked ? 'border-amber-400/60 shadow-[0_0_24px_rgba(255,179,65,0.12)]' : 'opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${unlocked ? 'border-amber-400 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-slate-900 text-slate-500'}`}>
                      {unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-white">{a.title}</div>
                      <div className="font-devanagari text-[11px] text-amber-300">{a.titleHi}</div>
                    </div>
                  </div>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                    +{a.xpReward} XP
                  </span>
                </div>

                <p className="mt-2.5 text-xs text-slate-300">{a.description}</p>
                <div className="mt-2 text-[11px] text-slate-400">Condition: {a.conditionText}</div>

                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className={`h-full ${unlocked ? 'bg-emerald-400' : 'bg-cyan-400'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                    <span>{unlocked ? 'Unlocked' : `${pct}%`}</span>
                    {unlocked && (
                      <span className="flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> {new Date(unlocked.unlockedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
