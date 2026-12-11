// WRITABLE. This file and everything under src/game/ is the game.
// Night Orchard: a fox carries a lantern up a terraced orchard at night,
// gathering fireflies and hiding from owls in the moon shadows.
import type Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { PlayScene } from './scenes/PlayScene';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';

export const gameDefinition: {
  title: string;
  backgroundColor?: string;
  scenes: Array<typeof Phaser.Scene>;
} = {
  title: 'Night Orchard',
  backgroundColor: '#070b1c',
  scenes: [TitleScene, PlayScene, PauseScene, GameOverScene],
};
