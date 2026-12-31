import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  Plane,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import bgLoginHangar from '../../assets/bg-login-hangar.jpg';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import { useT } from '../../locales/translations';
import { getFirebaseStatus } from '../../services/firebase';
import { useGameStore } from '../../store/useGameStore';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    authMode,
    authError,
    isOnline,
    clearAuthError,
    signInEmail,
    signInGoogle,
    enterGuestMode,
    settings,
    updateSettings,
  } = useGameStore();

  const t = useT(settings.general.language);
  const firebaseStatus = getFirebaseStatus();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    clearAuthError();
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) {
      setPrefersReduced(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }
  }, [clearAuthError]);

  useEffect(() => {
    if (authMode === 'firebase') navigate('/hangar', { replace: true });
  }, [authMode, navigate]);

  const reducedMotion = settings.accessibility.reducedMotion || prefersReduced;

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!email.trim() || !email.includes('@')) {
      setLocalError('Please enter a valid pilot email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await signInEmail(email.trim(), password, rememberMe);
      navigate('/hangar');
    } catch {
      // authError rendered via store
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      const completed = await signInGoogle(rememberMe);
      if (completed) {
        navigate('/hangar');
      }
    } catch {
      // authError rendered via store
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = () => {
    enterGuestMode();
    navigate('/hangar');
  };

  const displayError = localError || authError;

  const cloudBadge = !firebaseStatus.configured
    ? { label: 'LOCAL ONLY', tone: 'border-rose-400/40 bg-rose-950/75 text-rose-200', icon: CloudOff }
    : !isOnline
      ? { label: 'OFFLINE CACHE', tone: 'border-amber-400/45 bg-amber-950/75 text-amber-200', icon: CloudOff }
      : { label: 'CLOUD READY', tone: 'border-emerald-400/45 bg-emerald-950/70 text-emerald-200', icon: Cloud };
  const CloudIcon = cloudBadge.icon;

  return (
    <div
      className="scrollable-page relative flex min-h-[100dvh] w-screen flex-col overflow-x-hidden bg-gradient-to-br from-[#061121] via-[#091c34] to-[#050d1a] text-white"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Hangar VY-01 Sunset Backdrop */}
      <img
        src={bgLoginHangar}
        alt=""
        className={`pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center transition-transform duration-[14000ms] ease-out ${
          reducedMotion ? 'scale-100' : 'scale-105'
        }`}
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-r from-[#040c18]/90 via-[#061426]/55 to-[#040c18]/35" />

      {/* Compact Top Utility & Brand Bar */}
      <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 pt-2.5 sm:px-6 sm:pt-3">
        <div className="flex items-center gap-2.5">
          <img
            src={logoImg}
            alt="NABHOYODDHA Emblem"
            className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl border border-amber-400/65 object-cover shadow-[0_0_18px_rgba(255,179,65,0.35)]"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-lg sm:text-2xl font-black tracking-[0.14em] italic text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                NABHOYODDHA
              </h1>
              <span
                title={firebaseStatus.projectId ? `Firebase: ${firebaseStatus.projectId}` : 'Firebase unconfigured'}
                className={`hidden md:inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider ${cloudBadge.tone}`}
              >
                <CloudIcon className="h-3 w-3 shrink-0" />
                <span>{cloudBadge.label}</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-bold tracking-[0.22em] text-slate-200 uppercase">
              <span className="h-[2px] w-4 bg-[#FF9933]" />
              <span>AERIAL COMBAT · SKYROOT</span>
              <span className="h-[2px] w-4 bg-[#138808]" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() =>
              updateSettings({
                general: { ...settings.general, language: settings.general.language === 'en' ? 'hi' : 'en' },
              })
            }
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-[#071321]/85 px-2.5 text-xs font-bold text-cyan-200 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{settings.general.language === 'en' ? 'EN' : 'हिंदी'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })
            }
            aria-label={settings.audio.muted ? 'Unmute Sound' : 'Mute Sound'}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/20 bg-[#071321]/85 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {settings.audio.muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                accessibility: {
                  ...settings.accessibility,
                  reducedMotion: !settings.accessibility.reducedMotion,
                },
              })
            }
            aria-label="Toggle Reduced Motion"
            aria-pressed={settings.accessibility.reducedMotion}
            title={reducedMotion ? 'Reduced Motion Active' : 'Reduce Motion'}
            className={`hidden sm:flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              settings.accessibility.reducedMotion
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-white/20 bg-[#071321]/85 text-slate-300 hover:border-cyan-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{reducedMotion ? 'Static Sky' : 'Motion'}</span>
          </button>

          <Link
            to="/help"
            aria-label="Help & Manual"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/20 bg-[#071321]/85 text-slate-200 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <HelpCircle className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Horizontal-First Layout: Left Compact Cockpit Form + Right Open VY-01 Vista & Guest Sortie */}
      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-3 px-3 py-2 sm:px-6 landscape:grid-cols-12 landscape:gap-4 lg:grid-cols-12 lg:gap-8">
        <section className="mx-auto w-full max-w-[440px] landscape:col-span-7 landscape:mx-0 landscape:max-w-none lg:col-span-5">
          {/* Glowing Cyan Chamfered Login Panel */}
          <div className="relative rounded-2xl border border-[#55E6FF]/55 bg-[#061322]/88 p-3.5 sm:p-5 shadow-[0_0_38px_rgba(22,190,224,0.18)] backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-sm sm:text-base md:text-lg font-black tracking-[0.12em] text-white uppercase whitespace-nowrap">
                  {t('welcomeBack')}
                </h2>
                <div className="mt-1 h-[2px] w-20 bg-gradient-to-r from-[#FFB341] via-[#55E6FF] to-transparent" />
              </div>
              <span
                className={`inline-flex md:hidden shrink-0 whitespace-nowrap items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold ${cloudBadge.tone}`}
              >
                <CloudIcon className="h-2.5 w-2.5 shrink-0" />
                <span>{cloudBadge.label}</span>
              </span>
            </div>

            {displayError && (
              <div
                role="alert"
                className="mb-2.5 rounded-xl border border-rose-500/60 bg-rose-950/85 px-3 py-1.5 text-[11px] text-rose-200"
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="space-y-2 sm:space-y-2.5" noValidate>
              <div className="grid grid-cols-1 gap-2 landscape:grid-cols-2 lg:grid-cols-1">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-200"
                  >
                    <Mail className="h-3 w-3 text-[#55E6FF]" />
                    <span>Email</span>
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="pilot@skyroot.in"
                    className="min-h-[40px] sm:min-h-[42px] w-full rounded-xl border border-[#55E6FF]/35 bg-[#030a14]/85 px-3 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#55E6FF] focus:ring-2 focus:ring-[#55E6FF]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-200"
                  >
                    <Lock className="h-3 w-3 text-[#55E6FF]" />
                    <span>Password</span>
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="min-h-[40px] sm:min-h-[42px] w-full rounded-xl border border-[#55E6FF]/35 bg-[#030a14]/85 px-3 pr-10 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#55E6FF] focus:ring-2 focus-visible:ring-[#55E6FF]/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-cyan-400/50 bg-slate-900 accent-[#55E6FF]"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="font-semibold text-[#55E6FF] underline-offset-2 hover:text-cyan-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
                >
                  {t('forgotPassword')}
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-2 landscape:grid-cols-[0.82fr_1.38fr] lg:grid-cols-[0.85fr_1.35fr] pt-0.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[42px] sm:min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#0ea5e9] via-[#22d3ee] to-[#06b6d4] px-2.5 font-heading text-xs sm:text-sm font-black tracking-[0.1em] text-[#04101d] uppercase shadow-[0_0_22px_rgba(34,211,238,0.4)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {busy ? 'WAIT...' : t('signIn')}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="flex min-h-[42px] sm:min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-cyan-400/40 bg-[#040c16]/88 px-2.5 text-[10px] sm:text-[11px] font-bold tracking-normal sm:tracking-wider text-white uppercase transition hover:border-cyan-300 hover:bg-[#081728] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true">
                    <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
                  </svg>
                  <span>{t('continueGoogle')}</span>
                </button>
              </div>
            </form>

            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-slate-300">
              <span>New pilot?</span>
              <Link
                to="/register"
                className="font-bold text-[#55E6FF] underline-offset-2 hover:text-cyan-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
              >
                {t('createAccount')}
              </Link>
            </div>
          </div>
        </section>

        {/* Right Column: Open VY-01 Dawn Vista + Dedicated Gold Guest Launch */}
        <section className="mx-auto flex w-full max-w-[440px] flex-col items-stretch justify-end gap-3 landscape:col-span-5 landscape:h-full landscape:max-w-none landscape:items-end landscape:pb-3 lg:col-span-7 lg:items-end lg:pb-5">
          <div className="hidden sm:block rounded-xl border border-[#55E6FF]/35 bg-[#061322]/75 px-4 py-2.5 text-right backdrop-blur-md">
            <div className="text-[10px] font-bold tracking-[0.22em] text-[#FFB341] uppercase">
              VY-01 COASTAL PATROL · NILA DAWN
            </div>
            <div className="mt-0.5 text-xs text-slate-300">
              48×48 km Open World · Cloud Save · Landscape Combat Deck
            </div>
          </div>

          <button
            type="button"
            onClick={handleGuest}
            className="flex min-h-[44px] sm:min-h-[48px] w-full landscape:w-auto landscape:min-w-[215px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#FFB341]/75 bg-[#071321]/90 px-4 font-heading text-[11px] sm:text-xs font-black tracking-[0.14em] text-[#FFB341] uppercase shadow-[0_0_24px_rgba(255,179,65,0.22)] backdrop-blur-md transition hover:bg-[#FFB341]/15 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB341]"
          >
            <Plane className="h-4 w-4 shrink-0" />
            <span>{t('continueGuest')}</span>
          </button>
        </section>
      </main>
    </div>
  );
};
