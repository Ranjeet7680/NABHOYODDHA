import { FIXED_TIMESTEP_SEC, MAX_FRAME_DELTA_SEC } from './FlightPhysics';
import type { FlightControlInput, FlightModel, FlightSettings } from '../physics/FlightModel';

/**
 * Deterministic fixed-timestep (1/60s) simulation driver decoupled from render framerate.
 */
export class FlightSimulation {
  private accumulator = 0;

  reset(): void {
    this.accumulator = 0;
  }

  advance(
    rawDeltaSec: number,
    flight: FlightModel,
    input: FlightControlInput,
    settings: FlightSettings,
    turbulence = 0,
    onFixedStep?: (fixedDt: number) => void,
  ): number {
    this.accumulator += Math.min(rawDeltaSec, MAX_FRAME_DELTA_SEC);
    let steps = 0;
    while (this.accumulator >= FIXED_TIMESTEP_SEC && steps < 6) {
      flight.step(FIXED_TIMESTEP_SEC, input, settings, turbulence);
      onFixedStep?.(FIXED_TIMESTEP_SEC);
      this.accumulator -= FIXED_TIMESTEP_SEC;
      steps += 1;
    }
    return steps;
  }
}
