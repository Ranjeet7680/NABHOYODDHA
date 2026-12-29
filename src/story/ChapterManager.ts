import { CHAPTER_01 } from './chapters/chapter01';
import { CHAPTER_02 } from './chapters/chapter02';
import { CHAPTER_03 } from './chapters/chapter03';
import { CHAPTER_04 } from './chapters/chapter04';
import { CHAPTER_05 } from './chapters/chapter05';
import { CHAPTER_06 } from './chapters/chapter06';
import { CHAPTER_07 } from './chapters/chapter07';
import type { ChapterDef } from './types';

export const SEASON01_CHAPTERS: ChapterDef[] = [
  CHAPTER_01,
  CHAPTER_02,
  CHAPTER_03,
  CHAPTER_04,
  CHAPTER_05,
  CHAPTER_06,
  CHAPTER_07,
];

export const CHAPTER_BY_ID: Record<string, ChapterDef> = Object.fromEntries(
  SEASON01_CHAPTERS.map((c) => [c.id, c]),
);

export class ChapterManager {
  static getChapters(): ChapterDef[] {
    return SEASON01_CHAPTERS;
  }

  static getChapter(id: string): ChapterDef {
    return CHAPTER_BY_ID[id] ?? CHAPTER_01;
  }

  static isChapterUnlocked(chapterId: string, completedChapters: string[]): boolean {
    const idx = SEASON01_CHAPTERS.findIndex((c) => c.id === chapterId);
    if (idx <= 0) return true;
    const prev = SEASON01_CHAPTERS[idx - 1];
    return completedChapters.includes(prev.id);
  }

  static getNextChapterId(currentId: string): string | null {
    const idx = SEASON01_CHAPTERS.findIndex((c) => c.id === currentId);
    if (idx < 0 || idx >= SEASON01_CHAPTERS.length - 1) return null;
    return SEASON01_CHAPTERS[idx + 1].id;
  }
}
