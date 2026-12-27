import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Search, Trophy } from 'lucide-react';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { useGameStore } from '../../store/useGameStore';

export const FlightLogPage: React.FC = () => {
  const navigate = useNavigate();
  const { flights, setSelectedMission } = useGameStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'completed' | 'failed' | 'competitive' | 'assisted'>('all');
  const [sort, setSort] = useState<'newest' | 'speed' | 'distance' | 'xp'>('newest');

  const filtered = useMemo(() => {
    return flights
      .filter((f) => {
        if (search && !f.missionName.toLowerCase().includes(search.toLowerCase())) return false;
        if (filter === 'completed' && f.result !== 'completed') return false;
        if (filter === 'failed' && f.result !== 'failed') return false;
        if (filter === 'competitive' && f.assisted) return false;
        if (filter === 'assisted' && !f.assisted) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === 'speed') return b.maxSpeedKmh - a.maxSpeedKmh;
        if (sort === 'distance') return b.distanceKm - a.distanceKm;
        if (sort === 'xp') return b.xpEarned - a.xpEarned;
        return b.timestamp.localeCompare(a.timestamp);
      });
  }, [flights, search, filter, sort]);

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">Pilot Flight Log</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-black text-white">Flight Records</h1>
          </div>
          <div className="text-xs text-slate-400">
            Competitive runs are tracked separately from flight-assisted runs.
          </div>
        </div>

        {/* Search / Filter / Sort Bar */}
        <div className="ny-glass flex flex-wrap items-center gap-3 rounded-2xl p-3.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mission..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-slate-950/80 pl-9 pr-3 text-white"
            />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3">
            <option value="all">All Flights</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed / Crashed</option>
            <option value="competitive">Competitive (Manual)</option>
            <option value="assisted">Assisted / Autopilot</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950/80 px-3">
            <option value="newest">Sort: Newest</option>
            <option value="speed">Sort: Max Speed</option>
            <option value="distance">Sort: Distance</option>
            <option value="xp">Sort: XP Earned</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="ny-glass rounded-2xl p-8 text-center text-sm text-slate-400">
            No matching flight records found. Complete a sortie to log your telemetry.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((f) => (
              <div key={f.id} className="ny-glass flex flex-wrap items-center justify-between gap-4 rounded-xl p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading text-sm font-bold text-white">{f.missionName}</span>
                    {f.personalBest && (
                      <span className="flex items-center gap-1 rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        <Trophy className="h-3 w-3" /> PB
                      </span>
                    )}
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${f.assisted ? 'bg-cyan-500/15 text-cyan-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                      {f.assisted ? 'Assisted' : 'Manual'}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-400">
                    {new Date(f.timestamp).toLocaleString()} · {f.liveryId} · {f.checkpointsCompleted}/{f.totalCheckpoints} gates
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 font-mono">
                  <div><span className="text-slate-400">TIME</span> <strong className="text-white">{f.durationSec}s</strong>{f.penaltiesSec > 0 ? ` (+${f.penaltiesSec}s)` : ''}</div>
                  <div><span className="text-slate-400">DIST</span> <strong className="text-cyan-300">{f.distanceKm} km</strong></div>
                  <div><span className="text-slate-400">MAX</span> <strong className="text-amber-300">{f.maxSpeedKmh} km/h</strong></div>
                  <div className={f.result === 'completed' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {f.result.toUpperCase()} (+{f.xpEarned} XP)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMission(f.missionId);
                      navigate(`/play?mode=${f.missionId}`);
                    }}
                    className="flex min-h-[38px] items-center gap-1 rounded-lg bg-amber-400 px-3 font-sans font-bold text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Retry
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
