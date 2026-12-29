import type { TimeOfDayId, WeatherId } from '../data/worldData';

export type StoryDifficultyId = 'explorer' | 'pilot' | 'veteran' | 'legendary';
export type StoryLangId = 'en' | 'hi' | 'hinglish';

export interface StoryCharacterDef {
  id: 'ranjeet' | 'aditya' | 'aarya' | 'veer' | 'garuda-ai' | 'mystery';
  name: string;
  callsign: string;
  role: string;
  bio: string;
  badgeColor: string;
}

export interface DialogueEntry {
  id: string;
  speaker: StoryCharacterDef['id'];
  en: string;
  hi: string;
  hinglish: string;
  durationSec?: number;
}

export interface StoryObjectiveDef {
  id: string;
  label: string;
  waypointId: string;
  radiusM: number;
  kind: 'takeoff' | 'waypoint' | 'scan' | 'formation' | 'storm-beacon' | 'land';
  hint: string;
}

export interface ChapterDef {
  id: string;
  number: number;
  title: string;
  hindiTitle: string;
  location: string;
  startWaypoint: string;
  runwayStart: boolean;
  aircraftIdOverride?: string;
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  difficultyLabel: string;
  xpReward: number;
  rewardBadge: string;
  rewardItem: string;
  recordingTitle: string;
  summary: string;
  objectives: StoryObjectiveDef[];
  introDialogueIds: string[];
  midDialogueIds: string[];
  outroDialogueIds: string[];
}

export interface StorySettings {
  difficulty: StoryDifficultyId;
  cinematicQuality: 'low' | 'high' | 'ultra';
  subtitleLanguage: StoryLangId;
  subtitleSize: 'small' | 'medium' | 'large';
  voiceLanguage: StoryLangId;
  voiceVolume: number;
  scoreVolume: number;
  sfxVolume: number;
  radioEffects: boolean;
  autoCheckpoints: boolean;
  navigationAssist: boolean;
  reducedMotion: boolean;
  reducedFlashing: boolean;
  skipWatchedCinematics: boolean;
  cameraShake: boolean;
  controllerVibration: boolean;
}

export interface StorySaveState {
  schemaVersion: 1;
  seasonId: 'season01';
  started: boolean;
  openingWatched: boolean;
  secretEndingUnlocked: boolean;
  currentChapterId: string;
  completedChapters: string[];
  claimedRewards: string[];
  collectedRecordings: string[];
  watchedCinematics: string[];
  decisions: Record<string, string>;
  storyXp: number;
  playTimeSec: number;
  lastCheckpoint: string;
  updatedAt: string;
}
