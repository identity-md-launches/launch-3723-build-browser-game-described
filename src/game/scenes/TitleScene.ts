import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { OrchardAudio } from '../audio';
import { Backdrop } from '../backdrop';
import { UI, VIEW_H, VIEW_W } from '../config';
import { DIFFICULTIES, difficulty, difficultyIndex, setDifficulty } from '../settings';
import { addButton, addSegments, addText } from '../ui';

export class TitleScene extends Phaser.Scene {
  private backdrop: Backdrop | null = null;
  private started = false;

  constructor() {
    super('title');
  }

  create(): void {
    this.started = false;
    this.backdrop = new Backdrop(this, 0.05, false);
    const shade = this.add.graphics().setDepth(25);
    shade.fillGradientStyle(0x050812, 0x050812, 0x050812, 0x050812, 0.82, 0.82, 0, 0);
    shade.fillRect(0, 0, VIEW_W, 470);
    shade.fillGradientStyle(0x050812, 0x050812, 0x050812, 0x050812, 0, 0, 0.88, 0.88);
    shade.fillRect(0, VIEW_H - 470, VIEW_W, 470);

    addText(this, VIEW_W / 2, 190, 'Night Orchard', 'display', '#ffe3b0');
    addText(this, VIEW_W / 2, 272, 'Carry the lantern to the greenhouse', 'body', UI.text);
    addText(this, VIEW_W / 2, 312, 'at the top of the hill before dawn.', 'body', UI.text);

    const blurb = addText(this, VIEW_W / 2, VIEW_H - 362, difficulty().blurb, 'small', UI.muted);
    const pick = (i: number) => {
      setDifficulty(i);
      blurb.setText(difficulty().blurb);
    };
    const segs = addSegments(this, VIEW_H - 424, 600, DIFFICULTIES.map((d) => d.label), difficultyIndex(), pick);
    addButton(this, VIEW_W / 2, VIEW_H - 270, 340, 'Play', true, () => this.begin());
    addText(this, VIEW_W / 2, VIEW_H - 190, 'Catch fireflies. Keep to the shadows.', 'body', UI.warm);
    addText(this, VIEW_W / 2, VIEW_H - 142, 'WASD or arrows move, mouse looks, Shift sprints', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 106, 'Space hoods the lantern. Phone: thumbs and buttons', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 58, 'Left or right picks difficulty. Enter or tap starts', 'small', UI.muted);

    const kb = this.input.keyboard;
    kb?.on('keydown', (ev: KeyboardEvent) => {
      const k = ev.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        pick(difficultyIndex() - 1);
        segs.select(difficultyIndex());
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        pick(difficultyIndex() + 1);
        segs.select(difficultyIndex());
      } else if (k === '1' || k === '2' || k === '3') {
        pick(Number(k) - 1);
        segs.select(difficultyIndex());
      } else this.begin();
    });
    this.input.once('pointerdown', () => this.begin());
    platform.report({ scene: 'title', score: 0, tick: 0, playerX: 0, playerY: 0 });
    platform.ready();
  }

  private begin(): void {
    if (this.started) return;
    this.started = true;
    // first gesture: Phaser unlocks the audio context; a hoot welcomes the player
    new OrchardAudio(this).hoot(0.06);
    this.scene.start('play');
  }

  update(_t: number, delta: number): void {
    this.backdrop?.update(Math.min(delta / 1000, 0.05));
    platform.report({ scene: 'title', score: 0, tick: 0, playerX: 0, playerY: 0 });
  }
}
