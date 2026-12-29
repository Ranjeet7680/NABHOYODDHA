import { getWaypointWorldPos } from '../world/TerrainHeight';
import type { StoryDifficultyId, StoryObjectiveDef } from './types';

const DIFFICULTY_TOLERANCE: Record<StoryDifficultyId, number> = {
  explorer: 1.45,
  pilot: 1.15,
  veteran: 1.0,
  legendary: 0.85,
};

export class MissionObjectives {
  static evaluateObjective(params: {
    objective: StoryObjectiveDef;
    jetX: number;
    jetY: number;
    jetZ: number;
    speedKmh: number;
    aglM: number;
    difficulty: StoryDifficultyId;
  }): { completed: boolean; distanceM: number } {
    const { objective, jetX, jetY, jetZ, speedKmh, aglM, difficulty } = params;
    const wp = getWaypointWorldPos(objective.waypointId);
    const distH = Math.hypot(wp.x - jetX, wp.z - jetZ);
    const dist3D = Math.hypot(wp.x - jetX, wp.y - jetY, wp.z - jetZ);
    const tol = DIFFICULTY_TOLERANCE[difficulty] ?? 1.0;

    if (objective.kind === 'takeoff') {
      return {
        completed: aglM > 65 && speedKmh > 260 && distH > 350,
        distanceM: Math.round(distH),
      };
    }

    if (objective.kind === 'land') {
      return {
        completed: distH < 750 * tol && aglM < 120,
        distanceM: Math.round(distH),
      };
    }

    return {
      completed: dist3D <= objective.radiusM * tol || distH <= objective.radiusM * tol,
      distanceM: Math.round(distH),
    };
  }
}
