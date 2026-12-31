import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Crosshair,
  Flame,
  Radio,
  SkipForward,
  Target,
} from 'lucide-react';
import * as THREE from 'three';
import { WAYPOINT_BY_ID } from '../../data/worldData';
import { NabhoyoddhaEngine, type EngineUiSnapshot } from '../../game/NabhoyoddhaEngine';
import { acquireScreenWakeLock, releaseScreenWakeLock } from '../../services/permissionsService';
import { DialogueManager } from '../../story/DialogueManager';
import { useGameStore } from '../../store/useGameStore';
import { FlightHud } from '../../ui/FlightHud';
import { TouchControls } from '../../ui/TouchControls';

type AgniPhase =
  | 'intro-cinematic'
  | 'takeoff'
  | 'approach-island'
  | 'drones'
  | 'crystals'
  | 'core'
  | 'destruction-cinematic'
  | 'escape'
  | 'return-base';

interface RadioTransmission {
  speaker: string;
  callsign: string;
  color: string;
  en: string;
  hi: string;
  hinglish: string;
}

const TRANSMISSIONS: Record<string, RadioTransmission> = {
  intro: {
    speaker: 'Commander Arjun',
    callsign: 'HQ-CMD',
    color: '#42E8FF',
    en: 'Garuda-01, Black Vortex has seized Kaalgarh Island. Launch from Surya Airbase and neutralize the reactor.',
    hi: 'गरुड़-01, ब्लैक वोर्टेक्स ने कालगढ़ द्वीप पर कब्जा कर लिया है। सूर्य एयरबेस से उड़ान भरें और रिएक्टर नष्ट करें।',
    hinglish: 'Garuda-01, Black Vortex ne Kaalgarh Island seize kar liya hai. Surya Airbase se launch karo aur reactor destroy karo.',
  },
  island: {
    speaker: 'Vayu-02',
    callsign: 'WINGMAN',
    color: '#60A5FA',
    en: 'Kaalgarh Island visual! Automated Black Vortex interceptors inbound. I am on your wing, Garuda-01!',
    hi: 'कालगढ़ द्वीप दिखाई दे रहा है! ब्लैक वोर्टेक्स के ड्रोन आ रहे हैं। मैं आपके साथ हूँ, गरुड़-01!',
    hinglish: 'Kaalgarh Island visual hai! Black Vortex drones aa rahe hain. Main tumhare wing par hoon, Garuda-01!',
  },
  crystals: {
    speaker: 'System AI',
    callsign: 'VAJRA-AI',
    color: '#FFB83D',
    en: 'Drones neutralized. Destroy the three floating Energy Shield Crystals to collapse the reactor barrier.',
    hi: 'ड्रोन नष्ट हो गए हैं। रिएक्टर कवच तोड़ने के लिए तीन तैरते ऊर्जा क्रिस्टल नष्ट करें।',
    hinglish: 'Drones neutralized. Reactor barrier collapse karne ke liye 3 Energy Shield Crystals destroy karo.',
  },
  core: {
    speaker: 'Garuda-01',
    callsign: 'PLAYER',
    color: '#42F5A1',
    en: 'Shield is down! Locking weapons onto the Black Vortex Core now!',
    hi: 'ऊर्जा कवच टूट गया! अब ब्लैक वोर्टेक्स कोर पर निशाना साध रहा हूँ!',
    hinglish: 'Shield down hai! Ab Black Vortex Core par lock kar raha hoon!',
  },
  escape: {
    speaker: 'Commander Arjun',
    callsign: 'HQ-CMD',
    color: '#FF8533',
    en: 'Core critical! Clear Kaalgarh airspace immediately and return to Surya Airbase!',
    hi: 'कोर फटने वाला है! तुरंत कालगढ़ क्षेत्र से बाहर निकलें और सूर्य एयरबेस लौटें!',
    hinglish: 'Core critical hai! Turant Kaalgarh airspace clear karo aur Surya Airbase wapas aao!',
  },
};

const AGNI_REWARD_CLAIMED_KEY = 'nabhoyoddha_agni_prahar_claimed_v1';

