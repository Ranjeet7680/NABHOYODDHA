import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Map, Plane, Play, Settings } from 'lucide-react';
import artValley from '../../assets/art-river-valley.jpg';
import artSunset from '../../assets/art-sunset-coast.jpg';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { MISSION_BRIEFINGS } from '../../data/gameCatalog';
import { GAME_MODES, ROUTES, WAYPOINT_BY_ID, type GameModeId } from '../../data/worldData';
import { useGameStore } from '../../store/useGameStore';

export const BriefingPage: React.FC = () => {
  const { modeId } = useParams();
  const navigate = useNavigate();
  const { progress, setSelectedMission } = useGameStore();

  const resolvedId = (GAME_MODES.some((m) => m.id === modeId) ? modeId : 'free-flight') as GameModeId;
  const mode = GAME_MODES.find((m) => m.id === resolvedId) ?? GAME_MODES[0];
  const brief = MISSION_BRIEFINGS[resolvedId];
  const route = ROUTES.find((r) => r.id === mode.routeId) ?? ROUTES[0];
  const prog = progress[resolvedId];
  const artwork = resolvedId === 'time-trial' || resolvedId === 'stunt-mode' ? artSunset : artValley;

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-5">
        <Link to="/missions" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Missions
        </Link>

        <div className="ny-panel-metallic overflow-hidden rounded-2xl">
          <div className="relative h-56 sm:h-72">
            <img src={artwork} alt={mode.name} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#040810] via-[#040810]/55 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs font-bold tracking-[0.22em] text-amber-400">
                  MISSION {mode.num} · {brief.difficulty.toUpperCase()}
                </div>
                <h1 className="font-heading text-2xl sm:text-4xl font-black text-white">{mode.name}</h1>
              </div>
              <div className="rounded-xl border border-amber-400/40 bg-slate-950/80 px-4 py-2 text-xs">
                Reward: <strong className="text-amber-300">+{brief.xpReward} XP</strong>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-12">
            <div className="md:col-span-7 space-y-4">
              <div>
                <h2 className="text-xs font-bold tracking-widest text-cyan-300 uppercase">Mission Objective</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{brief.objective}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Departure</div>
                  <div className="mt-0.5 font-bold text-white">{brief.departure}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Destination</div>
                  <div className="mt-0.5 font-bold text-white">{brief.destination}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Route Distance</div>
                  <div className="mt-0.5 font-bold text-cyan-300">{brief.distanceKm} km</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="text-slate-400">Weather</div>
                  <div className="mt-0.5 font-bold text-amber-200">{brief.weatherSummary}</div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 text-xs">
                <div className="font-bold text-cyan-300 uppercase mb-1">Required Controls</div>
                <div className="text-slate-300">{brief.controlsHint}</div>
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col justify-between space-y-4">
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
                <div className="text-xs font-bold tracking-widest text-amber-300 uppercase mb-2">
                  Route Waypoints ({route.name})
                </div>
                <div className="space-y-1.5 text-xs">
                  {route.waypointIds.map((id, i) => {
                    const wp = WAYPOINT_BY_ID[id];
                    return (
                      <div key={`${id}-${i}`} className="flex items-center justify-between text-slate-300">
                        <span><strong className="text-amber-300">{wp.id}</strong> {wp.name}</span>
                        <span className="text-[11px] text-slate-500">{wp.grid}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 border-t border-white/10 pt-2.5 text-xs text-slate-400">
                  Best Previous Result:{' '}
                  <strong className="text-white">
                    {prog?.bestTimeSec ? `${prog.bestTimeSec.toFixed(1)}s` : prog?.completions ? `${prog.completions} completed` : 'No attempts yet'}
                  </strong>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMission(resolvedId);
                    navigate(`/play?mode=${resolvedId}`);
                  }}
                  className="ny-btn-gold flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm"
                >
                  <Play className="h-4 w-4 fill-current" /> Start Mission
                </button>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <Link to="/aircraft" className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 font-semibold hover:bg-white/10">
                    <Plane className="h-3.5 w-3.5" /> Aircraft
                  </Link>
                  <Link to="/world-map" className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 font-semibold hover:bg-white/10">
                    <Map className="h-3.5 w-3.5" /> Map
                  </Link>
                  <Link to="/settings" className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 font-semibold hover:bg-white/10">
                    <Settings className="h-3.5 w-3.5" /> Settings
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
