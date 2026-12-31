import { TRAILER_DURATION_SEC } from './SceneTimeline';
import type { TrailerDirector } from './TrailerDirector';

export type ExportResolutionPreset = '4k60' | '1080p60';

export interface ExportProgress {
  active: boolean;
  mode: 'browser-recorder' | 'offline-hook';
  progressPct: number;
  statusText: string;
  error?: string;
}

declare global {
  interface Window {
    __TRAILER_EXPORT__?: {
      seekAndRenderFrame: (frameIndex: number, fps: number, width: number, height: number) => {
        masterTimeSec: number;
        sceneId: string;
      };
      seekAndRenderReelFrame: (frameIndex: number, fps: number, width: number, height: number) => {
        masterTimeSec: number;
        sceneId: string;
      };
      getDurationSec: () => number;
    };
  }
}

/**
 * Manages both:
 * 1. Deterministic offline frame-stepped export hooks (`window.__TRAILER_EXPORT__`) used by
 *    `scripts/export-trailer.mjs` + `ffmpeg.exe` for zero-drop 4K60 H.264/AAC MP4 output.
 * 2. Real-time browser MediaRecorder capture fallback with synchronized MP3 audio muxing
 *    and automatic playback-control hiding during recording.
 */
export class VideoExportManager {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private aborted = false;

  installOfflineHook(director: TrailerDirector): void {
    window.__TRAILER_EXPORT__ = {
      getDurationSec: () => TRAILER_DURATION_SEC,
      seekAndRenderFrame: (frameIndex: number, fps: number, width: number, height: number) => {
        director.audio.setOfflineMode(true);
        director.setExportResolution(width, height);
        const dt = 1 / fps;
        const t = Math.min(TRAILER_DURATION_SEC, frameIndex * dt);
        director.audio.setOfflineTime(t);
        const state = director.renderAtTime(t, dt);
        return {
          masterTimeSec: t,
          sceneId: state.scene.id,
        };
      },
      seekAndRenderReelFrame: (frameIndex: number, fps: number, width: number, height: number) => {
        director.audio.setOfflineMode(true);
        director.setExportResolution(width, height);
        const dt = 1 / fps;
        const reelSec = frameIndex * dt;
        director.audio.setOfflineTime(reelSec);
        const state = director.renderReelAtTime(reelSec, dt);
        return {
          masterTimeSec: state.masterTimeSec,
          sceneId: state.scene.id,
        };
      },
    };
  }

  uninstallOfflineHook(): void {
    delete window.__TRAILER_EXPORT__;
  }

  async recordRealtimeBrowserCapture(
    canvas: HTMLCanvasElement,
    director: TrailerDirector,
    preset: ExportResolutionPreset,
    onProgress: (p: ExportProgress) => void,
  ): Promise<void> {
    this.aborted = false;
    const width = preset === '4k60' ? 3840 : 1920;
    const height = preset === '4k60' ? 2160 : 1080;
    director.setExportResolution(width, height);

    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      throw new Error('Browser MediaRecorder/captureStream is unavailable. Run `npm run export:trailer` for deterministic 4K60 MP4 export.');
    }

    const mimeCandidates = [
      'video/mp4;codecs=avc1.640033,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    const canvasStream = canvas.captureStream(60);
    const combinedStream = new MediaStream(canvasStream.getVideoTracks());

    // Capture original MP3 audio element stream if supported by browser
    const audioEl = new Audio('/assets/audio/NABHOYODDHA.mp3');
    audioEl.crossOrigin = 'anonymous';
    const captureAudio = (audioEl as HTMLAudioElement & { captureStream?: () => MediaStream }).captureStream?.();
    if (captureAudio) {
      for (const track of captureAudio.getAudioTracks()) {
        combinedStream.addTrack(track);
      }
    }

    this.chunks = [];
    this.recorder = new MediaRecorder(combinedStream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: preset === '4k60' ? 45_000_000 : 18_000_000,
      audioBitsPerSecond: 320_000,
    });

    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };

    const completed = new Promise<Blob>((resolve, reject) => {
      if (!this.recorder) return reject(new Error('No recorder'));
      this.recorder.onstop = () => {
        audioEl.pause();
        const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
        resolve(blob);
      };
      this.recorder.onerror = () => reject(new Error('MediaRecorder error'));
    });

    director.audio.pause();
    await director.audio.seek(0);
    this.recorder.start(1000);
    await Promise.all([director.play(), audioEl.play().catch(() => {})]);

    const poll = window.setInterval(() => {
      if (this.aborted) return;
      const t = director.audio.getMasterTimeSec();
      const pct = Math.min(100, (t / TRAILER_DURATION_SEC) * 100);
      onProgress({
        active: true,
        mode: 'browser-recorder',
        progressPct: pct,
        statusText: `Recording real-time ${width}×${height} (${t.toFixed(1)}s / ${TRAILER_DURATION_SEC.toFixed(1)}s)`,
      });
      if (t >= TRAILER_DURATION_SEC - 0.05 || !director.audio.isPlaying()) {
        window.clearInterval(poll);
        if (this.recorder?.state === 'recording') this.recorder.stop();
      }
    }, 250);

    const blob = await completed;
    window.clearInterval(poll);
    if (this.aborted) return;

    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NABHOYODDHA_Official_Gameplay_Trailer.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    onProgress({
      active: false,
      mode: 'browser-recorder',
      progressPct: 100,
      statusText: `Saved NABHOYODDHA_Official_Gameplay_Trailer.${ext}`,
    });
  }

  abort(): void {
    this.aborted = true;
    if (this.recorder?.state === 'recording') {
      this.recorder.stop();
    }
  }
}
