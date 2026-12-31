import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GuestImportModal } from '../components/auth/GuestImportModal';
import { FlightDeckLoader } from '../components/ui/FlightDeckLoader';
import { NotificationToast } from '../components/ui/NotificationToast';
import { syncBannerForRoute } from '../services/adsService';
import { AuthErrorPage, ForgotPasswordPage, ResetLinkSentPage, ResetPasswordPage } from '../pages/ForgotPassword/ForgotPasswordPages';
import { AboutPage, HelpPage, PrivacyPage, SystemStatusPage, TermsPage } from '../pages/Help/HelpAndSystemPages';
import { GameplayPage } from '../pages/Gameplay/GameplayPage';
import { LoadingPage } from '../pages/Loading/LoadingPage';
import { LoginPage } from '../pages/Login/LoginPage';
import { RegisterPage } from '../pages/Register/RegisterPage';
import { FlightFailedPage, MissionCompletePage } from '../pages/Results/ResultsPages';
import { SplashPage } from '../pages/Splash/SplashPage';
import { VerificationSuccessPage, VerifyEmailPage } from '../pages/VerifyEmail/VerifyEmailPages';
import { useGameStore } from '../store/useGameStore';

// Lazy-loaded heavy pages (3D Hangar, Three.js Gameplay, World Map, Settings, etc.)
const HangarPage = lazy(() => import('../pages/Hangar/HangarPage').then((m) => ({ default: m.HangarPage })));
const MissionsPage = lazy(() => import('../pages/Missions/MissionsPage').then((m) => ({ default: m.MissionsPage })));
const BriefingPage = lazy(() => import('../pages/Missions/BriefingPage').then((m) => ({ default: m.BriefingPage })));
const AircraftPage = lazy(() => import('../pages/Aircraft/AircraftPage').then((m) => ({ default: m.AircraftPage })));
const CustomizePage = lazy(() => import('../pages/Customize/CustomizePage').then((m) => ({ default: m.CustomizePage })));
const StoryLobbyPage = lazy(() => import('../pages/Story/StoryLobbyPage').then((m) => ({ default: m.StoryLobbyPage })));
const StoryMissionPage = lazy(() => import('../pages/Story/StoryMissionPage').then((m) => ({ default: m.StoryMissionPage })));
const OperationAgniPraharPage = lazy(() => import('../pages/Story/OperationAgniPraharPage').then((m) => ({ default: m.OperationAgniPraharPage })));
const AstrashalaPage = lazy(() => import('../pages/Astrashala/AstrashalaPage').then((m) => ({ default: m.AstrashalaPage })));
const AkashaYuddhaPage = lazy(() => import('../pages/Combat/AkashaYuddhaPage').then((m) => ({ default: m.AkashaYuddhaPage })));
const WorldMapPage = lazy(() => import('../pages/WorldMap/WorldMapPage').then((m) => ({ default: m.WorldMapPage })));
const TrainingPage = lazy(() => import('../pages/Training/TrainingPage').then((m) => ({ default: m.TrainingPage })));
const ProfilePage = lazy(() => import('../pages/Profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AchievementsPage = lazy(() => import('../pages/Achievements/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const FlightLogPage = lazy(() => import('../pages/FlightLog/FlightLogPage').then((m) => ({ default: m.FlightLogPage })));
const SettingsPage = lazy(() => import('../pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const TrailerPage = lazy(() => import('../pages/Trailer/TrailerPage').then((m) => ({ default: m.TrailerPage })));

const RouteFallback: React.FC = () => <FlightDeckLoader />;

const RequirePilotSession: React.FC<{ children: React.ReactElement; allowQueryGuest?: boolean }> = ({
  children,
  allowQueryGuest = false,
}) => {
  const { authMode, authReady, enterGuestMode } = useGameStore();
  const wantsQueryGuest =
    allowQueryGuest &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('guest') === '1';

  useEffect(() => {
    if (authMode === 'none' && wantsQueryGuest) {
      enterGuestMode();
    }
  }, [authMode, wantsQueryGuest, enterGuestMode]);

  if (wantsQueryGuest) {
    return children;
  }
  if (!authReady) return <RouteFallback />;
  if (authMode === 'none') {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const RouteAdSync: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    void syncBannerForRoute(pathname);
  }, [pathname]);
  return null;
};

const ROUTE_META: Record<string, { title: string; desc: string }> = {
  '/': {
    title: 'NABHOYODDHA (नभोयोद्धा) — 3D Fighter Jet Simulator | SKYROOT Gaming',
    desc: 'Play NABHOYODDHA, a free 3D WebGL 2 arcade fighter jet and aerial combat simulator across Nila Coast, Maya City, and Kaalgarh Island.',
  },
  '/play': {
    title: 'Free Flight & Aerial Missions — NABHOYODDHA',
    desc: 'Launch directly into 3D supersonic flight over Nila Coast, Vayu Field, Setu Bridge, and Maya City in WebGL 2.',
  },
  '/story/agni-prahar': {
    title: 'Operation Agni Prahar (Mission 02) — NABHOYODDHA',
    desc: 'Play Operation Agni Prahar against Black Vortex forces on Kaalgarh Island with interactive boss objectives and radio dialogue.',
  },
  '/missions': {
    title: 'Missions & Circuits — NABHOYODDHA',
    desc: 'Choose Free Flight, Canyon Run, Time Trial, Stunt Display, Formation Flight, and Graphics Evolution circuits.',
  },
  '/aircraft': {
    title: 'World Aircraft Collection — NABHOYODDHA',
    desc: 'Inspect and select original twin-engine stealth, multirole, and experimental fighter jets in 3D.',
  },
  '/world-map': {
    title: 'Nila Coast 96x96 km Tactical Map — NABHOYODDHA',
    desc: 'Explore 45 waypoints across Maya City, Surya Airbase, Kaalgarh Island, Hima Peaks, and Nila Sea.',
  },
  '/tdm': {
    title: 'Akasha Yuddha 4v4 Aerial Combat — NABHOYODDHA',
    desc: 'Team-based 4v4 tactical aerial combat arena modes with AI wingmen and destructible fortress targets.',
  },
  '/settings': {
    title: 'Graphics, Controls & Sensor Settings — NABHOYODDHA',
    desc: 'Configure quality presets, visual filters, keyboard/mouse/gamepad bindings, HUD layout, and mobile gyro sensors.',
  },
  '/about': {
    title: 'About SKYROOT Gaming Technology & NEXORA Team — NABHOYODDHA',
    desc: 'Learn about NABHOYODDHA, engineered with React 19, Three.js WebGL 2, GLSL shaders, Firebase, and Capacitor Android.',
  },
  '/help': {
    title: 'Flight Manual & Controls Guide — NABHOYODDHA',
    desc: 'Complete flight controls, HUD symbology, weather presets, and mobile/PC setup reference for NABHOYODDHA.',
  },
};

const RouteSeoSync: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = ROUTE_META[pathname] ?? ROUTE_META['/'];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', meta.desc);
    const canonEl = document.querySelector('link[rel="canonical"]');
    if (canonEl) {
      canonEl.setAttribute('href', `https://nabhoyoddha.vercel.app${pathname === '/' ? '/' : pathname}`);
    }
  }, [pathname]);
  return null;
};

