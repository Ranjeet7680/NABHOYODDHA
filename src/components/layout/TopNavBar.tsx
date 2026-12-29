import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Cloud,
  CloudOff,
  Download,
  Globe,
  Maximize2,
  Menu,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import { computeRankAndLevel, PILOT_AVATARS } from '../../data/gameCatalog';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';

export const TopNavBar: React.FC = () => {
  const location = useLocation();
  const {
    profile,
    settings,
    cloudSync,
    notifications,
    dismissNotification,
    updateSettings,
    deferredInstallPrompt,
    setDeferredInstallPrompt,
  } = useGameStore();

  const t = useT(settings.general.language);
  const [showNotifs, setShowNotifs] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const avatar = PILOT_AVATARS.find((a) => a.id === profile.avatarId) ?? PILOT_AVATARS[0];
  const { nextLevelXp } = computeRankAndLevel(profile.xp);
  const prevLevelXp = (profile.level - 1) * 300;
  const xpPct = Math.min(100, Math.max(0, ((profile.xp - prevLevelXp) / Math.max(1, nextLevelXp - prevLevelXp)) * 100));

  const navLinks = [
    { to: '/hangar', label: 'Hangar' },
    { to: '/missions', label: t('selectMission') },
    { to: '/aircraft', label: t('aircraftHangar') },
    { to: '/world-map', label: t('worldMap') },
    { to: '/training', label: t('trainingAcademy') },
    { to: '/records', label: t('flightRecords') },
    { to: '/achievements', label: t('achievements') },
  ];

  const handleInstall = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    setDeferredInstallPrompt(null);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#040810]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-2 sm:px-5">
        {/* Left: Logo + Brand */}
        <Link to="/hangar" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <img src={logoImg} alt="Nabhoyoddha Logo" className="h-9 w-9 shrink-0 rounded-lg object-cover border border-amber-400/40" />
          <div className="leading-tight">
            <div className="font-heading text-sm xl:text-base font-extrabold tracking-wider text-white whitespace-nowrap">
              {t('brand')} <span className="font-devanagari text-amber-400 text-xs xl:text-sm font-bold">नभोयोद्धा</span>
            </div>
            <div className="hidden xl:block text-[10px] tracking-[0.2em] text-cyan-300/80 uppercase whitespace-nowrap">
              {t('studio')}
            </div>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex min-w-0 items-center gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar">
          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`shrink-0 whitespace-nowrap rounded-md px-2 xl:px-2.5 py-1.5 text-[11px] xl:text-xs font-semibold tracking-wide transition ${
                  active ? 'bg-amber-400/15 text-amber-300 border border-amber-400/40' : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Pilot Card + Cloud Status + Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/profile"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-slate-900/75 px-2.5 py-1.5 hover:border-cyan-400/50"
          >
            <span className="text-base shrink-0" role="img" aria-label={avatar.label}>{avatar.symbol}</span>
            <div className="hidden sm:block leading-tight">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap">
                <span>{profile.callsign}</span>
                <span className="text-[10px] text-amber-300">Lv.{profile.level}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-cyan-300">
                <span>{profile.rank}</span>
                <span className="inline-block h-1 w-12 overflow-hidden rounded-full bg-slate-700">
                  <span className="block h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                </span>
              </div>
            </div>
          </Link>

          {/* Cloud Status */}
          <div
            title={`Cloud save: ${cloudSync}`}
            className="hidden md:flex items-center gap-1 rounded-md border border-white/10 bg-slate-900/60 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider"
          >
            {cloudSync === 'synced' ? (
              <><Cloud className="h-3.5 w-3.5 text-emerald-400" /><span className="text-emerald-300">Cloud</span></>
            ) : cloudSync === 'syncing' ? (
              <><Cloud className="h-3.5 w-3.5 text-amber-300 animate-pulse" /><span className="text-amber-300">Sync</span></>
            ) : cloudSync === 'offline' ? (
              <><CloudOff className="h-3.5 w-3.5 text-rose-400" /><span className="text-rose-300">Offline</span></>
            ) : (
              <><CloudOff className="h-3.5 w-3.5 text-cyan-300" /><span className="text-cyan-300">Guest</span></>
            )}
          </div>

          {deferredInstallPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              title="Install App (PWA)"
              className="flex min-h-[38px] items-center gap-1 rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Install</span>
            </button>
          )}

          {/* Language toggle */}
          <button
            type="button"
            onClick={() =>
              updateSettings({
                general: {
                  ...settings.general,
                  language: settings.general.language === 'en' ? 'hi' : 'en',
                },
              })
            }
            title="Switch Language (EN / हिंदी)"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-md border border-white/15 bg-slate-900/75 px-2 text-xs font-bold text-cyan-300 hover:border-cyan-400/60"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{settings.general.language === 'en' ? 'EN' : 'हि'}</span>
          </button>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifs((v) => !v)}
              aria-label="Notifications"
              className="relative flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
              )}
            </button>
            {showNotifs && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-white/15 bg-[#071321] p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-cyan-300">
                  <span>FLIGHT NOTIFICATIONS</span>
                  <button type="button" onClick={() => setShowNotifs(false)}><X className="h-3.5 w-3.5" /></button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-400">All systems nominal. No unread alerts.</p>
                ) : (
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <div key={n.id} className="rounded-lg border border-white/10 bg-slate-900/80 p-2 text-xs">
                        <div className="flex justify-between font-bold text-amber-300">
                          <span>{n.title}</span>
                          <button type="button" onClick={() => dismissNotification(n.id)}>×</button>
                        </div>
                        <div className="text-slate-300 mt-0.5">{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={() => updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })}
            aria-label="Toggle Sound"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-slate-900/75 hover:border-cyan-400/60"
          >
            {settings.audio.muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>

          {/* Settings */}
          <Link
            to="/settings"
            aria-label="Settings"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-slate-900/75 text-slate-200 hover:border-amber-400/60"
          >
            <Settings className="h-4 w-4" />
          </Link>

          {/* Fullscreen */}
          <button
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
              else void document.exitFullscreen?.();
            }}
            aria-label="Toggle Fullscreen"
            className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenu((v) => !v)}
            aria-label="Menu"
            className="flex lg:hidden min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-white/15 bg-slate-900/75 text-white"
          >
            {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="lg:hidden max-h-[calc(100dvh-60px)] overflow-y-auto border-t border-white/10 bg-[#071321]/95 px-3 py-3 backdrop-blur-md grid grid-cols-2 gap-2">
          {[
            ...navLinks,
            { to: '/customize', label: 'Customize Jet' },
            { to: '/story', label: 'Story Mode' },
            { to: '/tdm', label: 'TDM 4v4 Arena' },
            { to: '/astrashala', label: 'Astrashala' },
            { to: '/profile', label: t('pilotProfile') },
            { to: '/settings', label: t('settings') },
            { to: '/help', label: t('help') },
            { to: '/about', label: t('about') },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenu(false)}
              className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400/50"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
};