export const OperationAgniPraharPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    activeAircraftConfig,
    settings,
    updateSettings,
    updateProfile,
    unlockAchievement,
    recordFlight,
    pushNotification,
  } = useGameStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NabhoyoddhaEngine | null>(null);
  const dialogueMgrRef = useRef<DialogueManager | null>(null);

  const [snap, setSnap] = useState<EngineUiSnapshot | null>(null);
  const [phase, setPhase] = useState<AgniPhase>('intro-cinematic');
  const [introSec, setIntroSec] = useState(0);
  const [destructSec, setDestructSec] = useState(0);
  const [escapeTimer, setEscapeTimer] = useState(45);
  const [dronesLeft, setDronesLeft] = useState(4);
  const [crystalsLeft, setCrystalsLeft] = useState(3);
  const [coreIntegrity, setCoreIntegrity] = useState(100);
  const [radio, setRadio] = useState<RadioTransmission | null>(null);
  const [weaponCooldown, setWeaponCooldown] = useState(0);
  const phaseRef = useRef<AgniPhase>('intro-cinematic');
  phaseRef.current = phase;
  const startedAtRef = useRef<number>(Date.now());

  const triggerRadio = (key: keyof typeof TRANSMISSIONS) => {
    const line = TRANSMISSIONS[key];
    if (!line) return;
    setRadio(line);
    const lang = settings.audio.voiceLanguage ?? 'en';
    const text = line[lang] || line.en;
    dialogueMgrRef.current?.playRadioSquelch(true, settings.audio.radioComms * settings.audio.master);
    dialogueMgrRef.current?.speakNonBlocking(
      text,
      lang === 'hi' ? 'hi' : 'en',
      settings.audio.commanderVoice * settings.audio.master,
    );
  };

  useEffect(() => {
    dialogueMgrRef.current = new DialogueManager();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NabhoyoddhaEngine(
      canvas,
      (next) => setSnap(next),
      (cmd) => {
        if (cmd === 'open-map') navigate('/world-map');
      },
    );
    engineRef.current = engine;
    engine.applyFullSettings(settings, profile.selectedLivery);
    engine.setSelectedAircraft(profile.selectedAircraft);
    engine.applyAircraftCustomization(activeAircraftConfig);
    engine.kaalgarh.resetMission();
    engine.setTimeOfDay('sunset');
    engine.setWeather('thunderstorm');
    engine.startMode('free-flight', true, true);
    engine.setPaused(true);
    void acquireScreenWakeLock();

    return () => {
      void releaseScreenWakeLock();
      dialogueMgrRef.current?.dispose();
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Intro 45s cinematic timer (4 scenes, skippable anytime)
  useEffect(() => {
    if (phase !== 'intro-cinematic') return;
    const t = window.setInterval(() => {
      setIntroSec((prev) => {
        if (prev + 0.25 >= 14) {
          startGameplayPhase();
          return 14;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const startGameplayPhase = () => {
    const engine = engineRef.current;
    if (!engine) return;
    startedAtRef.current = Date.now();
    engine.setPaused(false);
    // Launch directly airborne on approach from Surya Airbase toward Kaalgarh Island
    const surya = WAYPOINT_BY_ID['01'];
    const kaal = WAYPOINT_BY_ID['38'];
    const dirAngle = Math.round(((Math.atan2(kaal.x - surya.x, -(kaal.z - surya.z)) * 180) / Math.PI + 360) % 360);
    engine.flight.spawnAt(kaal.x - 4200, 480, kaal.z - 2600, dirAngle, 215);
    engine.getHeroJet().group.position.copy(engine.flight.position);
    engine.getHeroJet().group.quaternion.copy(engine.flight.quaternion);
    engine.cameraRig.snapToJet(engine.getHeroJet(), engine.flight.position, engine.flight.quaternion);
    engine.setCustomRoute(['38', '01'], '#FF8533');
    setPhase('approach-island');
    triggerRadio('intro');
  };

  // Auto-hide radio banner after 7s
  useEffect(() => {
    if (!radio) return;
    const t = window.setTimeout(() => setRadio(null), 7000);
    return () => window.clearTimeout(t);
  }, [radio]);

  // Mission gameplay objective loop
  useEffect(() => {
    if (phase === 'intro-cinematic') return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      if (weaponCooldown > 0) setWeaponCooldown((c) => Math.max(0, Number((c - 0.1).toFixed(2))));

      const pos = engine.flight.position;
      const kaal = engine.kaalgarh;
      const distKaal = pos.distanceTo(kaal.coreWorldPos);

      if (phaseRef.current === 'approach-island' && distKaal < 2400) {
        setPhase('drones');
        triggerRadio('island');
      } else if (phaseRef.current === 'drones') {
        const alive = kaal.drones.filter((d) => !d.destroyed).length;
        setDronesLeft(alive);
        if (alive === 0) {
          setPhase('crystals');
          triggerRadio('crystals');
        }
      } else if (phaseRef.current === 'crystals') {
        const alive = kaal.crystals.filter((c) => !c.destroyed).length;
        setCrystalsLeft(alive);
        if (alive === 0) {
          kaal.shieldActive = false;
          engine.explosions.trigger(kaal.coreWorldPos, 95, settings.accessibility.reducedFlashing);
          setPhase('core');
          triggerRadio('core');
        }
      } else if (phaseRef.current === 'core') {
        setCoreIntegrity(kaal.coreHp);
        if (kaal.coreHp <= 0 && !kaal.coreDestroyed) {
          kaal.coreDestroyed = true;
          kaal.coreMesh.visible = false;
          engine.explosions.trigger(kaal.coreWorldPos, 155, settings.accessibility.reducedFlashing);
          engine.setSlowMotion(true);
          setPhase('destruction-cinematic');
          setDestructSec(0);
          triggerRadio('escape');
        }
      } else if (phaseRef.current === 'destruction-cinematic') {
        setDestructSec((s) => {
          const next = s + 0.1;
          if (Math.random() < 0.25) {
            engine.explosions.trigger(
              kaal.coreWorldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 320, (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 320)),
              70,
              settings.accessibility.reducedFlashing,
            );
          }
          if (next >= 6.0) {
            engine.setSlowMotion(false);
            engine.setTimeOfDay('golden-hour');
            engine.setWeather('clear');
            setPhase('escape');
          }
          return next;
        });
      } else if (phaseRef.current === 'escape') {
        setEscapeTimer((t) => Math.max(0, Number((t - 0.1).toFixed(1))));
        if (distKaal > 2600) {
          setPhase('return-base');
          completeAgniMission();
        }
      }
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, weaponCooldown]);

  const fireWeaponStrike = () => {
    const engine = engineRef.current;
    if (!engine || weaponCooldown > 0) return;
    setWeaponCooldown(0.45);
    const pos = engine.flight.position;
    const kaal = engine.kaalgarh;
    const reducedFlash = settings.accessibility.reducedFlashing;

    // Strike nearest active target within 2,600m lock cone
    if (phase === 'drones' || phase === 'approach-island') {
      const target = kaal.drones
        .filter((d) => !d.destroyed)
        .sort((a, b) => a.worldPos.distanceTo(pos) - b.worldPos.distanceTo(pos))[0];
      if (target && target.worldPos.distanceTo(pos) < 2800) {
        target.hp -= 55;
        engine.explosions.trigger(target.worldPos, 28, reducedFlash);
        engine.cameraRig.addTrauma(0.18);
        if (target.hp <= 0) {
          target.destroyed = true;
          target.mesh.visible = false;
          engine.explosions.trigger(target.worldPos, 54, reducedFlash);
        }
      }
    } else if (phase === 'crystals') {
      const target = kaal.crystals
        .filter((c) => !c.destroyed)
        .sort((a, b) => a.worldPos.distanceTo(pos) - b.worldPos.distanceTo(pos))[0];
      if (target && target.worldPos.distanceTo(pos) < 3000) {
        target.hp -= 50;
        engine.explosions.trigger(target.worldPos, 36, reducedFlash);
        engine.cameraRig.addTrauma(0.22);
        if (target.hp <= 0) {
          target.destroyed = true;
          target.mesh.visible = false;
          target.shieldMesh.visible = false;
          engine.explosions.trigger(target.worldPos, 72, reducedFlash);
        }
      }
    } else if (phase === 'core' && kaal.coreWorldPos.distanceTo(pos) < 3200) {
      kaal.coreHp = Math.max(0, kaal.coreHp - 34);
      setCoreIntegrity(kaal.coreHp);
      engine.explosions.trigger(kaal.coreWorldPos, 56, reducedFlash);
      engine.cameraRig.addTrauma(0.32);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'KeyJ') fireWeaponStrike();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  const completeAgniMission = () => {
    const durationSec = Math.max(30, Math.round((Date.now() - startedAtRef.current) / 1000));
    const alreadyClaimed = localStorage.getItem(AGNI_REWARD_CLAIMED_KEY) === '1';
    if (!alreadyClaimed) {
      localStorage.setItem(AGNI_REWARD_CLAIMED_KEY, '1');
      updateProfile({ xp: profile.xp + 2500 });
      unlockAchievement('agni-warrior');
      pushNotification({
        title: 'OPERATION AGNI PRAHAR COMPLETE',
        message: '+2500 XP · +1500 Credits · AGNI WARRIOR Badge · Mission 03 Unlocked!',
        type: 'success',
      });
    }
    recordFlight({
      flightId: `agni-${Date.now()}`,
      missionId: 'free-flight',
      missionName: 'OPERATION AGNI PRAHAR (MISSION 02)',
      durationSec,
      distanceKm: 18.4,
      maxSpeedKmh: Math.round((engineRef.current?.flight.speedMs ?? 200) * 3.6),
      checkpointsCompleted: 5,
      totalCheckpoints: 5,
      stuntScore: 2500,
      penaltiesSec: 0,
      result: 'completed',
      assisted: false,
      stars: 3,
    });
    navigate('/results/complete');
  };

  const objectiveLabel =
    phase === 'takeoff'
      ? 'OBJ 01 — Launch from Surya Airbase'
      : phase === 'approach-island'
        ? 'OBJ 02 — Fly toward Kaalgarh Island (38)'
        : phase === 'drones'
          ? `OBJ 03 — Defeat Black Vortex Drones (${dronesLeft}/4 left · Press ENTER/STRIKE)`
          : phase === 'crystals'
            ? `OBJ 04 — Shatter Shield Crystals (${crystalsLeft}/3 left · Press ENTER/STRIKE)`
            : phase === 'core'
              ? `OBJ 05 — Destroy Black Vortex Core (${coreIntegrity}% Integrity)`
              : phase === 'destruction-cinematic'
                ? 'BLACK VORTEX REACTOR CRITICAL — DETONATING'
                : `OBJ 06 — Escape Kaalgarh Blast Radius (${escapeTimer.toFixed(0)}s)`;

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#040810] select-none">
      <canvas ref={canvasRef} id="game-canvas" className="block h-full w-full touch-none" />

      {/* 45s Skippable Cinematic Introduction Overlay */}
      {phase === 'intro-cinematic' && (
        <div className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-t from-[#040810] via-[#08131F]/80 to-[#040810] p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="rounded-lg border border-[#FF4141]/50 bg-[#FF4141]/15 px-3 py-1 font-hud text-xs font-bold tracking-[0.2em] text-[#FF4141]">
              PRIORITY TRANSMISSION · COMMANDER ARJUN
            </div>
            <button
              type="button"
              onClick={startGameplayPhase}
              className="flex items-center gap-1.5 rounded-xl border border-[#FFB83D] bg-[#FFB83D]/20 px-4 py-2 font-hud text-xs font-bold text-[#FFB83D]"
            >
              <SkipForward className="h-4 w-4" /> Skip Intro
            </button>
          </div>

          <div className="mx-auto max-w-2xl text-center space-y-3">
            <div className="font-hud text-xs tracking-[0.3em] text-[#42E8FF]">
              {introSec < 3.5
                ? 'SCENE 01 · MAYA CITY POWER BLACKOUT'
                : introSec < 7.0
                  ? 'SCENE 02 · VOLCANIC KAALGARH ISLAND FORTRESS'
                  : introSec < 10.5
                    ? 'SCENE 03 · COMMAND ROOM HOLOGRAPHIC BRIEFING'
                    : 'SCENE 04 · GARUDA-01 SCRAMBLE SEQUENCE'}
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl font-black tracking-widest text-[#FFB83D]">
              OPERATION AGNI PRAHAR
            </h1>
            <div className="font-hud text-sm font-bold tracking-[0.25em] text-[#F1F6FA]/85">
              MISSION 02 · KAALGARH ISLAND · BLACK VORTEX
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              {TRANSMISSIONS.intro[settings.audio.voiceLanguage ?? 'en']}
            </p>
          </div>

          <div className="mx-auto w-full max-w-md h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#FFB83D] transition-all duration-200"
              style={{ width: `${Math.min(100, (introSec / 14) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Active HUD + Mission Objective + Upper-Left Radio Panel */}
      {phase !== 'intro-cinematic' && snap && engineRef.current && (
        <>
          <FlightHud
            snap={snap}
            muted={settings.audio.muted}
            hudSettings={settings.hud}
            onCycleCamera={() => engineRef.current?.setCameraMode('chase')}
            onToggleHud={() => engineRef.current?.toggleHud()}
            onToggleAutopilot={() => engineRef.current?.toggleAutopilot()}
            onToggleBasicUltra={() => engineRef.current?.toggleBasicUltra()}
            onReset={startGameplayPhase}
            onPause={() => engineRef.current?.setPaused(!snap.paused)}
            onToggleMute={() =>
              updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })
            }
            onStartEvolution={() => {}}
            onOpenMap={() => navigate('/world-map')}
            onOpenSettings={() => navigate('/settings')}
          />

          {/* Top-Left Mission Objective & Core Boss Bar */}
          <div className="pointer-events-none fixed left-3 top-20 sm:left-5 z-30 flex flex-col gap-2 max-w-xs">
            <div className="rounded-xl border border-[#FFB83D]/50 bg-[#08131F]/80 px-3 py-2 font-hud text-xs backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#FFB83D]">
                <Target className="h-3.5 w-3.5" /> OPERATION AGNI PRAHAR · M02
              </div>
              <div className="mt-0.5 font-bold text-[#F1F6FA]">{objectiveLabel}</div>
            </div>

            {phase === 'core' && (
              <div className="rounded-xl border border-[#FF4141]/70 bg-[#08131F]/85 px-3 py-2 font-hud text-xs">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#FF4141]">
                  <span>BLACK VORTEX CORE</span>
                  <span>CORE INTEGRITY: {coreIntegrity}%</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-[#FF4141] transition-all"
                    style={{ width: `${coreIntegrity}%` }}
                  />
                </div>
              </div>
            )}

            {/* Radio Communication UI (Upper-Left below mission objectives) */}
            {radio && (
              <div
                className="rounded-xl border px-3 py-2 font-hud text-xs backdrop-blur-md transition-all"
                style={{
                  borderColor: radio.color,
                  backgroundColor: 'rgba(8, 19, 31, 0.86)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-full font-black text-[10px] text-[#08131F]"
                      style={{ backgroundColor: radio.color }}
                    >
                      {radio.speaker.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-white leading-none">{radio.speaker}</div>
                      <div className="text-[9px]" style={{ color: radio.color }}>
                        {radio.callsign}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-end gap-0.5 h-3">
                    {[4, 8, 5, 9, 4].map((h, i) => (
                      <span
                        key={i}
                        className="w-0.5 rounded-full animate-pulse"
                        style={{ height: `${h}px`, backgroundColor: radio.color }}
                      />
                    ))}
                    <Radio className="ml-1 h-3 w-3 text-[#42F5A1]" />
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[#F1F6FA]">
                  “{radio[settings.audio.voiceLanguage ?? 'en'] || radio.en}”
                </p>
              </div>
            )}
          </div>

          {/* Strike / Weapon Fire Button */}
          {(phase === 'drones' || phase === 'crystals' || phase === 'core' || phase === 'approach-island') && (
            <button
              type="button"
              onClick={fireWeaponStrike}
              className="pointer-events-auto fixed bottom-24 right-4 sm:bottom-20 sm:right-24 z-35 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#FF4141] bg-[#08131F]/88 font-hud text-[9px] font-black text-[#FF4141] shadow-[0_0_20px_rgba(255,65,65,0.4)] active:scale-95"
            >
              <Crosshair className="h-5 w-5" />
              STRIKE
            </button>
          )}

          {phase === 'destruction-cinematic' && (
            <div className="pointer-events-none fixed inset-x-0 top-1/3 z-40 text-center">
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#FFB83D]/60 bg-[#08131F]/80 px-5 py-2.5 font-heading text-xl font-black tracking-widest text-[#FFB83D]">
                <Flame className="h-5 w-5 text-[#FF8533]" />
                {destructSec < 3 ? 'VORTEX CORE IMPLODING...' : 'ENEMY FACILITY DESTROYED'}
              </div>
            </div>
          )}

          <TouchControls
            input={engineRef.current.input}
            cameraRig={engineRef.current.cameraRig}
            throttlePct={snap.telemetry.throttlePct}
            afterburnerActive={snap.telemetry.afterburnerActive}
            gearDeployed={snap.telemetry.gearDeployed}
            flareCooldown={snap.flareCooldown}
            autopilot={snap.autopilot}
            onCycleCamera={() => engineRef.current?.setCameraMode('chase')}
            onToggleAutopilot={() => engineRef.current?.toggleAutopilot()}
            onToggleGear={() => engineRef.current?.toggleGear()}
            onDeployFlares={() => engineRef.current?.deployFlares()}
            onOpenMap={() => navigate('/world-map')}
            onPause={() => engineRef.current?.setPaused(!snap.paused)}
          />
        </>
      )}
    </main>
  );
};
