import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Coins,
  Compass,
  FileText,
  Film,
  Gem,
  Globe,
  GraduationCap,
  HelpCircle,
  Mail,
  Map as MapIcon,
  Package,
  Plane,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import sunsetCoastImg from '../../assets/art-sunset-coast.jpg';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { LobbyModeBrowserModal } from '../../components/lobby/LobbyModeBrowserModal';
import { LobbyModals, type LobbyModalKind } from '../../components/lobby/LobbyModals';
import type { LobbyCategoryId } from '../../game/combat/CombatCatalog';
import { AIRCRAFT_BY_ID, WORLD_AIRCRAFT } from '../../game/aircraft/AircraftRegistry';
import {
  computeRankAndLevel,
  MISSION_BRIEFINGS,
  PILOT_AVATARS,
} from '../../data/gameCatalog';
import { GAME_MODES } from '../../data/worldData';
import { computeRankTitleFromRp } from '../../game/progression/LobbyProgression';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';
import type { SquadModeId } from '../../types/game';

export const HangarPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    activeAircraftConfig,
    settings,
    selectedMission,
    lobbyState,
    notifications,
    updateSettings,
    setSquadMode,
    claimDailyMission,
  } = useGameStore();
  const t = useT(settings.general.language);

  const [activeModal, setActiveModal] = useState<LobbyModalKind>(null);
  const [modeBrowserOpen, setModeBrowserOpen] = useState(false);
  const [modeBrowserCat, setModeBrowserCat] = useState<LobbyCategoryId>('multiplayer');

  const openPlaylist = (cat: LobbyCategoryId) => {
    setModeBrowserCat(cat);
    setModeBrowserOpen(true);
  };

  const aircraft = AIRCRAFT_BY_ID[profile.selectedAircraft] ?? WORLD_AIRCRAFT[0];
  const activeMode = GAME_MODES.find((m) => m.id === selectedMission) ?? GAME_MODES[0];
  const briefing = MISSION_BRIEFINGS[activeMode.id];
  const avatar = PILOT_AVATARS.find((a) => a.id === profile.avatarId) ?? PILOT_AVATARS[0];
  const { nextLevelXp } = computeRankAndLevel(profile.xp);
  const prevLevelXp = (profile.level - 1) * 300;
  const xpPct = Math.min(
    100,
    Math.max(0, ((profile.xp - prevLevelXp) / Math.max(1, nextLevelXp - prevLevelXp)) * 100),
  );
  const { title: rankTitle, nextFloor: nextRpFloor } = computeRankTitleFromRp(lobbyState.rankPoints);
  const rpPct = Math.min(100, Math.round((lobbyState.rankPoints / Math.max(1, nextRpFloor)) * 100));
  const dailyDoneCount = lobbyState.dailyMissions.filter((m) => m.progress >= m.target).length;

  return (
    <div className="scrollable-page relative flex min-h-[100dvh] w-screen flex-col justify-between overflow-x-hidden bg-[#040a14] text-white">
      {/* Full-Bleed Live 3D Hangar Scene (VY-01 + Articulated Pilot Character) */}
      <div className="fixed inset-0 z-0">
        <JetPreviewCanvas
          aircraftId={aircraft.id}
          liveryId={profile.selectedLivery}
          customization={activeAircraftConfig}
          interactive
          backdropMode="hangar"
          cameraPreset="lobby"
          autoRotate={false}
          showPilot
          reducedMotion={settings.accessibility.reducedMotion}
        />
        {/* Subtle edge vignettes keeping center crisp */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040a14]/85 via-transparent to-[#040a14]/90" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-72 bg-gradient-to-r from-[#040a14]/65 to-transparent hidden lg:block" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-96 bg-gradient-to-l from-[#040a14]/75 to-transparent hidden lg:block" />
      </div>

      {/* COMPACT BATTLE-ROYALE TOP BAR (Single-row in landscape) */}
      <header className="relative z-20 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b border-white/10 bg-[#050e1c]/80 px-2.5 py-1 sm:px-6 sm:py-1.5 backdrop-blur-md">
        {/* Left: Pilot Card + Level + XP Bar */}
        <Link
          to="/profile"
          className="flex shrink-0 items-center gap-2 rounded-xl border border-[#55E6FF]/35 bg-[#071321]/90 px-2 py-1 transition hover:border-[#FFB341] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
        >
          <div className="flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-lg border border-amber-400/50 bg-slate-900 text-sm lg:text-lg">
            <span role="img" aria-label={avatar.label}>{avatar.symbol}</span>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1 text-[11px] lg:text-xs font-black tracking-wide text-white">
              <span>{profile.callsign}</span>
              <span className="hidden sm:inline rounded bg-cyan-500/20 px-1 py-0.5 text-[9px] font-bold text-[#55E6FF]">
                [{lobbyState.clanTag}]
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[9px] text-slate-300">
              <span className="font-bold text-[#FFB341]">Lv.{profile.level}</span>
              <span className="inline-block h-1 w-12 sm:w-16 lg:w-24 overflow-hidden rounded-full bg-slate-800">
                <span className="block h-full bg-gradient-to-r from-[#FFB341] to-amber-200" style={{ width: `${xpPct}%` }} />
              </span>
              <span className="hidden xl:inline tabular-nums text-[9px] text-slate-400">
                {profile.xp.toLocaleString()} / {nextLevelXp.toLocaleString()}
              </span>
            </div>
          </div>
        </Link>

        {/* Center Brand Crest */}
        <div className="hidden md:flex items-center gap-2.5">
          <img
            src={logoImg}
            alt="NABHOYODDHA"
            className="h-9 w-9 rounded-lg border border-amber-400/55 object-cover"
          />
          <div className="text-center leading-tight">
            <div className="font-heading text-lg font-black tracking-[0.16em] italic text-white">
              NABHOYODDHA
            </div>
            <div className="text-[9px] font-bold tracking-[0.26em] text-[#55E6FF] uppercase">
              SKYROOT GAMING TECH
            </div>
          </div>
        </div>

        {/* Right: Currencies, Squad, Mail, Alerts, Language, Settings */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setActiveModal('store')}
            title="Earned Flight Coins"
            className="flex min-h-[34px] lg:min-h-[38px] items-center gap-1 rounded-lg border border-amber-400/40 bg-[#071321]/90 px-2 text-[11px] lg:text-xs font-black text-amber-300 hover:border-amber-300"
          >
            <Coins className="h-3.5 w-3.5" />
            <span className="tabular-nums">{lobbyState.coins.toLocaleString()}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('store')}
            title="SKYROOT Diamonds"
            className="flex min-h-[34px] lg:min-h-[38px] items-center gap-1 rounded-lg border border-cyan-400/40 bg-[#071321]/90 px-2 text-[11px] lg:text-xs font-black text-cyan-200 hover:border-cyan-300"
          >
            <Gem className="h-3.5 w-3.5" />
            <span className="tabular-nums">{lobbyState.diamonds.toLocaleString()}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('friends')}
            aria-label="Squad Wingmen"
            className="hidden md:flex min-h-[34px] lg:min-h-[38px] min-w-[34px] lg:min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#071321]/85 text-slate-200 hover:border-cyan-400"
          >
            <Users className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('mail')}
            aria-label="Command Inbox"
            className="relative hidden md:flex min-h-[34px] lg:min-h-[38px] min-w-[34px] lg:min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#071321]/85 text-slate-200 hover:border-cyan-400"
          >
            <Mail className="h-4 w-4" />
            {lobbyState.mailUnreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FFB341]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('notifications')}
            aria-label="Notifications"
            className="relative flex min-h-[34px] lg:min-h-[38px] min-w-[34px] lg:min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#071321]/85 text-slate-200 hover:border-cyan-400"
          >
            <Bell className="h-4 w-4" />
            {notifications.length > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                general: { ...settings.general, language: settings.general.language === 'en' ? 'hi' : 'en' },
              })
            }
            aria-label="Toggle Language"
            className="flex min-h-[34px] lg:min-h-[38px] items-center gap-1 rounded-lg border border-white/15 bg-[#071321]/85 px-2 text-[10px] lg:text-[11px] font-bold text-[#55E6FF] hover:border-cyan-300"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{settings.general.language === 'en' ? 'EN' : 'हि'}</span>
          </button>

          <Link
            to="/trailer"
            aria-label="Official Gameplay Trailer"
            title="Watch Official Gameplay Trailer"
            className="hidden sm:flex min-h-[34px] lg:min-h-[38px] items-center gap-1 rounded-lg border border-[#FFB341]/45 bg-[#071321]/85 px-2 text-[10px] lg:text-[11px] font-bold text-[#FFB341] hover:border-[#55E6FF] hover:text-white"
          >
            <Film className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">TRAILER</span>
          </Link>

          <Link
            to="/settings"
            aria-label="Settings"
            className="flex min-h-[34px] lg:min-h-[38px] min-w-[34px] lg:min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#071321]/85 text-slate-200 hover:border-cyan-400"
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* CENTRAL ARENA HUD: LEFT COMMAND RAIL · OPEN 3D HANGAR · RIGHT SORTIE STACK */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-2.5 sm:gap-4 px-2.5 py-2 sm:px-6 landscape:flex-row landscape:items-stretch lg:flex-row lg:items-center lg:py-4 pointer-events-none">
        {/* LEFT RAIL: Compact vertical scroll rail in landscape, horizontal strip in portrait */}
        <section className="pointer-events-auto flex flex-col gap-1 sm:gap-1.5 landscape:w-44 landscape:justify-center lg:w-56">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto landscape:grid landscape:grid-cols-1 lg:grid lg:grid-cols-1">
            <button
              type="button"
              onClick={() => setActiveModal('store')}
              className="group flex min-h-[34px] lg:min-h-[54px] shrink-0 items-center gap-2 lg:gap-3 rounded-xl border border-[#55E6FF]/45 bg-[#061425]/82 px-2.5 lg:px-3.5 text-left backdrop-blur-md transition hover:border-[#FFB341] hover:bg-[#0b1f38]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
            >
              <ShoppingBag className="h-3.5 w-3.5 lg:h-5 lg:w-5 shrink-0 text-[#FFB341]" />
              <div className="whitespace-nowrap">
                <div className="font-heading text-[10px] lg:text-sm font-black tracking-wider text-white">STORE</div>
                <div className="hidden lg:block text-[10px] text-slate-400">Flares &amp; Liveries</div>
              </div>
            </button>

            <Link
              to="/missions"
              className="group flex min-h-[34px] lg:min-h-[54px] shrink-0 items-center gap-2 lg:gap-3 rounded-xl border border-[#55E6FF]/45 bg-[#061425]/82 px-2.5 lg:px-3.5 backdrop-blur-md transition hover:border-[#FFB341] hover:bg-[#0b1f38]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
            >
              <Target className="h-3.5 w-3.5 lg:h-5 lg:w-5 shrink-0 text-[#55E6FF]" />
              <div className="whitespace-nowrap">
                <div className="font-heading text-[10px] lg:text-sm font-black tracking-wider text-white">MISSIONS</div>
                <div className="hidden lg:block text-[10px] text-slate-400">7 Aerial Modes</div>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setActiveModal('events')}
              className="group flex min-h-[34px] lg:min-h-[54px] shrink-0 items-center gap-2 lg:gap-3 rounded-xl border border-[#55E6FF]/45 bg-[#061425]/82 px-2.5 lg:px-3.5 text-left backdrop-blur-md transition hover:border-[#FFB341] hover:bg-[#0b1f38]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
            >
              <Calendar className="h-3.5 w-3.5 lg:h-5 lg:w-5 shrink-0 text-[#FFB341]" />
              <div className="whitespace-nowrap">
                <div className="font-heading text-[10px] lg:text-sm font-black tracking-wider text-white">EVENTS</div>
                <div className="hidden lg:block text-[10px] text-emerald-300">Live Dawn Ops</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('inventory')}
              className="group flex min-h-[34px] lg:min-h-[54px] shrink-0 items-center gap-2 lg:gap-3 rounded-xl border border-[#55E6FF]/45 bg-[#061425]/82 px-2.5 lg:px-3.5 text-left backdrop-blur-md transition hover:border-[#FFB341] hover:bg-[#0b1f38]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
            >
              <Package className="h-3.5 w-3.5 lg:h-5 lg:w-5 shrink-0 text-[#43E99A]" />
              <div className="whitespace-nowrap">
                <div className="font-heading text-[10px] lg:text-sm font-black tracking-wider text-white">INVENTORY</div>
                <div className="hidden lg:block text-[10px] text-slate-400">{lobbyState.unlockedItemIds.length} Items Owned</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openPlaylist('multiplayer')}
              className="flex min-h-[34px] lg:min-h-[54px] shrink-0 items-center justify-between gap-1.5 rounded-xl border border-[#42E8FF]/60 bg-gradient-to-r from-[#07213d]/92 via-[#0d2238]/88 to-[#2b140d]/90 px-2.5 lg:px-3 text-left backdrop-blur-md transition hover:border-[#FFB83D]"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Swords className="h-3.5 w-3.5 lg:h-4 lg:w-4 shrink-0 text-[#FFB341]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-heading text-[10px] lg:text-[11px] font-black tracking-wide text-white">
                    COMBAT OPS
                  </div>
                  <div className="hidden lg:block truncate text-[9px] font-bold text-[#55E6FF]">
                    TDM · BR · Modes
                  </div>
                </div>
              </div>
              <span className="hidden xl:inline shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                15+
              </span>
            </button>
          </div>

          {/* Secondary Utility Chips preserving all existing modules */}
          <div className="no-scrollbar flex gap-1 overflow-x-auto landscape:grid landscape:grid-cols-2 lg:grid lg:grid-cols-2 lg:pt-1">
            {[
              { to: '/astrashala', icon: Swords, label: 'Astrashala' },
              { to: '/world-map', icon: MapIcon, label: 'Map' },
              { to: '/training', icon: GraduationCap, label: 'Academy' },
              { to: '/records', icon: FileText, label: 'Records' },
              { to: '/achievements', icon: Award, label: 'Awards' },
              { to: '/help', icon: HelpCircle, label: 'Manual' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-[26px] lg:min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#050d18]/75 px-2 text-[9px] lg:text-[11px] font-semibold text-slate-300 whitespace-nowrap hover:border-cyan-400/50 hover:text-white"
                >
                  <Icon className="h-3 w-3 lg:h-3.5 lg:w-3.5 text-[#55E6FF]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* CENTER SPACER FOR 3D PILOT + VY-01 VIEWPORT */}
        <section className="flex min-h-[180px] landscape:min-h-0 flex-1 flex-col items-center justify-end pb-1 lg:min-h-[420px]">
          <div className="pointer-events-auto rounded-full border border-white/15 bg-[#050e1c]/75 px-3 py-0.5 text-[10px] sm:text-[11px] text-slate-200 backdrop-blur-md">
            <span className="font-bold text-[#FFB341]">{aircraft.code}</span> · {aircraft.name} · Drag 3D View
          </div>
        </section>

        {/* RIGHT STACK: Season Pass, Daily Missions, Rank RP, Selected Mission, START FLIGHT */}
        <section className="pointer-events-auto flex w-full flex-col gap-2 landscape:w-64 landscape:justify-end landscape:overflow-y-auto no-scrollbar sm:landscape:w-72 lg:w-[340px]">
          {/* Season Pass: Rise of Garuda */}
          <Link
            to="/story"
            className="[@media(max-height:460px)]:hidden group flex items-center justify-between rounded-xl border border-[#FFB341]/55 bg-gradient-to-r from-[#091a2e]/90 via-[#182638]/88 to-[#2b2011]/85 px-4 py-3 backdrop-blur-md transition hover:border-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB341]"
          >
            <div>
              <div className="text-[10px] font-bold tracking-[0.2em] text-[#FFB341] uppercase">
                SEASON PASS · TIER {lobbyState.seasonTier}/30
              </div>
              <div className="font-heading text-sm font-black tracking-wide text-white">
                SEASON 01: RISE OF GARUDA
              </div>
            </div>
            <div className="flex items-center gap-1 text-amber-300">
              <Sparkles className="h-5 w-5" />
              <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </div>
          </Link>

          {/* Daily Missions Card */}
          <div className="[@media(max-height:460px)]:hidden rounded-xl border border-[#55E6FF]/35 bg-[#061425]/84 p-2.5 lg:p-3.5 backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
              <span className="tracking-wider text-[#55E6FF] uppercase">DAILY MISSIONS</span>
              <span className="text-slate-300">{dailyDoneCount} / 3 Completed</span>
            </div>
            <div className="space-y-1.5">
              {lobbyState.dailyMissions.map((m) => {
                const done = m.progress >= m.target;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#040c17]/75 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          done ? 'text-[#43E99A]' : 'text-slate-600'
                        }`}
                      />
                      <span className={`truncate ${done ? 'text-white font-semibold' : 'text-slate-400'}`}>
                        {m.label}
                      </span>
                    </div>
                    {done && !m.claimed ? (
                      <button
                        type="button"
                        onClick={() => claimDailyMission(m.id)}
                        className="shrink-0 rounded bg-[#FFB341] px-2 py-0.5 text-[10px] font-black text-[#071321] hover:brightness-110"
                      >
                        Claim +{m.xpReward}
                      </button>
                    ) : (
                      <span className="shrink-0 text-[10px] font-bold text-[#FFB341]">
                        {m.claimed ? 'Claimed ✓' : `+${m.xpReward} XP`}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rank & RP Card (overflow-safe) */}
          <div className="[@media(max-height:460px)]:hidden flex items-center gap-2.5 rounded-xl border border-amber-400/35 bg-[#061425]/86 px-3.5 py-2.5 backdrop-blur-md">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-[#FFB341] shadow-[0_0_14px_rgba(255,179,65,0.28)]">
              <Award className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[9px] font-bold tracking-[0.18em] text-slate-400 uppercase">RANK</div>
                  <div className="font-heading text-[11px] font-black tracking-wide text-white truncate">{rankTitle}</div>
                </div>
                <div className="shrink-0 text-right font-mono text-[10px] font-bold text-[#FFB341] tabular-nums">
                  {lobbyState.rankPoints.toLocaleString()}/{nextRpFloor.toLocaleString()}
                </div>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-[#FFB341] to-amber-200 transition-all"
                  style={{ width: `${rpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* COD Warzone-Style Quick Playlist Pills */}
          <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-[#050e1c]/88 p-1.5 text-[9px] font-black uppercase">
            {[
              { id: 'multiplayer' as LobbyCategoryId, label: 'MP' },
              { id: 'battle-royale' as LobbyCategoryId, label: 'BR 32' },
              { id: 'special' as LobbyCategoryId, label: 'SPECIAL' },
              { id: 'ranked' as LobbyCategoryId, label: 'RANKED' },
              { id: 'training' as LobbyCategoryId, label: 'TRAIN' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => openPlaylist(pill.id)}
                className="flex-1 rounded-lg border border-white/10 bg-[#081729] px-1.5 py-1.5 text-slate-200 transition hover:border-[#FFB83D] hover:text-[#FFE49A]"
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Selected Mission Card with Cinematic Sunset Runway Artwork + Solo / Duo / Squad */}
          <div className="relative overflow-hidden rounded-xl border border-[#55E6FF]/50 bg-[#061425]/88 p-2.5 lg:p-3.5 backdrop-blur-md">
            <img
              src={sunsetCoastImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-32"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040c17] via-[#061425]/80 to-[#061425]/65" />
            <div className="relative z-10">
              <div className="flex items-center justify-between text-[9px] lg:text-[10px] font-bold tracking-widest text-[#55E6FF] uppercase">
                <span>// SELECTED MISSION</span>
                <button
                  type="button"
                  onClick={() => openPlaylist('multiplayer')}
                  className="text-amber-300 hover:underline font-bold"
                >
                  Change Mode
                </button>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <div className="font-heading text-xs lg:text-sm font-black text-white">
                  {activeMode.num} {activeMode.name}
                </div>
                <span className="text-[10px] lg:text-[11px] font-bold text-[#FFB341]">+{briefing.xpReward} XP</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] lg:text-[11px] text-slate-200">
                <span>{briefing.departure}</span>
                <span className="font-mono text-cyan-300">{briefing.distanceKm} km</span>
              </div>

              {/* Solo / Duo / Squad AI Wingman Sortie Mode */}
              <div className="mt-1.5 lg:mt-2.5 flex items-center justify-between gap-1 rounded-lg border border-white/15 bg-[#040b15]/88 p-0.5 lg:p-1 text-[9px] lg:text-[10px] font-bold">
                {(['solo', 'duo', 'squad'] as SquadModeId[]).map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => setSquadMode(sq)}
                    className={`flex-1 rounded-md py-1 uppercase transition ${
                      lobbyState.squadMode === sq
                        ? 'bg-[#55E6FF]/20 text-[#55E6FF] border border-[#55E6FF]/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sq}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Gold START FLIGHT + Quick Runway Launch */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => navigate(`/play?mode=${activeMode.id}`)}
              className="col-span-3 ny-btn-gold ny-sheen relative flex min-h-[44px] lg:min-h-[54px] items-center justify-center gap-2 overflow-hidden rounded-xl font-heading text-xs sm:text-sm lg:text-base font-black tracking-[0.12em] text-[#071321] shadow-[0_0_26px_rgba(255,179,65,0.42)]"
            >
              <Play className="h-4 w-4 lg:h-5 lg:w-5 fill-current" />
              <span>{t('startFlight')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate(`/play?mode=${activeMode.id}&start=runway`)}
              title="Runway 14R Cold Start"
              className="flex min-h-[44px] lg:min-h-[54px] flex-col items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-1 text-[9px] lg:text-[10px] font-black tracking-wider text-emerald-200 hover:bg-emerald-500/25"
            >
              <BookOpen className="mb-0.5 h-3.5 w-3.5 hidden" />
              <span>RWY</span>
              <span>14R</span>
            </button>
          </div>
        </section>
      </main>

      {/* BOTTOM BAR: Hangar, Missions, Aircraft, Workshop, Clan */}
      <nav
        aria-label="Lobby Bottom Navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="relative z-20 border-t border-white/15 bg-[#050e1c]/90 backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-6">
          <Link
            to="/hangar"
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-[#FFB341] bg-[#FFB341]/10 px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-black tracking-wider text-[#FFB341] uppercase"
          >
            <Warehouse className="h-4 w-4 shrink-0" />
            <span>HANGAR</span>
          </Link>
          <Link
            to="/missions"
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-transparent px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-bold tracking-wider text-slate-300 uppercase transition hover:text-white hover:bg-white/5"
          >
            <Compass className="h-4 w-4 shrink-0 text-[#55E6FF]" />
            <span>MISSIONS</span>
          </Link>
          <Link
            to="/aircraft"
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-transparent px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-bold tracking-wider text-slate-300 uppercase transition hover:text-white hover:bg-white/5"
          >
            <Plane className="h-4 w-4 shrink-0 text-[#55E6FF]" />
            <span>AIRCRAFT</span>
          </Link>
          <Link
            to="/astrashala"
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-transparent px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-bold tracking-wider text-slate-300 uppercase transition hover:text-white hover:bg-white/5"
          >
            <Swords className="h-4 w-4 shrink-0 text-[#FFB341]" />
            <span>ASTRA</span>
          </Link>
          <Link
            to="/customize"
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-transparent px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-bold tracking-wider text-slate-300 uppercase transition hover:text-white hover:bg-white/5"
          >
            <Wrench className="h-4 w-4 shrink-0 text-[#FFB341]" />
            <span>CUSTOM</span>
          </Link>
          <button
            type="button"
            onClick={() => setActiveModal('clan')}
            className="flex min-h-[42px] lg:min-h-[54px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 border-t-2 border-transparent px-1 sm:px-2 font-heading text-[8px] sm:text-xs font-bold tracking-wider text-slate-300 uppercase transition hover:text-white hover:bg-white/5"
          >
            <Shield className="h-4 w-4 shrink-0 text-[#43E99A]" />
            <span>CLAN</span>
          </button>
        </div>
      </nav>

      {/* Modals for Store, Events, Inventory, Clan, Mail, Friends, Notifications */}
      <LobbyModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
      <LobbyModeBrowserModal
        open={modeBrowserOpen}
        initialCategory={modeBrowserCat}
        onClose={() => setModeBrowserOpen(false)}
      />
    </div>
  );
};
