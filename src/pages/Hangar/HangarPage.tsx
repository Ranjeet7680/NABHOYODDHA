import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  Map,
  Plane,
  Play,
  Settings,
  User,
} from 'lucide-react';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { AIRCRAFT_SPECS, LIVERIES, MISSION_BRIEFINGS } from '../../data/gameCatalog';
import { GAME_MODES } from '../../data/worldData';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';

export const HangarPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, settings, selectedMission, achievements } = useGameStore();
  const t = useT(settings.general.language);

  const aircraft = AIRCRAFT_SPECS[0];
  const livery = LIVERIES.find((l) => l.id === profile.selectedLivery) ?? LIVERIES[0];
  const activeMode = GAME_MODES.find((m) => m.id === selectedMission) ?? GAME_MODES[0];
  const briefing = MISSION_BRIEFINGS[activeMode.id];

  const tiles = [
    { to: '/missions', icon: Compass, label: t('selectMission'), sub: '7 Game Modes', accent: 'text-amber-300' },
    { to: '/aircraft', icon: Plane, label: t('aircraftHangar'), sub: livery.name, accent: 'text-cyan-300' },
    { to: '/world-map', icon: Map, label: t('worldMap'), sub: '48×48 km Nila Coast', accent: 'text-emerald-300' },
    { to: '/training', icon: GraduationCap, label: t('trainingAcademy'), sub: '8 Interactive Lessons', accent: 'text-sky-300' },
    { to: '/records', icon: FileText, label: t('flightRecords'), sub: `${profile.totalFlights} Flights Logged`, accent: 'text-amber-200' },
    { to: '/achievements', icon: Award, label: t('achievements'), sub: `${Object.keys(achievements).length}/30 Unlocked`, accent: 'text-yellow-300' },
    { to: '/profile', icon: User, label: t('pilotProfile'), sub: `${profile.rank} · Lv.${profile.level}`, accent: 'text-cyan-200' },
    { to: '/settings', icon: Settings, label: t('settings'), sub: '10 Categories', accent: 'text-slate-200' },
    { to: '/help', icon: HelpCircle, label: t('help'), sub: 'Handbook & Map PDFs', accent: 'text-teal-300' },
    { to: '/about', icon: Info, label: t('about'), sub: 'SKYROOT Credits', accent: 'text-slate-300' },
  ];

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />

      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 space-y-6">
        {/* Hero 3D Hangar Showcase + Launch Card */}
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="ny-panel-metallic relative h-[320px] sm:h-[400px] overflow-hidden rounded-2xl lg:col-span-8">
            <JetPreviewCanvas liveryId={profile.selectedLivery} interactive backdropMode="hangar" />

            {/* Top-left Aircraft HUD Tag */}
            <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-white/15 bg-[#040810]/75 px-3.5 py-2 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-[0.2em] text-cyan-300">{aircraft.code} · ACTIVE AIRFRAME</div>
              <div className="font-heading text-sm sm:text-base font-bold text-white">{aircraft.name}</div>
              <div className="text-[11px] text-amber-300">{livery.name} · Drag to Inspect 360°</div>
            </div>

            {/* Bottom-right Quick Stats */}
            <div className="pointer-events-none absolute bottom-4 right-4 hidden sm:flex gap-3 rounded-xl border border-white/10 bg-[#040810]/80 px-4 py-2 text-xs backdrop-blur-md">
              <div><span className="text-slate-400">TOP SPEED</span> <strong className="text-white ml-1">{aircraft.maxSpeedKmh} km/h</strong></div>
              <div><span className="text-slate-400">HOURS</span> <strong className="text-cyan-300 ml-1">{(profile.totalFlightTimeSec / 3600).toFixed(2)}h</strong></div>
              <div><span className="text-slate-400">DIST</span> <strong className="text-amber-300 ml-1">{profile.totalDistanceKm.toFixed(1)} km</strong></div>
            </div>
          </div>

          {/* Launch Deck */}
          <div className="ny-glass flex flex-col justify-between rounded-2xl p-5 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold tracking-widest text-amber-400">
                <span>READY FOR SORTIE</span>
                <span>{briefing.difficulty.toUpperCase()}</span>
              </div>
              <h1 className="font-heading mt-1.5 text-xl sm:text-2xl font-black text-white">
                {activeMode.num} · {activeMode.name}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{briefing.objective}</p>

              <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs">
                <div className="flex justify-between"><span className="text-slate-400">Departure</span><span className="font-semibold text-white">{briefing.departure}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Route Distance</span><span className="font-semibold text-cyan-300">{briefing.distanceKm} km</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Reward</span><span className="font-semibold text-amber-300">+{briefing.xpReward} XP</span></div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => navigate(`/play?mode=${activeMode.id}`)}
                className="ny-btn-gold ny-sheen relative flex min-h-[54px] w-full items-center justify-center gap-2.5 overflow-hidden rounded-xl font-heading text-base tracking-wider"
              >
                <Play className="h-5 w-5 fill-current" />
                {t('startFlight')}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to={`/briefing/${activeMode.id}`}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
                >
                  <BookOpen className="h-4 w-4" /> Briefing
                </Link>
                <Link
                  to="/missions"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-slate-200 hover:bg-white/10"
                >
                  Change Mode
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Main Menu Navigation Grid */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold tracking-[0.2em] text-cyan-300 uppercase">
              Command Deck Modules
            </h2>
            <span className="text-xs text-slate-400">SKYROOT Aviation Systems</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {tiles.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="ny-glass group flex min-h-[94px] flex-col justify-between rounded-xl p-3.5 transition hover:border-amber-400/50 hover:-translate-y-0.5"
                >
                  <Icon className={`h-5 w-5 ${item.accent}`} />
                  <div>
                    <div className="text-sm font-bold text-white group-hover:text-amber-200">{item.label}</div>
                    <div className="text-[11px] text-slate-400 truncate">{item.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
