/**
 * Adaptive quality & DPR manager with hysteresis to keep mobile >= 30-60 FPS
 * and desktop >= 60 FPS without rapid quality oscillation.
 */
export class PerformanceManager {
  fps = 60;
  qualityTier = 3; // 0 (lowest) .. 3 (full requested)
  resolutionScale = 1.0;

  private accumTime = 0;
  private accumFrames = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  reset(initialScale = 1.0): void {
    this.qualityTier = 3;
    this.resolutionScale = initialScale;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
  }

  sample(dt: number, targetFps: number, dynamicEnabled: boolean): boolean {
    this.accumTime += dt;
    this.accumFrames += 1;
    if (this.accumTime < 0.8) return false;

    this.fps = Math.round(this.accumFrames / this.accumTime);
    this.accumTime = 0;
    this.accumFrames = 0;

    if (!dynamicEnabled) return false;

    const dropThreshold = Math.max(24, targetFps * 0.62);
    const recoverThreshold = Math.max(38, targetFps * 0.88);
    let changed = false;

    if (this.fps < dropThreshold) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 3) {
        this.lowFpsStreak = 0;
        if (this.qualityTier > 0) {
          this.qualityTier -= 1;
          changed = true;
        }
        if (this.resolutionScale > 0.72) {
          this.resolutionScale = Math.max(0.7, Number((this.resolutionScale - 0.1).toFixed(2)));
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
