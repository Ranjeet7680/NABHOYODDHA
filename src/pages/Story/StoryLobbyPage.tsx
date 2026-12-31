import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Film,
  Lock,
  MapPin,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { JetPreviewCanvas } from '../../components/game/JetPreviewCanvas';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { WAYPOINT_BY_ID } from '../../data/worldData';
import { createDefaultCustomizationConfig } from '../../game/customization/AircraftPresets';
import { LiveryManager } from '../../game/customization/LiveryManager';
import { ChapterManager, SEASON01_CHAPTERS } from '../../story/ChapterManager';
import { CharacterManager } from '../../story/CharacterManager';
import { CinematicDirector, type CinematicId } from '../../story/CinematicDirector';
import { StoryManager } from '../../story/StoryManager';
import type { StoryDifficultyId, StoryLangId, StorySaveState, StorySettings } from '../../story/types';
import { useGameStore } from '../../store/useGameStore';

type StoryTab = 'hub' | 'chapters' | 'archive' | 'characters' | 'rewards' | 'settings';

export const StoryLobbyPage: React.FC = () => {
  const navigate = useNavigate();
  const { authMode, profile, pushNotification } = useGameStore();
  const isGuest = authMode !== 'firebase';

  const [save, setSave] = useState<StorySaveState>(() =>
    StoryManager.loadState(profile.uid, isGuest).save,
  );
  const [storySettings, setStorySettings] = useState<StorySettings>(() =>
    StoryManager.loadState(profile.uid, isGuest).settings,
  );
  const [activeTab, setActiveTab] = useState<StoryTab>('hub');
  const [activeCinematic, setActiveCinematic] = useState<CinematicId | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(save.currentChapterId);

  useEffect(() => {
    const local = StoryManager.loadState(profile.uid, isGuest);
    setSave(local.save);
    setStorySettings(local.settings);
    if (!isGuest && profile.uid) {
      void StoryManager.syncFromCloud(profile.uid, local.save).then((merged) => setSave(merged));
    }
  }, [profile.uid, isGuest]);

  const garudaShowcaseConfig = LiveryManager.applySkinPreset(
    createDefaultCustomizationConfig('garuda-gold', 'GARUDA MK-II ROYAL STEALTH', 'golden-garuda', profile.callsign),
    'golden-garuda',
  );

  const completionPct = StoryManager.getCompletionPercentage(save);
  const selectedChapter = ChapterManager.getChapter(selectedChapterId);

  const updateStorySettings = (partial: Partial<StorySettings>) => {
    const next = { ...storySettings, ...partial };
    setStorySettings(next);
    StoryManager.saveSettings(profile.uid, isGuest, next);
  };

  const handleNewStory = async () => {
    const fresh = await StoryManager.startNewStory(profile.uid, isGuest);
    setSave(fresh);
    setSelectedChapterId('chapter-01');
    if (storySettings.skipWatchedCinematics && save.openingWatched) {
      navigate('/story/play/chapter-01');
    } else {
      setActiveCinematic('opening-60s');
    }
  };

  const handleContinue = () => {
    navigate(`/story/play/${save.currentChapterId || 'chapter-01'}`);
  };

  if (activeCinematic) {
    return (
      <div className="h-[100dvh] w-screen bg-[#040810] p-3 sm:p-5">
        <CinematicDirector
          cinematicId={activeCinematic}
          lang={storySettings.subtitleLanguage}
          reducedFlashing={storySettings.reducedFlashing}
          onComplete={() => {
            const watched = Array.from(new Set([...save.watchedCinematics, activeCinematic]));
            const nextSave: StorySaveState = {
              ...save,
              openingWatched: save.openingWatched || activeCinematic === 'opening-60s',
              watchedCinematics: watched,
            };
            setSave(nextSave);
            void StoryManager.saveProgress(profile.uid, isGuest, nextSave);
            if (activeCinematic === 'opening-60s') {
              setActiveCinematic(null);
              navigate('/story/play/chapter-01');
            } else {
              setActiveCinematic(null);
            }
          }}
          onSkip={() => {
            if (activeCinematic === 'opening-60s') {
              const nextSave = { ...save, openingWatched: true };
              setSave(nextSave);
              void StoryManager.saveProgress(profile.uid, isGuest, nextSave);
              setActiveCinematic(null);
              navigate('/story/play/chapter-01');
            } else {
              setActiveCinematic(null);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="scrollable-page min-h-[100dvh] bg-[#040810] text-white">
      <TopNavBar />

      <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-5">
        {/* Hero Banner with 3D Garuda Gold Hangar */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-[#071321] min-h-[340px] grid lg:grid-cols-12">
          <div className="relative h-[260px] lg:h-[360px] lg:col-span-7">
            <JetPreviewCanvas
              aircraftId="garuda-gold"
              liveryId="golden-garuda"
              customization={garudaShowcaseConfig}
              backdropMode="hangar"
              hangarLighting="sunrise"
              cameraPreset="hero"
              autoRotate
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#071321]" />
          </div>

          <div className="flex flex-col justify-between p-6 lg:col-span-5 relative z-10">
            <div>
              <div className="flex items-center justify-between text-xs font-bold tracking-[0.22em] text-amber-300">
                <span>SEASON 01 · GARUDODAYA (गरुडोदय)</span>
                <span className="text-cyan-300">{completionPct}% COMPLETE</span>
              </div>
              <h1 className="font-heading mt-1.5 text-3xl sm:text-4xl font-black text-white">
                RISE OF GARUDA
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Year 2059. Twelve years after Captain Aditya’s disappearance inside the Project Garuda storm, a forgotten radio tower at Vayu Field transmits his final clue. Recover the 7 black-box logs and awaken Garuda Gold.
              </p>

              {/* Progress Badges */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-2.5">
                  <div className="text-[10px] text-slate-400">CHAPTERS</div>
                  <div className="font-bold text-amber-300">{save.completedChapters.length} / 7</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-2.5">
                  <div className="text-[10px] text-slate-400">RECORDINGS</div>
                  <div className="font-bold text-cyan-300">{save.collectedRecordings.length} / 7</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/75 p-2.5">
                  <div className="text-[10px] text-slate-400">STORY XP</div>
                  <div className="font-bold text-emerald-300">{save.storyXp}</div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {save.started ? (
                <button
                  type="button"
                  onClick={handleContinue}
                  className="ny-btn-gold flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-black"
                >
                  <Play className="h-4 w-4 fill-current" /> Continue Story
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleNewStory()}
                className={`${save.started ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200' : 'ny-btn-gold flex-1'} flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-black`}
              >
                <Sparkles className="h-4 w-4" /> New Story
              </button>
              <button
                type="button"
                onClick={() => setActiveCinematic('rajamudra-8s')}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3.5 text-xs font-bold text-cyan-200"
              >
                <Film className="h-4 w-4" /> 8s Reveal
              </button>
              <button
                type="button"
                onClick={() => navigate('/hangar')}
                className="flex min-h-[48px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" /> Hangar
              </button>
            </div>
          </div>
        </section>

        {/* Navigation Sub-Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'hub' as const, label: 'Story Map & Chapters', icon: Compass },
            { id: 'characters' as const, label: 'Characters', icon: Users },
            { id: 'archive' as const, label: 'Recordings & Cinematics', icon: BookOpen },
            { id: 'rewards' as const, label: 'Story Rewards', icon: Award },
            { id: 'settings' as const, label: 'Story Settings', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold ${
                  activeTab === t.id
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-[#071321]/75 text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4 text-cyan-300" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === 'hub' && (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Interactive Nila Coast Route Map */}
            <div className="ny-glass rounded-2xl p-4 lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-sm font-bold text-cyan-300 uppercase">
                  Nila Coast Campaign Route
                </h2>
                <span className="text-[11px] text-slate-400">48×48 km Grid</span>
              </div>

              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/15 bg-[#07182b]">
                <svg viewBox="0 0 480 480" className="h-full w-full">
                  <rect width="480" height="480" fill="#081a2d" />
                  {/* Coastline & mountain contour accents */}
                  <path d="M0,0 L480,0 L480,210 Q340,260 280,360 L0,480 Z" fill="#10293d" opacity="0.65" />
                  {/* Animated Chapter Route Polylines */}
                  {SEASON01_CHAPTERS.map((ch, idx) => {
                    if (idx === 0) return null;
                    const prev = WAYPOINT_BY_ID[SEASON01_CHAPTERS[idx - 1].objectives[0].waypointId];
                    const cur = WAYPOINT_BY_ID[ch.objectives[0].waypointId];
                    if (!prev || !cur) return null;
                    const done = save.completedChapters.includes(SEASON01_CHAPTERS[idx - 1].id);
                    return (
                      <line
                        key={ch.id}
                        x1={prev.x / 100}
                        y1={prev.z / 100}
                        x2={cur.x / 100}
                        y2={cur.z / 100}
                        stroke={done ? '#ffb341' : '#334155'}
                        strokeWidth={done ? 3 : 2}
                        strokeDasharray={done ? undefined : '6 6'}
                      />
                    );
                  })}

                  {SEASON01_CHAPTERS.map((ch) => {
                    const wp = WAYPOINT_BY_ID[ch.objectives[0].waypointId];
                    if (!wp) return null;
                    const done = save.completedChapters.includes(ch.id);
                    const unlocked = ChapterManager.isChapterUnlocked(ch.id, save.completedChapters);
                    const active = ch.id === selectedChapterId;
                    return (
                      <g
                        key={ch.id}
                        onClick={() => setSelectedChapterId(ch.id)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={wp.x / 100}
                          cy={wp.z / 100}
                          r={active ? 14 : 10}
                          fill={done ? '#43E99A' : unlocked ? '#FFB341' : '#334155'}
                          stroke="#ffffff"
                          strokeWidth={active ? 3 : 1.5}
                        />
                        <text
                          x={wp.x / 100}
                          y={wp.z / 100 + 22}
                          textAnchor="middle"
                          fill="#f5f8ff"
                          fontSize="11"
                          fontWeight="bold"
                        >
                          Ch.{ch.number} {ch.location.split('&')[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="rounded-xl border border-amber-400/30 bg-slate-950/75 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">
                    CHAPTER 0{selectedChapter.number}: {selectedChapter.title}
                  </span>
                  <span className="text-[11px] text-cyan-300">{selectedChapter.difficultyLabel}</span>
                </div>
                <div className="text-slate-300">{selectedChapter.summary}</div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>
                    <MapPin className="mr-1 inline h-3 w-3 text-cyan-300" />
                    {selectedChapter.location} · {selectedChapter.weather}
                  </span>
                  <span className="font-bold text-emerald-300">+{selectedChapter.xpReward} Story XP</span>
                </div>
              </div>
            </div>

            {/* Chapter List + Special Operation Mission 02: Operation Agni Prahar */}
            <div className="space-y-2.5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FF8533]/60 bg-gradient-to-r from-[#FF8533]/18 via-[#071321]/90 to-[#FF4141]/12 p-4">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-[#FF4141]/25 px-2 py-0.5 font-mono font-bold text-[#FF8533]">
                      SPECIAL OP · M02
                    </span>
                    <span className="font-heading text-base font-black text-white">
                      OPERATION AGNI PRAHAR
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    Kaalgarh Island · Black Vortex Fortress · 3 Shield Crystals & Core Boss · +2500 XP
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/story/agni-prahar')}
                  className="ny-btn-gold rounded-xl px-4 py-2.5 text-xs font-black"
                >
                  Launch Op
                </button>
              </div>

              {SEASON01_CHAPTERS.map((ch) => {
                const done = save.completedChapters.includes(ch.id);
                const unlocked = ChapterManager.isChapterUnlocked(ch.id, save.completedChapters);
                return (
                  <div
                    key={ch.id}
                    onClick={() => setSelectedChapterId(ch.id)}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 cursor-pointer transition ${
                      selectedChapterId === ch.id
                        ? 'border-amber-400 bg-amber-400/12'
                        : 'border-white/10 bg-[#071321]/75 hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="space-y-1 flex-1 min-w-[220px]">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono font-bold text-cyan-300">
                          CH {String(ch.number).padStart(2, '0')}
                        </span>
                        <span className="font-heading text-base font-black text-white">
                          {ch.title}
                        </span>
                        <span className="text-[11px] text-amber-300">({ch.hindiTitle})</span>
                        {done && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                        {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                      </div>
                      <div className="text-xs text-slate-300">
                        {ch.location} · {ch.timeOfDay} · {ch.weather} · Reward: {ch.rewardBadge}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/story/play/${ch.id}`);
                      }}
                      className={`rounded-xl px-4 py-2 text-xs font-black ${
                        unlocked
                          ? 'ny-btn-gold'
                          : 'cursor-not-allowed border border-white/10 bg-slate-900 text-slate-500'
                      }`}
                    >
                      {done ? 'Replay Chapter' : unlocked ? 'Launch Sortie' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'characters' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CharacterManager.getAll().map((c) => (
              <div key={c.id} className="ny-glass rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full font-heading text-sm font-black text-slate-950"
                    style={{ backgroundColor: c.badgeColor }}
                  >
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-heading text-base font-black text-white">{c.name}</div>
                    <div className="text-[11px] font-mono text-cyan-300">{c.callsign} · {c.role}</div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{c.bio}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'archive' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="ny-glass rounded-2xl p-4 space-y-3">
              <h3 className="font-heading text-sm font-bold text-amber-300 uppercase">
                Cinematic Vault
              </h3>
              {[
                { id: 'opening-60s' as CinematicId, title: 'Opening Cinematic (60s) — Project Garuda 2047', desc: 'Captain Aditya’s storm disappearance & Vayu Field 04:17 AM discovery.' },
                { id: 'rajamudra-8s' as CinematicId, title: 'RAJAMUDRA Season 01 Reveal Trailer (8s)', desc: 'Garuda Gold emergence & turquoise jewel emblem sequence.' },
                { id: 'secret-ending' as CinematicId, title: 'Post-Credits Secret Ending — Season 02: VAJRA', desc: 'Classified island radar & Project Vajra activation.' },
              ].map((cin) => (
                <div key={cin.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/70 p-3">
                  <div>
                    <div className="text-xs font-bold text-white">{cin.title}</div>
                    <div className="text-[11px] text-slate-400">{cin.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveCinematic(cin.id)}
                    className="rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200"
                  >
                    Watch
                  </button>
                </div>
              ))}
            </div>

            <div className="ny-glass rounded-2xl p-4 space-y-2.5">
              <h3 className="font-heading text-sm font-bold text-cyan-300 uppercase">
                Recovered Flight Recordings ({save.collectedRecordings.length}/7)
              </h3>
              {SEASON01_CHAPTERS.map((ch) => {
                const got = save.collectedRecordings.includes(ch.recordingTitle);
                return (
                  <div key={ch.id} className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs">
                    <div className="font-bold text-white">
                      {got ? ch.recordingTitle : `Chapter 0${ch.number} Black Box (Locked)`}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {got ? ch.summary : `Complete Chapter 0${ch.number} to decrypt this log.`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'rewards' && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SEASON01_CHAPTERS.map((ch) => {
              const claimed = save.claimedRewards.includes(ch.id);
              return (
                <div key={ch.id} className="ny-glass rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-amber-300">CHAPTER 0{ch.number}</span>
                    <span className={claimed ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                      {claimed ? 'CLAIMED ✓' : 'LOCKED'}
                    </span>
                  </div>
                  <div className="font-heading text-base font-bold text-white">{ch.rewardBadge}</div>
                  <div className="text-xs text-slate-300">{ch.rewardItem}</div>
                  <div className="text-[11px] text-cyan-300">+{ch.xpReward} Story XP (Separate from Rajamudra Pass)</div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="ny-glass rounded-2xl p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-300">Story Difficulty</span>
              <select
                value={storySettings.difficulty}
                onChange={(e) => updateStorySettings({ difficulty: e.target.value as StoryDifficultyId })}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="explorer">Explorer (Generous Tolerances)</option>
                <option value="pilot">Pilot (Standard)</option>
                <option value="veteran">Veteran (Precision)</option>
                <option value="legendary">Legendary (Ace Margin)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-300">Dialogue &amp; Subtitle Language</span>
              <select
                value={storySettings.subtitleLanguage}
                onChange={(e) =>
                  updateStorySettings({
                    subtitleLanguage: e.target.value as StoryLangId,
                    voiceLanguage: e.target.value as StoryLangId,
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="hinglish">Hinglish (Authentic Radio Mix)</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-300">Subtitle Size</span>
              <select
                value={storySettings.subtitleSize}
                onChange={(e) =>
                  updateStorySettings({ subtitleSize: e.target.value as StorySettings['subtitleSize'] })
                }
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </label>
            {[
              { label: 'Radio Transmission Effects', key: 'radioEffects' as const },
              { label: 'Automatic Checkpoints', key: 'autoCheckpoints' as const },
              { label: 'Navigation Guidance', key: 'navigationAssist' as const },
              { label: 'Reduced Flashing (Lightning)', key: 'reducedFlashing' as const },
              { label: 'Skip Watched Cinematics', key: 'skipWatchedCinematics' as const },
              { label: 'Camera Shake', key: 'cameraShake' as const },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2.5">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={storySettings[item.key]}
                  onChange={(e) => updateStorySettings({ [item.key]: e.target.checked })}
                  className="accent-amber-400"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() => {
                void StoryManager.startNewStory(profile.uid, isGuest).then((s) => {
                  setSave(s);
                  pushNotification({
                    title: 'Story Reset',
                    message: 'Season 01 progression reset to Chapter 01.',
                    type: 'info',
                  });
                });
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-950/40 px-3 py-2 font-bold text-rose-200"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Story Progress
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
