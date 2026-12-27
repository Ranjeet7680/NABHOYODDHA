import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { GuestImportModal } from '../components/auth/GuestImportModal';
import { NotificationToast } from '../components/ui/NotificationToast';
import { syncBannerForRoute } from '../services/adsService';
import { AuthErrorPage, ForgotPasswordPage, ResetLinkSentPage, ResetPasswordPage } from '../pages/ForgotPassword/ForgotPasswordPages';
import { AboutPage, HelpPage, PrivacyPage, SystemStatusPage, TermsPage } from '../pages/Help/HelpAndSystemPages';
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
const WorldMapPage = lazy(() => import('../pages/WorldMap/WorldMapPage').then((m) => ({ default: m.WorldMapPage })));
const TrainingPage = lazy(() => import('../pages/Training/TrainingPage').then((m) => ({ default: m.TrainingPage })));
const GameplayPage = lazy(() => import('../pages/Gameplay/GameplayPage').then((m) => ({ default: m.GameplayPage })));
const ProfilePage = lazy(() => import('../pages/Profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AchievementsPage = lazy(() => import('../pages/Achievements/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const FlightLogPage = lazy(() => import('../pages/FlightLog/FlightLogPage').then((m) => ({ default: m.FlightLogPage })));
const SettingsPage = lazy(() => import('../pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const RouteFallback: React.FC = () => (
  <div className="flex h-[100dvh] w-screen items-center justify-center bg-[#040810] text-xs font-bold tracking-widest text-cyan-300">
    PREPARING FLIGHT DECK...
  </div>
);

const RequirePilotSession: React.FC<{ children: React.ReactElement; allowQueryGuest?: boolean }> = ({
  children,
  allowQueryGuest = false,
}) => {
  const { authMode, authReady, enterGuestMode } = useGameStore();
  if (!authReady) return <RouteFallback />;
  if (authMode === 'none') {
    if (allowQueryGuest && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('guest') === '1') {
      enterGuestMode();
      return children;
    }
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
            <Route path="/hangar" element={<RequirePilotSession><HangarPage /></RequirePilotSession>} />
            <Route path="/missions" element={<RequirePilotSession><MissionsPage /></RequirePilotSession>} />
            <Route path="/briefing/:modeId" element={<RequirePilotSession><BriefingPage /></RequirePilotSession>} />
            <Route path="/aircraft" element={<RequirePilotSession><AircraftPage /></RequirePilotSession>} />
            <Route path="/world-map" element={<RequirePilotSession><WorldMapPage /></RequirePilotSession>} />
            <Route path="/training" element={<RequirePilotSession><TrainingPage /></RequirePilotSession>} />
            <Route path="/play" element={<RequirePilotSession allowQueryGuest><GameplayPage /></RequirePilotSession>} />
            <Route path="/profile" element={<RequirePilotSession><ProfilePage /></RequirePilotSession>} />
            <Route path="/achievements" element={<RequirePilotSession><AchievementsPage /></RequirePilotSession>} />
            <Route path="/records" element={<RequirePilotSession><FlightLogPage /></RequirePilotSession>} />
            <Route path="/settings" element={<RequirePilotSession><SettingsPage /></RequirePilotSession>} />
            <Route path="/results/complete" element={<RequirePilotSession><MissionCompletePage /></RequirePilotSession>} />
            <Route path="/results/failed" element={<RequirePilotSession><FlightFailedPage /></RequirePilotSession>} />

            {/* Public Documentation & System Pages */}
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
