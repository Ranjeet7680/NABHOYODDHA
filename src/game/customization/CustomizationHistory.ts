import type { AircraftCustomizationConfig } from './types';

export class CustomizationHistory {
  private past: AircraftCustomizationConfig[] = [];
  private future: AircraftCustomizationConfig[] = [];
  private readonly maxEntries = 30;

  push(snapshot: AircraftCustomizationConfig): void {
    this.past.push(structuredClone(snapshot));
    if (this.past.length > this.maxEntries) {
      this.past.shift();
    }
    this.future.length = 0;
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(current: AircraftCustomizationConfig): AircraftCustomizationConfig | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(structuredClone(current));
    return prev;
  }

  redo(current: AircraftCustomizationConfig): AircraftCustomizationConfig | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(structuredClone(current));
    return next;
  }

  clear(): void {
    this.past.length = 0;
    this.future.length = 0;
  }
}
