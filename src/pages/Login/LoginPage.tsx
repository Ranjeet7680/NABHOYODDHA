import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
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
import { useGameStore } from '../../store/useGameStore';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    authMode,
    authError,
    clearAuthError,
    signInEmail,
    signInGoogle,
    enterGuestMode,
    settings,
    updateSettings,
  } = useGameStore();

  const t = useT(settings.general.language);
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
      await signInGoogle(rememberMe);
      navigate('/hangar');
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

  return (
    <div className="scrollable-page relative min-h-[100dvh] w-screen overflow-x-hidden bg-gradient-to-br from-[#061121] via-[#091c34] to-[#050d1a] text-white">
      {/* Hangar VY-01 Sunset Backdrop */}
      <img
        src={bgLoginHangar}
        alt=""
        className={`pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center transition-transform duration-[14000ms] ease-out ${
          reducedMotion ? 'scale-100' : 'scale-105'
        }`}
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-r from-[#040c18]/88 via-[#061426]/45 to-transparent" />

      {/* Top Utility Controls (Language / Sound / Reduced Motion / Help) */}
      <header className="relative z-20 flex items-center justify-end gap-2 px-4 pt-3 sm:px-8 sm:pt-4">
        <button
          type="button"
          onClick={() =>
            updateSettings({
              general: { ...settings.general, language: settings.general.language === 'en' ? 'hi' : 'en' },
            })
          }
          className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-[#071321]/80 px-3 text-xs font-bold text-cyan-200 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/20 bg-[#071321]/80 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
          className={`flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            settings.accessibility.reducedMotion
              ? 'border-amber-400 bg-amber-400/20 text-amber-200'
              : 'border-white/20 bg-[#071321]/80 text-slate-300 hover:border-cyan-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{reducedMotion ? 'Static Sky' : 'Motion'}</span>
        </button>

        <Link
          to="/help"
          aria-label="Help & Manual"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/20 bg-[#071321]/80 text-slate-200 backdrop-blur-md transition hover:border-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <HelpCircle className="h-4 w-4" />
        </Link>
      </header>

      {/* Main Layout: Left Branded Login Stack + Open Right VY-01 Dawn Vista */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-64px)] max-w-7xl flex-col justify-center px-4 py-4 sm:px-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8">
        <section className="mx-auto w-full max-w-[430px] lg:col-span-5 lg:mx-0">
          {/* Crest & Lockup */}
          <div className="mb-4 flex flex-col items-center text-center">
            <div className="relative mb-2 flex items-center justify-center">
              <img
                src={logoImg}
                alt="NABHOYODDHA Emblem"
                className="h-14 w-14 rounded-2xl border border-amber-400/60 object-cover shadow-[0_0_24px_rgba(255,179,65,0.35)]"
              />
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-black tracking-[0.14em] italic text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)]">
              NABHOYODDHA
            </h1>
            <div className="mt-1.5 flex items-center gap-2 text-[10px] font-bold tracking-[0.26em] text-slate-200 uppercase">
              <span className="h-[2px] w-6 bg-[#FF9933]" />
              <span>AERIAL COMBAT · NEXT-GEN FLIGHT</span>
              <span className="h-[2px] w-6 bg-[#138808]" />
            </div>
          </div>

          {/* Glowing Cyan Chamfered Login Panel */}
          <div className="relative rounded-2xl border border-[#55E6FF]/55 bg-[#061322]/85 p-5 sm:p-6 shadow-[0_0_38px_rgba(22,190,224,0.18)] backdrop-blur-md">
            <div className="mb-4 text-center">
              <h2 className="font-heading text-xl font-black tracking-[0.18em] text-white uppercase">
                {t('welcomeBack')}
              </h2>
              <div className="mx-auto mt-1.5 h-[2px] w-24 bg-gradient-to-r from-transparent via-[#FFB341] to-transparent" />
            </div>

            {displayError && (
              <div
                role="alert"
                className="mb-3.5 rounded-xl border border-rose-500/60 bg-rose-950/80 px-3.5 py-2 text-xs text-rose-200"
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="space-y-3" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                >
                  <Mail className="h-3.5 w-3.5 text-[#55E6FF]" />
                  <span>Email</span>
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="min-h-[44px] w-full rounded-xl border border-[#55E6FF]/35 bg-[#030a14]/85 px-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#55E6FF] focus:ring-2 focus:ring-[#55E6FF]/30"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                >
                  <Lock className="h-3.5 w-3.5 text-[#55E6FF]" />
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
                    placeholder="Enter your password"
                    className="min-h-[44px] w-full rounded-xl border border-[#55E6FF]/35 bg-[#030a14]/85 px-3.5 pr-11 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-[#55E6FF] focus:ring-2 focus-visible:ring-[#55E6FF]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-cyan-400/50 bg-slate-900 accent-[#55E6FF]"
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

              <button
                type="submit"
                disabled={busy}
                className="mt-1 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0ea5e9] via-[#22d3ee] to-[#06b6d4] font-heading text-sm font-black tracking-[0.14em] text-[#04101d] uppercase shadow-[0_0_24px_rgba(34,211,238,0.42)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {busy ? 'AUTHENTICATING...' : t('signIn')}
              </button>
            </form>

            <div className="my-3.5 flex items-center gap-3 text-[11px] font-bold tracking-widest text-slate-400">
              <div className="h-px flex-1 bg-white/15" />
              <span>OR</span>
              <div className="h-px flex-1 bg-white/15" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-cyan-400/40 bg-[#040c16]/85 px-4 text-xs font-bold tracking-wider text-white uppercase transition hover:border-cyan-300 hover:bg-[#081728] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              <span>{t('continueGoogle')}</span>
            </button>

            <p className="mt-4 text-center text-xs text-slate-300">
              New pilot?{' '}
              <Link
                to="/register"
                className="font-bold text-[#55E6FF] underline-offset-2 hover:text-cyan-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55E6FF]"
              >
                {t('createAccount')}
              </Link>
            </p>
          </div>

          {/* Dedicated Gold-Rimmed Play as Guest CTA */}
          <button
            type="button"
            onClick={handleGuest}
            className="mt-3.5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#FFB341]/70 bg-[#071321]/85 px-4 font-heading text-xs font-black tracking-[0.18em] text-[#FFB341] uppercase shadow-[0_0_20px_rgba(255,179,65,0.18)] backdrop-blur-md transition hover:bg-[#FFB341]/15 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB341]"
          >
            <Plane className="h-4 w-4" />
            <span>{t('continueGuest')}</span>
          </button>
        </section>

        {/* Subtle Right-Side HUD Callout over 3D VY-01 Dawn Jet (Desktop) */}
        <section className="hidden lg:flex lg:col-span-7 flex-col items-end justify-end self-end pb-6 pointer-events-none">
          <div className="rounded-xl border border-[#55E6FF]/35 bg-[#061322]/75 px-4 py-2.5 text-right backdrop-blur-md">
            <div className="text-[10px] font-bold tracking-[0.22em] text-[#FFB341] uppercase">
              VY-01 COASTAL PATROL · NILA DAWN
            </div>
            <div className="mt-0.5 text-xs text-slate-300">
              48×48 km Interactive Open World · SKYROOT Gaming Tech
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
