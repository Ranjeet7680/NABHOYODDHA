import type { StorySaveState } from './types';

export class CheckpointManager {
  static recordCheckpoint(
    save: StorySaveState,
    chapterId: string,
    objectiveIndex: number,
  ): StorySaveState {
    return {
      ...save,
      currentChapterId: chapterId,
      lastCheckpoint: `${chapterId}:${objectiveIndex}`,
      updatedAt: new Date().toISOString(),
    };
  }

  static parseObjectiveIndex(save: StorySaveState, chapterId: string): number {
    const [cid, rawIdx] = (save.lastCheckpoint || '').split(':');
    if (cid !== chapterId) return 0;
    const n = Number(rawIdx);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
}
