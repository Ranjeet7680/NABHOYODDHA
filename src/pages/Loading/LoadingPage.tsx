import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import artValley from '../../assets/art-river-valley.jpg';
import artSunset from '../../assets/art-sunset-coast.jpg';
import logoImg from '../../assets/logo-nabhoyoddha.jpg';
import { useT } from '../../locales/translations';
import { useGameStore } from '../../store/useGameStore';
import { sampleTerrainHeight } from '../../world/TerrainHeight';

const TIPS_EN = [
  'Cross Setu Bridge towers evenly centered before banking left toward Maya City.',
  'Press V during flight to witness all 11 graphics upgrades activate over 55 seconds.',
  'Use Shift afterburner to break Mach 1, and ease throttle before steep canyon bends.',
  'Press C anytime to cycle across 8 cameras including Cockpit, Wing Mount, and Fly-by.',
];

const TIPS_HI = [
  'माया सिटी की ओर मुड़ने से पहले सेतु ब्रिज के दोनों टावरों के बीच से गुज़रें।',
  '55 सेकंड में 11 ग्राफ़िक्स अपग्रेड देखने के लिए उड़ान में V दबाएँ।',
  'सुपरसोनिक गति के लिए Shift आफ़्टरबर्नर दबाएँ और मोड़ से पहले थ्रॉटल संतुलित रखें।',
  '8 कैमरा एंगल बदलने के लिए कभी भी C दबाएँ।',
];

export const LoadingPage: React.FC = () => {
  const navigate = useNavigate();
  const { settings, authMode, authReady, isOnline, setLoadingDone } = useGameStore();
  const t = useT(settings.general.language);

  const [progress, setProgress] = useState(0);
  const [stageIndex, setStageIndex] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const stages = [
    t('loadingEngine'),
    t('loadingAircraft'),
    t('loadingTerrain'),
    t('loadingEnv'),
    t('loadingControls'),
    t('loadingDeck'),
  ];
  const tips = settings.general.language === 'hi' ? TIPS_HI : TIPS_EN;

  useEffect(() => {
    const tipTimer = setInterval(() => setTipIndex((i) => (i + 1) % tips.length), 2400);
    return () => clearInterval(tipTimer);
  }, [tips.length]);

  useEffect(() => {
    let cancelled = false;
    setFailed(null);

    const preloadImage = (src: string) =>
      new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = src;
      });

    const run = async () => {
      try {
        setStageIndex(0);
        setProgress(12);
        await new Promise((r) => setTimeout(r, 120));
        if (cancelled) return;

        setStageIndex(1);
        await Promise.all([preloadImage(logoImg), preloadImage(artValley), preloadImage(artSunset)]);
        setProgress(38);
        if (cancelled) return;

        setStageIndex(2);
        // Warm terrain sampler across key Nila Coast coordinates
        for (let i = 0; i < 6; i += 1) {
          sampleTerrainHeight(8000 + i * 6000, 10000 + i * 5000, true);
        }
        setProgress(64);
        if (cancelled) return;

        setStageIndex(3);
        await import('../../game/NabhoyoddhaEngine');
        setProgress(82);
        if (cancelled) return;

        setStageIndex(4);
        await new Promise((r) => setTimeout(r, 100));
        setProgress(92);
        if (cancelled) return;

        setStageIndex(5);
        setProgress(100);
        setLoadingDone(true);

        setTimeout(() => {
          if (cancelled) return;
          if (authMode === 'firebase' || authMode === 'guest') {
            navigate('/hangar', { replace: true });
          } else {
            navigate('/login', { replace: true });
          }
        }, 260);
      } catch (err) {
        if (!cancelled) {
          setFailed(err instanceof Error ? err.message : 'Asset initialization failed');
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [attempt, authMode, authReady, navigate, setLoadingDone]);

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col items-center justify-between overflow-hidden bg-[#040810] p-6 text-white">
      <img src={artValley} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040810] via-[#071321]/80 to-[#040810]" />

      {/* Top status */}
      <div className="relative z-10 flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src={logoImg} alt="Nabhoyoddha" className="h-9 w-9 rounded-lg border border-amber-400/40 object-cover" />
          <span className="font-heading text-sm font-bold tracking-wider">NABHOYODDHA</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/75 px-3 py-1 text-xs">
          {isOnline ? (
            <><Wifi className="h-3.5 w-3.5 text-emerald-400" /><span className="text-emerald-300">Online</span></>
          ) : (
            <><WifiOff className="h-3.5 w-3.5 text-amber-400" /><span className="text-amber-300">Offline Guest Ready</span></>
          )}
        </div>
      </div>

      {/* Center animated jet emblem & progress */}
      <div className="relative z-10 flex w-full max-w-lg flex-col items-center text-center">
        <div className="relative mb-6 flex h-32 w-32 items-center justify-center rounded-full border border-cyan-400/35 bg-[#071321]/80 shadow-[0_0_45px_rgba(130,220,222,0.2)]">
          <div className="absolute inset-2 rounded-full border border-dashed border-amber-400/50 animate-[spin_9s_linear_infinite]" />
          <img src={logoImg} alt="Vayu Jet" className="h-20 w-20 rounded-full object-cover" />
        </div>

        <div className="font-heading text-3xl font-black text-amber-400 tabular-nums">{progress}%</div>
        <div className="mt-1 font-hud text-sm font-semibold tracking-widest text-cyan-200 uppercase">
          {stages[stageIndex]}
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-amber-300 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {failed && (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-rose-500/50 bg-rose-950/70 p-4 text-xs text-rose-200">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="h-4 w-4" />
              {failed}
            </div>
            <button
              type="button"
              onClick={() => setAttempt((a) => a + 1)}
              className="flex min-h-[44px] items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950"
            >
              <RefreshCw className="h-4 w-4" /> Retry Loading
            </button>
          </div>
        )}
      </div>

      {/* Rotating Flight Tip */}
      <div className="relative z-10 w-full max-w-xl rounded-xl border border-white/10 bg-slate-950/75 px-4 py-3 text-center text-xs text-slate-300 backdrop-blur-md">
        <span className="font-bold text-amber-400 uppercase tracking-wider mr-2">Pilot Tip:</span>
        {tips[tipIndex]}
      </div>
    </div>
  );
};
