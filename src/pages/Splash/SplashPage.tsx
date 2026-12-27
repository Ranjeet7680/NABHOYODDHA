import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { Volume2 } from 'lucide-react';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import bgArt from '../../assets/art-sunset-coast.jpg';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';

export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, setSplashSeen, audioUnlocked } = {
    ...useGameStore(),
    audioUnlocked: true,
  };
  const t = useT(settings.general.language);
  const rootRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const [soundStarted, setSoundStarted] = useState(false);

  const playStartupHum = () => {
    if (soundStarted || settings.audio.muted) return;
    setSoundStarted(true);
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 1.4);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08 * settings.audio.engine, ctx.currentTime + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.8);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.9);
    } catch {
      // ignore audio unlock errors
    }
  };

  useEffect(() => {
    void audioUnlocked;
    const reduced =
      settings.accessibility.reducedMotion ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!settings.general.startupAnimation) {
      setSplashSeen(true);
      navigate('/loading', { replace: true });
      return;
    }

    if (reduced) {
      const timer = setTimeout(() => {
        setSplashSeen(true);
        navigate('/loading', { replace: true });
      }, 900);
      return () => clearTimeout(timer);
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setSplashSeen(true);
          navigate('/loading', { replace: true });
        },
      });
      tl.fromTo(rootRef.current, { opacity: 0 }, { opacity: 1, duration: 0.6 })
        .fromTo(studioRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.55 }, '-=0.1')
        .fromTo(logoRef.current, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.75, ease: 'power3.out' })
        .fromTo(titleRef.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6 }, '-=0.25')
        .to({}, { duration: 1.0 })
        .to(rootRef.current, { opacity: 0, duration: 0.45 });
    }, rootRef);

    return () => ctx.revert();
  }, [navigate, setSplashSeen, settings.accessibility.reducedMotion, settings.general.startupAnimation]);

  const handleSkip = () => {
    setSplashSeen(true);
    navigate('/loading', { replace: true });
  };

  return (
    <div
      ref={rootRef}
      onClick={playStartupHum}
      className="relative flex h-[100dvh] w-screen flex-col items-center justify-center overflow-hidden bg-[#040810] px-4 text-center text-white"
    >
      {/* Moving cloud & coast backdrop */}
      <img
        src={bgArt}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 scale-105 animate-[pulse_12s_ease-in-out_infinite]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040810] via-[#071321]/75 to-[#040810]" />

      {/* Top right controls */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            playStartupHum();
          }}
          className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-slate-900/70 px-3 text-xs font-semibold text-cyan-200 hover:bg-slate-800"
        >
          <Volume2 className="h-4 w-4" />
          Engine Audio
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkip();
          }}
          className="min-h-[44px] rounded-lg border border-white/20 bg-slate-900/80 px-4 text-xs font-bold tracking-wider text-amber-300 hover:border-amber-400"
        >
          {t('skipAnimation')} →
        </button>
      </div>

      <div className="relative z-10 flex flex-col items-center max-w-xl">
        <div
          ref={studioRef}
          className="mb-4 text-xs sm:text-sm font-bold tracking-[0.35em] text-cyan-300 uppercase"
        >
          {t('studio')}
        </div>

        <div
          ref={logoRef}
          className="ny-sheen relative overflow-hidden rounded-3xl border border-amber-400/40 shadow-[0_0_60px_rgba(255,179,65,0.28)]"
        >
          <img
            src={logoImg}
            alt="NABHOYODDHA Official Emblem"
            className="h-48 w-48 sm:h-64 sm:w-64 object-cover"
          />
        </div>

        <div ref={titleRef} className="mt-6">
          <h1 className="font-heading text-3xl sm:text-5xl font-black italic tracking-wider text-white">
            NABHOYODDHA
          </h1>
          <div className="font-devanagari mt-1 text-2xl sm:text-3xl font-extrabold text-amber-400">
            नभोयोद्धा
          </div>
          <p className="mt-2 font-hud text-sm sm:text-base tracking-[0.25em] text-cyan-200 uppercase">
            &ldquo;{t('tagline')}&rdquo;
          </p>
          <p className="mt-5 text-xs text-slate-400">{t('credit')}</p>
        </div>
      </div>
    </div>
  );
};