export const AppRouter: React.FC = () => {
  const { settings } = useGameStore();
  const rootClasses = [
    settings.accessibility.reducedMotion ? 'reduced-motion' : '',
    settings.accessibility.highContrast ? 'high-contrast' : '',
    settings.accessibility.largerText ? 'large-text' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      <BrowserRouter>
        <RouteAdSync />
        <RouteSeoSync />
        <NotificationToast />
        <GuestImportModal />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Startup & Auth */}
            <Route path="/" element={<SplashPage />} />
            <Route path="/splash" element={<SplashPage />} />
            <Route path="/loading" element={<LoadingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-link-sent" element={<ResetLinkSentPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/auth/action" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/verification-success" element={<VerificationSuccessPage />} />
            <Route path="/auth-error" element={<AuthErrorPage />} />

            {/* Protected Pilot Routes (Guest or Authenticated) */}
            <Route path="/hangar" element={<RequirePilotSession allowQueryGuest><HangarPage /></RequirePilotSession>} />
            <Route path="/missions" element={<RequirePilotSession allowQueryGuest><MissionsPage /></RequirePilotSession>} />
            <Route path="/briefing/:modeId" element={<RequirePilotSession allowQueryGuest><BriefingPage /></RequirePilotSession>} />
            <Route path="/aircraft" element={<RequirePilotSession allowQueryGuest><AircraftPage /></RequirePilotSession>} />
            <Route path="/customize" element={<RequirePilotSession allowQueryGuest><CustomizePage /></RequirePilotSession>} />
            <Route path="/story" element={<RequirePilotSession allowQueryGuest><StoryLobbyPage /></RequirePilotSession>} />
            <Route path="/story/agni-prahar" element={<RequirePilotSession allowQueryGuest><OperationAgniPraharPage /></RequirePilotSession>} />
            <Route path="/story/play/:chapterId" element={<RequirePilotSession allowQueryGuest><StoryMissionPage /></RequirePilotSession>} />
            <Route path="/astrashala" element={<RequirePilotSession allowQueryGuest><AstrashalaPage /></RequirePilotSession>} />
            <Route path="/tdm" element={<RequirePilotSession allowQueryGuest><AkashaYuddhaPage /></RequirePilotSession>} />
            <Route path="/world-map" element={<RequirePilotSession allowQueryGuest><WorldMapPage /></RequirePilotSession>} />
            <Route path="/training" element={<RequirePilotSession allowQueryGuest><TrainingPage /></RequirePilotSession>} />
            <Route path="/play" element={<RequirePilotSession allowQueryGuest><GameplayPage /></RequirePilotSession>} />
            <Route path="/profile" element={<RequirePilotSession allowQueryGuest><ProfilePage /></RequirePilotSession>} />
            <Route path="/achievements" element={<RequirePilotSession allowQueryGuest><AchievementsPage /></RequirePilotSession>} />
            <Route path="/records" element={<RequirePilotSession allowQueryGuest><FlightLogPage /></RequirePilotSession>} />
            <Route path="/settings" element={<RequirePilotSession allowQueryGuest><SettingsPage /></RequirePilotSession>} />
            <Route path="/results/complete" element={<RequirePilotSession><MissionCompletePage /></RequirePilotSession>} />
            <Route path="/results/failed" element={<RequirePilotSession><FlightFailedPage /></RequirePilotSession>} />

            {/* Public Documentation & System Pages */}
            <Route path="/trailer" element={<TrailerPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/offline" element={<SystemStatusPage kind="offline" />} />
            <Route path="/unsupported-browser" element={<SystemStatusPage kind="unsupported" />} />
            <Route path="/webgl-error" element={<SystemStatusPage kind="webgl" />} />
            <Route path="/network-error" element={<SystemStatusPage kind="network" />} />
            <Route path="*" element={<SystemStatusPage kind="404" />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </div>
  );
};
