import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  LogIn,
  Maximize2,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import artValley from '../../assets/art-river-valley.jpg';
import artSunset from '../../assets/art-sunset-coast.jpg';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';

const SLIDES = [
  { title: 'VAYU MK-I COASTAL INTERCEPTOR', subtitle: '48×48 km Nila Coast · Twin Kaveri Turbofans', img: artValley },
  { title: 'GOLDEN HOUR OVER MAYA CITY', subtitle: 'Volumetric Clouds · Ocean Wave Spectrum · 60 FPS Target', img: artSunset },
];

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
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    clearAuthError();
  }, [clearAuthError]);

  useEffect(() => {
    if (authMode === 'firebase') navigate('/hangar', { replace: true });
  }, [authMode, navigate]);

  useEffect(() => {
    const id = setInterval(() => setSlideIdx((s) => (s + 1) % SLIDES.length), 5000);
    return () => clearInterval(id);
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      await signInEmail(email, password, rememberMe);
      navigate('/hangar');
    } catch {
      // authError shown from store
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInGoogle(rememberMe);
      navigate('/hangar');
    } catch {
      // authError shown from store
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = () => {
    enterGuestMode();
    navigate('/hangar');
  };

  return (
    <div className="scrollable-page relative min-h-[100dvh] w-screen bg-[#040810] text-white">
      {/* Background artwork */}
      <img
        src={SLIDES[slideIdx].img}
        alt=""
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-30 transition-opacity duration-700"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-[#040810]/90 via-[#071321]/75 to-[#040810]/95" />

      {/* Top Navigation */}
      <header className="relative z-20 flex items-center justify-between px-4 py-3 sm:px-8">
        <div className="flex items-center gap-2.5">
          <img src={logoImg} alt="Nabhoyoddha" className="h-10 w-10 rounded-xl border border-amber-400/50 object-cover" />
          <div>
            <div className="font-heading text-base font-black tracking-wider">
              NABHOYODDHA <span className="font-devanagari text-amber-400">नभोयोद्धा</span>
            </div>
            <div className="text-[10px] tracking-[0.22em] text-cyan-300 uppercase">{t('studio')}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              updateSettings({
                general: { ...settings.general, language: settings.general.language === 'en' ? 'hi' : 'en' },
              })
            }
            className="flex min-h-[44px] items-center gap-1 rounded-lg border border-white/15 bg-slate-900/75 px-3 text-xs font-bold text-cyan-300"
          >
            <Globe className="h-4 w-4" />
            {settings.general.language === 'en' ? 'EN' : 'हिंदी'}
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })}
            aria-label="Toggle Sound"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-slate-900/75"
          >
            {settings.audio.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
              else void document.exitFullscreen?.();
            }}
            aria-label="Fullscreen"
            className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-slate-900/75"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <Link
            to="/help"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-slate-900/75 text-slate-200"
            aria-label="Help"
          >
            <HelpCircle className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 mx-auto grid max-w-7xl gap-8 px-4 py-4 sm:px-8 lg:grid-cols-12 lg:items-center lg:py-8">
        {/* Left Showcase (Desktop) */}
        <section className="hidden lg:flex lg:col-span-7 flex-col gap-5">
          <div className="ny-panel-metallic relative h-[380px] w-full overflow-hidden rounded-2xl">
            <JetPreviewCanvas liveryId="titanium-silver" interactive={false} backdropMode="sky" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#040810] via-[#040810]/70 to-transparent p-6">
              <div className="text-xs font-bold tracking-[0.2em] text-amber-400">{SLIDES[slideIdx].title}</div>
              <div className="mt-1 text-sm text-slate-300">{SLIDES[slideIdx].subtitle}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="ny-glass rounded-xl p-3.5">
              <div className="font-heading text-lg font-bold text-amber-400">48×48 km</div>
              <div className="mt-0.5 text-slate-300">Nila Coast 12 Sectors</div>
            </div>
            <div className="ny-glass rounded-xl p-3.5">
              <div className="font-heading text-lg font-bold text-cyan-300">7 Modes</div>
              <div className="mt-0.5 text-slate-300">8 Cameras · 11 GFX Stages</div>
            </div>
            <div className="ny-glass rounded-xl p-3.5">
              <div className="font-heading text-lg font-bold text-emerald-400">1,314 km/h</div>
              <div className="mt-0.5 text-slate-300">Twin Afterburner Vayu Jet</div>
            </div>
          </div>
        </section>

        {/* Right Auth Panel */}
        <section className="lg:col-span-5 mx-auto w-full max-w-md">
          <div className="ny-glass rounded-2xl p-6 sm:p-7">
            <div className="mb-5">
              <div className="text-xs font-bold tracking-[0.2em] text-cyan-300 uppercase">Flight Deck Access</div>
              <h1 className="font-heading mt-1 text-2xl font-black text-white">{t('welcomeBack')}</h1>
              <p className="mt-1 text-xs text-slate-400">
                Sign in to sync your rank, flight log, and liveries—or fly immediately in Guest Mode.
              </p>
            </div>

            {authError && (
              <div role="alert" className="mb-4 rounded-xl border border-rose-500/50 bg-rose-950/75 px-3.5 py-2.5 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pilot@skyroot.in"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-950/80 px-3.5 pr-11 text-sm text-white outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center text-slate-400 hover:text-white"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                  Remember me
                </label>
                <Link to="/forgot-password" className="font-semibold text-cyan-300 hover:text-cyan-200">
                  {t('forgotPassword')}
                </Link>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="ny-btn-gold flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {busy ? 'Authenticating...' : t('signIn')}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>OR</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/15"
              >
                {t('continueGoogle')}
              </button>

              <button
                type="button"
                onClick={handleGuest}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
              >
                <UserCheck className="h-4 w-4" />
                {t('continueGuest')}
              </button>
            </div>

            <p className="mt-5 text-center text-xs text-slate-400">
              New pilot?{' '}
              <Link to="/register" className="font-bold text-amber-300 hover:text-amber-200">
                {t('createAccount')}
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
