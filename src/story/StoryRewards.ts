import { CHAPTER_BY_ID, SEASON01_CHAPTERS } from './ChapterManager';
import type { StorySaveState } from './types';

export interface StoryRewardGrant {
  xpGranted: number;
  badgeUnlocked: string;
  rewardItem: string;
  recordingUnlocked: string;
  alreadyClaimed: boolean;
}

/**
 * Distributes Season 01 story progression rewards once per chapter while keeping
 * Story XP strictly separate from RAJAMUDRA Pass XP and paid cosmetics.
 */
export class StoryRewards {
  static claimChapterCompletion(
    save: StorySaveState,
    chapterId: string,
  ): { nextSave: StorySaveState; grant: StoryRewardGrant } {
    const chapter = CHAPTER_BY_ID[chapterId];
    if (!chapter) {
      return {
        nextSave: save,
        grant: {
          xpGranted: 0,
          badgeUnlocked: '',
          rewardItem: '',
          recordingUnlocked: '',
          alreadyClaimed: true,
        },
      };
    }

    const alreadyClaimed = save.claimedRewards.includes(chapter.id);
    const completedChapters = save.completedChapters.includes(chapter.id)
      ? save.completedChapters
      : [...save.completedChapters, chapter.id];
    const claimedRewards = alreadyClaimed ? save.claimedRewards : [...save.claimedRewards, chapter.id];
    const collectedRecordings = save.collectedRecordings.includes(chapter.recordingTitle)
      ? save.collectedRecordings
      : [...save.collectedRecordings, chapter.recordingTitle];

    const xpGranted = alreadyClaimed ? 0 : chapter.xpReward;
    const nextStoryXp = save.storyXp + xpGranted;
    const completionPct = Math.round((completedChapters.length / SEASON01_CHAPTERS.length) * 100);
    void completionPct;

    const secretUnlocked =
      save.secretEndingUnlocked || completedChapters.includes('chapter-07');

    const idx = SEASON01_CHAPTERS.findIndex((c) => c.id === chapter.id);
    const nextChapter =
      idx >= 0 && idx < SEASON01_CHAPTERS.length - 1
        ? SEASON01_CHAPTERS[idx + 1].id
        : chapter.id;

    return {
      nextSave: {
        ...save,
        started: true,
        completedChapters,
        claimedRewards,
        collectedRecordings,
        storyXp: nextStoryXp,
        currentChapterId: nextChapter,
        secretEndingUnlocked: secretUnlocked,
        lastCheckpoint: `${nextChapter}:0`,
        updatedAt: new Date().toISOString(),
      },
      grant: {
        xpGranted,
        badgeUnlocked: chapter.rewardBadge,
        rewardItem: chapter.rewardItem,
        recordingUnlocked: chapter.recordingTitle,
        alreadyClaimed,
      },
    };
  }
}
