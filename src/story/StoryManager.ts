import { ChapterManager, SEASON01_CHAPTERS } from './ChapterManager';
import { CheckpointManager } from './CheckpointManager';
import { StoryRewards, type StoryRewardGrant } from './StoryRewards';
import {
  createDefaultStorySave,
  loadLocalStorySave,
  loadLocalStorySettings,
  pullStoryFromCloud,
  saveLocalStorySave,
  saveLocalStorySettings,
  syncStoryToCloud,
} from './StorySaveService';
import type { StorySaveState, StorySettings } from './types';

export class StoryManager {
  static getCompletionPercentage(save: StorySaveState): number {
    return Math.min(
      100,
      Math.round((save.completedChapters.length / SEASON01_CHAPTERS.length) * 100),
    );
  }

  static loadState(uid: string | null | undefined, isGuest: boolean): {
    save: StorySaveState;
    settings: StorySettings;
  } {
    return {
      save: loadLocalStorySave(uid, isGuest),
      settings: loadLocalStorySettings(uid, isGuest),
    };
  }

  static async syncFromCloud(uid: string, localSave: StorySaveState): Promise<StorySaveState> {
    const cloud = await pullStoryFromCloud(uid);
    if (!cloud) return localSave;
    // Preserve whichever save has more completed chapters / XP
    const mergedCompleted = Array.from(
      new Set([...localSave.completedChapters, ...cloud.completedChapters]),
    );
    const mergedRecordings = Array.from(
      new Set([...localSave.collectedRecordings, ...cloud.collectedRecordings]),
    );
    const mergedRewards = Array.from(new Set([...localSave.claimedRewards, ...cloud.claimedRewards]));
    const winner = cloud.storyXp >= localSave.storyXp ? cloud : localSave;
    const merged: StorySaveState = {
      ...winner,
      completedChapters: mergedCompleted,
      collectedRecordings: mergedRecordings,
      claimedRewards: mergedRewards,
      storyXp: Math.max(localSave.storyXp, cloud.storyXp),
      openingWatched: localSave.openingWatched || cloud.openingWatched,
      secretEndingUnlocked: localSave.secretEndingUnlocked || cloud.secretEndingUnlocked,
    };
    saveLocalStorySave(uid, false, merged);
    return merged;
  }

  static async startNewStory(uid: string | null | undefined, isGuest: boolean): Promise<StorySaveState> {
    const fresh = {
      ...createDefaultStorySave(),
      started: true,
    };
    saveLocalStorySave(uid, isGuest, fresh);
    if (!isGuest && uid) await syncStoryToCloud(uid, fresh);
    return fresh;
  }

  static async saveProgress(
    uid: string | null | undefined,
    isGuest: boolean,
    save: StorySaveState,
  ): Promise<void> {
    saveLocalStorySave(uid, isGuest, save);
    if (!isGuest && uid) {
      await syncStoryToCloud(uid, save);
    }
  }

  static saveSettings(
    uid: string | null | undefined,
    isGuest: boolean,
    settings: StorySettings,
  ): void {
    saveLocalStorySettings(uid, isGuest, settings);
  }

  static async completeChapter(
    uid: string | null | undefined,
    isGuest: boolean,
    currentSave: StorySaveState,
    chapterId: string,
  ): Promise<{ nextSave: StorySaveState; grant: StoryRewardGrant }> {
    const { nextSave, grant } = StoryRewards.claimChapterCompletion(currentSave, chapterId);
    await this.saveProgress(uid, isGuest, nextSave);
    return { nextSave, grant };
  }

  static updateCheckpoint(
    uid: string | null | undefined,
    isGuest: boolean,
    save: StorySaveState,
    chapterId: string,
    objectiveIdx: number,
  ): StorySaveState {
    const next = CheckpointManager.recordCheckpoint(save, chapterId, objectiveIdx);
    saveLocalStorySave(uid, isGuest, next);
    return next;
  }

  static getChapterDef = ChapterManager.getChapter;
}
