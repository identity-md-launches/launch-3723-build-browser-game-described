// The orchard is built once and shared by every scene and run.
import { World } from './world';
import type { EndReason } from './run';

let world: World | null = null;

export function getWorld(): World {
  if (!world) world = new World();
  return world;
}

/** What the end screen shows about the run that just finished. */
export interface RunResult {
  won: boolean;
  reason: EndReason;
  score: number;
  fireflies: number;
  caught: number;
  terrace: number;
  strikes: number;
  timeLeft: number;
  steals: number;
  golden: number;
  lamps: number;
  difficulty: string;
  maxStrikes: number;
}
