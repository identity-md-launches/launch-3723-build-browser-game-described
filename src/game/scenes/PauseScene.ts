import Phaser from 'phaser';
import { UI, VIEW_H, VIEW_W } from '../config';
import { difficulty, reducedMotion, setReducedMotion } from '../settings';
import { addButton, addText } from '../ui';

/** Drawn over the frozen orchard while the play scene is paused. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('pause');
  }

  create(): void {
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x050812, 0.9).setDepth(10).setInteractive();
    addText(this, VIEW_W / 2, 330, 'Paused', 'headline', '#ffe3b0');
    addText(this, VIEW_W / 2, 392, 'The owls and bats wait with you.', 'body', UI.muted);
    addText(this, VIEW_W / 2, 440, `Difficulty: ${difficulty().label}`, 'small', UI.muted);
    addButton(this, VIEW_W / 2, 520, 420, 'Resume', true, () => this.resumePlay());
    addButton(this, VIEW_W / 2, 616, 420, 'Restart run', false, () => this.restart());
    addButton(this, VIEW_W / 2, 712, 420, 'Title screen', false, () => this.toTitle());
    const motionLabel = () => `Reduce motion: ${reducedMotion() ? 'On' : 'Off'}`;
    addButton(this, VIEW_W / 2, 808, 420, motionLabel(), false, () => {
      setReducedMotion(!reducedMotion());
      this.scene.restart();
    });
    addText(this, VIEW_W / 2, 880, 'No shake or flicker, calmer wind. M toggles it', 'small', UI.muted);
    addText(this, VIEW_W / 2, 924, 'P, Esc or Enter to resume', 'small', UI.muted);
    const kb = this.input.keyboard;
    if (kb) {
      // ignore the key press that opened the menu
      this.time.delayedCall(150, () => {
        kb.on('keydown-P', () => this.resumePlay());
        kb.on('keydown-ESC', () => this.resumePlay());
        kb.on('keydown-ENTER', () => this.resumePlay());
        kb.on('keydown-M', () => {
          setReducedMotion(!reducedMotion());
          this.scene.restart();
        });
      });
    }
  }

  private resumePlay(): void {
    this.scene.resume('play');
    this.scene.stop();
  }

  private restart(): void {
    this.scene.stop('play');
    this.scene.start('play');
  }

  private toTitle(): void {
    this.scene.stop('play');
    this.scene.start('title');
  }
}
