/**
 * Adaptive quality & DPR manager with device capability detection and hysteresis
 * to keep mobile >= 30-60 FPS and desktop >= 60 FPS without rapid oscillation.
 */
export class PerformanceManager {
  fps = 60;
  qualityTier = 3; // 0 (lowest) .. 3 (full requested)
  resolutionScale = 1.0;

  private accumTime = 0;
  private accumFrames = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  static detectDeviceProfile(): { initialTier: number; initialScale: number } {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') {
      return { initialTier: 3, initialScale: 1.0 };
    }
    const cores = navigator.hardwareConcurrency ?? 8;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const smallViewport = Math.min(window.innerWidth, window.innerHeight) < 520;

    if (cores <= 4 || mem <= 3) {
      return { initialTier: 1, initialScale: 0.78 };
    }
    if (isCoarse || smallViewport || mem <= 4) {
      return { initialTier: 2, initialScale: 0.88 };
    }
    return { initialTier: 3, initialScale: 1.0 };
  }

  reset(initialScale?: number): void {
    const profile = PerformanceManager.detectDeviceProfile();
    this.qualityTier = profile.initialTier;
    this.resolutionScale = initialScale ?? profile.initialScale;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
  }

  sample(dt: number, targetFps: number, dynamicEnabled: boolean): boolean {
    this.accumTime += dt;
    this.accumFrames += 1;
    if (this.accumTime < 0.75) return false;

    this.fps = Math.round(this.accumFrames / this.accumTime);
    this.accumTime = 0;
    this.accumFrames = 0;

    if (!dynamicEnabled) return false;

    const dropThreshold = Math.max(24, targetFps * 0.65);
    const recoverThreshold = Math.max(38, targetFps * 0.88);
    let changed = false;

    if (this.fps < dropThreshold) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 2) {
        this.lowFpsStreak = 0;
        if (this.qualityTier > 0) {
          this.qualityTier -= 1;
          changed = true;
        }
        if (this.resolutionScale > 0.7) {
          this.resolutionScale = Math.max(0.68, Number((this.resolutionScale - 0.1).toFixed(2)));
          changed = true;
        }
      }
    } else if (this.fps >= recoverThreshold) {
      this.highFpsStreak += 1;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 5) {
        this.highFpsStreak = 0;
        if (this.resolutionScale < 1.0) {
          this.resolutionScale = Math.min(1.0, Number((this.resolutionScale + 0.08).toFixed(2)));
          changed = true;
        } else if (this.qualityTier < 3) {
          this.qualityTier += 1;
          changed = true;
        }
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }

    return changed;
  }
}
