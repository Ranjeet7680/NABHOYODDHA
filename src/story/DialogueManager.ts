import enLines from './dialogues/en.json';
import hiLines from './dialogues/hi.json';
import hinglishLines from './dialogues/hinglish.json';
import { STORY_CHARACTERS } from './CharacterManager';
import type { DialogueEntry, StoryCharacterDef, StoryLangId } from './types';

const SPEAKER_MAP: Record<string, StoryCharacterDef['id']> = {
  open_01: 'aditya',
  open_02: 'aditya',
  open_03: 'mystery',
  ch1_intro_1: 'aarya',
  ch1_intro_2: 'ranjeet',
  ch1_mid_1: 'aarya',
  ch1_outro_1: 'aarya',
  ch2_intro_1: 'aditya',
  ch2_mid_1: 'aarya',
  ch2_outro_1: 'aarya',
  ch3_intro_1: 'aarya',
  ch3_mid_1: 'aarya',
  ch3_outro_1: 'aarya',
  ch4_intro_1: 'aarya',
  ch4_intro_2: 'ranjeet',
  ch4_mid_1: 'garuda-ai',
  ch4_outro_1: 'aarya',
  ch5_intro_1: 'veer',
  ch5_mid_1: 'veer',
  ch5_outro_1: 'garuda-ai',
  ch6_intro_1: 'aarya',
  ch6_mid_1: 'garuda-ai',
  ch6_outro_1: 'ranjeet',
  ch7_intro_1: 'veer',
  ch7_mid_1: 'garuda-ai',
  ch7_outro_1: 'aditya',
  secret_01: 'mystery',
};

const EN = enLines as Record<string, string>;
const HI = hiLines as Record<string, string>;
const HINGLISH = hinglishLines as Record<string, string>;

export class DialogueManager {
  private audioCtx: AudioContext | null = null;

  static getEntry(id: string): DialogueEntry {
    return {
      id,
      speaker: SPEAKER_MAP[id] ?? 'aarya',
      en: EN[id] ?? '',
      hi: HI[id] ?? EN[id] ?? '',
      hinglish: HINGLISH[id] ?? EN[id] ?? '',
      durationSec: 5.5,
    };
  }

  static getLocalizedText(entry: DialogueEntry, lang: StoryLangId): string {
    return entry[lang] || entry.en;
  }

  static getSpeaker(entry: DialogueEntry): StoryCharacterDef {
    return STORY_CHARACTERS[entry.speaker];
  }

  /**
   * Plays a crisp synthesized VHF radio squelch & telemetry chirp using Web Audio
   * without blocking subtitle presentation if no voice files or TTS are available.
   */
  playRadioSquelch(enabled: boolean, volume: number): void {
    if (!enabled || volume <= 0.01) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.07);
      gain.gain.setValueAtTime(0.08 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // non-blocking audio fallback
    }
  }

  speakNonBlocking(text: string, lang: StoryLangId, volume: number): void {
    if (volume <= 0.02 || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      u.volume = Math.min(1, Math.max(0, volume));
      u.rate = 0.96;
      window.speechSynthesis.speak(u);
    } catch {
      // subtitles remain visible cleanly
    }
  }

  stopSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }

  dispose(): void {
    this.stopSpeech();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
  }
}
