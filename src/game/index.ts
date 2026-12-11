// WRITABLE. This file and everything under src/game/ is the game.
// Night Orchard: a fox carries a lantern up a terraced orchard at night,
// gathering fireflies, hiding from owls in the moon shadows and hooding the
// lantern against bats, to light the greenhouse at the top before dawn.
import type Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { PlayScene } from './scenes/PlayScene';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';
import { DIFFICULTIES } from './settings';

export interface GameOption {
  id: string;
  label: string;
  choices: Array<{ id: string; label: string; description: string }>;
  default: string;
}

export interface GameAction {
  id: string;
  label: string;
  keys: string[];
  touch: string;
  does: string;
}

export const gameDefinition: {
  title: string;
  backgroundColor?: string;
  scenes: Array<typeof Phaser.Scene>;
  options: GameOption[];
  actions: GameAction[];
} = {
  title: 'Night Orchard',
  backgroundColor: '#070b1c',
  scenes: [TitleScene, PlayScene, PauseScene, GameOverScene],
  // Chosen on the title screen with the segmented control, Left / Right or 1 to 3.
  options: [
    {
      id: 'difficulty',
      label: 'Difficulty',
      choices: DIFFICULTIES.map((d) => ({ id: d.id, label: d.label, description: d.blurb })),
      default: 'standard',
    },
  ],
  actions: [
    { id: 'move', label: 'Move', keys: ['W', 'A', 'S', 'D', 'Arrow keys'], touch: 'Left thumb stick', does: 'Walk the fox, relative to the camera' },
    { id: 'look', label: 'Look', keys: ['Mouse', 'Q', 'E'], touch: 'Drag with the right thumb', does: 'Turn and tilt the camera' },
    { id: 'sprint', label: 'Sprint', keys: ['Shift'], touch: 'Sprint button', does: 'Short burst of speed that drains the sprint meter' },
    { id: 'hood', label: 'Hood the lantern', keys: ['Space', 'H'], touch: 'Hood button', does: 'Shutter the lantern: owls barely notice you, bats lose you, but you cannot catch fireflies' },
    { id: 'pause', label: 'Pause', keys: ['P', 'Esc'], touch: 'Pause button', does: 'Open the pause menu' },
  ],
};
