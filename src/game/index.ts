// WRITABLE. This file and everything under src/game/ and public/assets/ is the
// game. Everything else in the repository is the platform and must not change.
import type Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { PlayScene } from './scenes/PlayScene';
import { GameOverScene } from './scenes/GameOverScene';

export const gameDefinition: {
  title: string;
  backgroundColor?: string;
  scenes: Array<typeof Phaser.Scene>;
} = {
  title: 'Star Dodge',
  backgroundColor: '#0b1020',
  scenes: [TitleScene, PlayScene, GameOverScene],
};
