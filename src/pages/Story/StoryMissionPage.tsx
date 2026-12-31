import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Compass, Play, RotateCcw, Sparkles } from 'lucide-react';
import { RadioDialogueBox } from '../../components/story/RadioDialogueBox';
import { NabhoyoddhaEngine, type EngineUiSnapshot } from '../../game/NabhoyoddhaEngine';
import { ChapterManager } from '../../story/ChapterManager';
import { CheckpointManager } from '../../story/CheckpointManager';
import { CinematicDirector } from '../../story/CinematicDirector';
import { DialogueManager } from '../../story/DialogueManager';
import { MissionObjectives } from '../../story/MissionObjectives';
import { StoryManager } from '../../story/StoryManager';
import type { StoryRewardGrant } from '../../story/StoryRewards';
import type { DialogueEntry, StorySaveState } from '../../story/types';
import { useGameStore } from '../../store/useGameStore';
import { FlightHud } from '../../ui/FlightHud';
import { TouchControls } from '../../ui/TouchControls';
import { getWaypointWorldPos } from '../../world/TerrainHeight';

export const StoryMissionPage: React.FC = () => {
  const navigate = useNavigate();
  const { chapterId = 'chapter-01' } = useParams();
  const { authMode, profile, activeAircraftConfig, settings, updateSettings } = useGameStore();
  const isGuest = authMode !== 'firebase';

  const chapter = ChapterManager.getChapter(chapterId);
  const { save: initialSave, settings: storySettings } = StoryManager.loadState(profile.uid, isGuest);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NabhoyoddhaEngine | null>(null);
  const dialogueMgrRef = useRef<DialogueManager | null>(null);

  const [save, setSave] = useState<StorySaveState>(initialSave);
  const [snap, setSnap] = useState<EngineUiSnapshot | null>(null);
  const [objIdx, setObjIdx] = useState<number>(() =>
    Math.min(
      chapter.objectives.length - 1,
      CheckpointManager.parseObjectiveIndex(initialSave, chapter.id),
    ),
  );
  const [dialogueQueue, setDialogueQueue] = useState<DialogueEntry[]>([]);
  const [dialogueHistory, setDialogueHistory] = useState<DialogueEntry[]>([]);
  const [completedGrant, setCompletedGrant] = useState<StoryRewardGrant | null>(null);
  const [showSecretEnding, setShowSecretEnding] = useState(false);

  const objIdxRef = useRef(objIdx);
  objIdxRef.current = objIdx;
  const completedRef = useRef(false);

  const enqueueDialogues = (ids: string[]) => {
    const entries = ids.map((id) => DialogueManager.getEntry(id));
    if (entries.length === 0) return;
    setDialogueQueue((prev) => [...prev, ...entries]);
    setDialogueHistory((prev) => [...prev, ...entries]);
    const first = entries[0];
    dialogueMgrRef.current?.playRadioSquelch(storySettings.radioEffects, storySettings.sfxVolume);
    dialogueMgrRef.current?.speakNonBlocking(
      DialogueManager.getLocalizedText(first, storySettings.voiceLanguage),
      storySettings.voiceLanguage,
      storySettings.voiceVolume,
    );
  };

  useEffect(() => {
    dialogueMgrRef.current = new DialogueManager();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new NabhoyoddhaEngine(
      canvas,
      (nextSnap) => setSnap(nextSnap),
      () => navigate('/story'),
    );
    engineRef.current = engine;

    const chosenAircraft = chapter.aircraftIdOverride ?? profile.selectedAircraft;
    engine.applyFullSettings(settings, profile.selectedLivery);
    engine.setSelectedAircraft(chosenAircraft);
    if (!chapter.aircraftIdOverride) {
      engine.applyAircraftCustomization(activeAircraftConfig);
    }
    engine.setTimeOfDay(chapter.timeOfDay);
    engine.setWeather(chapter.weather);
    engine.startMode('free-flight', true, chapter.runwayStart);
    if (!chapter.runwayStart && chapter.startWaypoint !== '01') {
      engine.selectFreeWaypoint(chapter.startWaypoint);
    }

    enqueueDialogues(chapter.introDialogueIds);

    const interval = window.setInterval(() => {
      if (completedRef.current) return;
      const curIdx = objIdxRef.current;
      const obj = chapter.objectives[curIdx];
      if (!obj) return;

      const wp = getWaypointWorldPos(obj.waypointId);
      const pos = engine.flight.position;
      const tel = engine.flight.getTelemetry();

      const res = MissionObjectives.evaluateObjective({
        objective: obj,
        jetX: pos.x,
        jetY: pos.y,
        jetZ: pos.z,
        speedKmh: tel.speedKmh,
        aglM: tel.aglM,
        difficulty: storySettings.difficulty,
      });

      if (res.completed) {
        const nextIdx = curIdx + 1;
        if (nextIdx >= chapter.objectives.length) {
          completedRef.current = true;
          engine.setPaused(true);
          enqueueDialogues(chapter.outroDialogueIds);
          void StoryManager.completeChapter(profile.uid, isGuest, save, chapter.id).then(
            ({ nextSave, grant }) => {
              setSave(nextSave);
              setCompletedGrant(grant);
            },
          );
        } else {
          setObjIdx(nextIdx);
          if (nextIdx === 1 && chapter.midDialogueIds.length > 0) {
            enqueueDialogues(chapter.midDialogueIds);
          }
          if (storySettings.autoCheckpoints) {
            setSave((prev) => StoryManager.updateCheckpoint(profile.uid, isGuest, prev, chapter.id, nextIdx));
          }
        }
      }
      void wp;
    }, 250);

    return () => {
      window.clearInterval(interval);
      dialogueMgrRef.current?.dispose();
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  // Auto-advance dialogue banner
  useEffect(() => {
    if (dialogueQueue.length === 0) return;
    const t = window.setTimeout(() => {
      setDialogueQueue((prev) => prev.slice(1));
    }, 6200);
    return () => window.clearTimeout(t);
  }, [dialogueQueue]);

  const activeLine = dialogueQueue[0] ?? null;
  const currentObjective = chapter.objectives[objIdx] ?? chapter.objectives[chapter.objectives.length - 1];
  const nextChapterId = ChapterManager.getNextChapterId(chapter.id);

  if (showSecretEnding) {
    return (
      <div className="h-[100dvh] w-screen bg-[#040810] p-4">
        <CinematicDirector
          cinematicId="secret-ending"
          lang={storySettings.subtitleLanguage}
          reducedFlashing={storySettings.reducedFlashing}
          onComplete={() => navigate('/story')}
          onSkip={() => navigate('/story')}
        />
      </div>
    );
  }

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#040810] select-none">
      <canvas ref={canvasRef} id="game-canvas" className="block h-full w-full" />

      {/* Top-Left Story Objective Tracker */}
      <div className="pointer-events-auto fixed left-3 top-[106px] sm:left-6 z-30 max-w-xs rounded-xl border border-amber-400/40 bg-[#071321]/85 px-3.5 py-2.5 text-xs backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-widest text-amber-300">
          <span>CH {String(chapter.number).padStart(2, '0')} · {chapter.title.toUpperCase()}</span>
          <button
            type="button"
            onClick={() => navigate('/story')}
            className="text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-1 font-bold text-white">
          Objective {objIdx + 1}/{chapter.objectives.length}: {currentObjective.label}
        </div>
        <div className="mt-1 text-[11px] text-cyan-300">{currentObjective.hint}</div>
      </div>

      {/* Flight HUD & Touch Controls */}
      {snap && engineRef.current && !completedGrant && (
        <>
          <FlightHud
            snap={snap}
            muted={settings.audio.muted}
            onPause={() => engineRef.current?.setPaused(!snap.paused)}
            onCycleCamera={() => {
              const e = engineRef.current;
              if (!e) return;
              const modes = ['chase', 'close-chase', 'cockpit', 'wing-mount', 'front-view', 'fly-by', 'free-orbit', 'cinematic-auto'] as const;
              const cur = modes.indexOf(snap.cameraId as typeof modes[number]);
              e.setCameraMode(modes[(cur + 1) % modes.length]);
            }}
            onToggleAutopilot={() => engineRef.current?.toggleAutopilot()}
            onToggleBasicUltra={() => engineRef.current?.toggleBasicUltra()}
            onReset={() => engineRef.current?.resetCurrentMode()}
            onToggleMute={() =>
              updateSettings({ audio: { ...settings.audio, muted: !settings.audio.muted } })
            }
            onToggleHud={() => engineRef.current?.toggleHud()}
            onStartEvolution={() => engineRef.current?.startMode('graphics-evolution', true)}
            onOpenSettings={() => navigate('/story')}
          />

          <TouchControls
            input={engineRef.current.input}
            cameraRig={engineRef.current.cameraRig}
            throttlePct={snap.telemetry.throttlePct}
            afterburnerActive={snap.telemetry.afterburnerActive}
            gearDeployed={snap.telemetry.gearDeployed}
            flareCooldown={snap.flareCooldown}
            joystickSizePx={settings.controls.joystickSizePx}
            joystickMode={settings.controls.joystickMode}
            opacity={settings.controls.touchOpacity}
            leftHanded={settings.controls.leftHanded}
            autopilot={snap.autopilot}
            onCycleCamera={() => {
              const e = engineRef.current;
              if (!e) return;
              const modes = ['chase', 'close-chase', 'cockpit', 'wing-mount', 'front-view', 'fly-by', 'free-orbit', 'cinematic-auto'] as const;
              const cur = modes.indexOf(snap.cameraId as typeof modes[number]);
              e.setCameraMode(modes[(cur + 1) % modes.length]);
            }}
            onToggleAutopilot={() => engineRef.current?.toggleAutopilot()}
            onToggleGear={() => engineRef.current?.toggleGear()}
            onDeployFlares={() => engineRef.current?.deployFlares()}
          />
        </>
      )}

      {/* Radio Dialogue Subtitles */}
      <RadioDialogueBox
        activeLine={activeLine}
        history={dialogueHistory}
        lang={storySettings.subtitleLanguage}
        subtitleSize={storySettings.subtitleSize}
        onReplay={() => {
          if (!activeLine) return;
          dialogueMgrRef.current?.playRadioSquelch(storySettings.radioEffects, storySettings.sfxVolume);
          dialogueMgrRef.current?.speakNonBlocking(
            DialogueManager.getLocalizedText(activeLine, storySettings.voiceLanguage),
            storySettings.voiceLanguage,
            storySettings.voiceVolume,
          );
        }}
        onSkip={() => setDialogueQueue((prev) => prev.slice(1))}
      />

      {/* Chapter Completion Overlay */}
      {completedGrant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="ny-glass w-full max-w-lg rounded-3xl border border-amber-400/50 p-6 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <div className="text-xs font-bold tracking-[0.25em] text-amber-300 uppercase">
              CHAPTER 0{chapter.number} COMPLETE
            </div>
            <h2 className="font-heading text-2xl font-black text-white">
              {chapter.number === 7 ? 'MISSION ACCOMPLISHED — RISE OF GARUDA' : chapter.title}
            </h2>
            <p className="text-xs text-slate-300">
              {chapter.number === 7
                ? 'Every flight has a purpose. The Nila Coast rescue network is restored.'
                : chapter.summary}
            </p>

            <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-xs space-y-1.5">
              <div className="font-bold text-cyan-300">Reward: {completedGrant.badgeUnlocked}</div>
              <div className="text-slate-200">{completedGrant.rewardItem}</div>
              <div className="font-bold text-emerald-300">
                {completedGrant.alreadyClaimed
                  ? 'Already Claimed (Replay)'
                  : `+${completedGrant.xpGranted} Story XP Earned`}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {nextChapterId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/story/play/${nextChapterId}`)}
                  className="ny-btn-gold flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-black"
                >
                  <Play className="h-4 w-4 fill-current" /> Continue to Chapter 0{chapter.number + 1}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSecretEnding(true)}
                  className="ny-btn-gold flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-black"
                >
                  <Sparkles className="h-4 w-4" /> Watch Secret Ending (Season 02)
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold"
              >
                <RotateCcw className="h-4 w-4" /> Replay
              </button>
              <button
                type="button"
                onClick={() => navigate('/story')}
                className="flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-4 py-3 text-xs font-bold text-cyan-200"
              >
                <Compass className="h-4 w-4" /> Story Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
