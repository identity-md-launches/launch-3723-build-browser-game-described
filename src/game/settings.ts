// Difficulty: chosen on the title screen, kept for the session (nothing is stored).
// Every number here changes play; see README "Difficulty".

export type DifficultyId = 'gentle' | 'standard' | 'hard';

export interface Difficulty {
  id: DifficultyId;
  label: string;
  /** One line shown under the selector. */
  blurb: string;
  /** Seconds from the start of a run until dawn. */
  night: number;
  /** Owl strikes the lantern survives before it goes out. */
  strikes: number;
  /** Fireflies the greenhouse needs. */
  goal: number;
  /** Fireflies each ramp lamp costs to light: terrace 1 to 2, terrace 2 to 3. */
  lampCost: [number, number];
  /** Multiplies how fast open moonlight fills the exposure meter. */
  exposure: number;
  /** Owls circling each terrace. */
  owls: [number, number, number];
  /** Bats roosting on each terrace. */
  bats: [number, number, number];
  /** Bat chase speed in m/s (the fox walks 5.4 and sprints 9.6). */
  batSpeed: number;
  /** Seconds the hood stays shut on a full meter. */
  hoodSeconds: number;
}

export const DIFFICULTIES: Difficulty[] = [
  {
    id: 'gentle',
    label: 'Gentle',
    blurb: '7:00 of night, 4 lantern strikes, slow bats',
    night: 420,
    strikes: 4,
    goal: 12,
    lampCost: [5, 6],
    exposure: 0.72,
    owls: [1, 2, 2],
    bats: [1, 1, 2],
    batSpeed: 4.8,
    hoodSeconds: 7,
  },
  {
    id: 'standard',
    label: 'Standard',
    blurb: '6:00 of night, 3 lantern strikes',
    night: 360,
    strikes: 3,
    goal: 16,
    lampCost: [6, 8],
    exposure: 1,
    owls: [1, 2, 3],
    bats: [1, 2, 3],
    batSpeed: 6.2,
    hoodSeconds: 5.5,
  },
  {
    id: 'hard',
    label: 'Hard',
    blurb: '5:00 of night, 3 strikes, fast bats, more owls',
    night: 300,
    strikes: 3,
    goal: 18,
    lampCost: [7, 9],
    exposure: 1.3,
    owls: [2, 3, 4],
    bats: [2, 3, 3],
    batSpeed: 7.2,
    hoodSeconds: 4.5,
  },
];

let current = 1;

export function difficulty(): Difficulty {
  return DIFFICULTIES[current];
}

export function difficultyIndex(): number {
  return current;
}

export function setDifficulty(index: number): void {
  current = ((index % DIFFICULTIES.length) + DIFFICULTIES.length) % DIFFICULTIES.length;
}
