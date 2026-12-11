import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { OrchardAudio } from '../audio';
import { Backdrop } from '../backdrop';
import { UI, VIEW_H, VIEW_W } from '../config';
import { addButton, addText } from '../ui';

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
    shade.fillRect(0, VIEW_H - 400, VIEW_W, 400);

    addText(this, VIEW_W / 2, 190, 'Night Orchard', 'display', '#ffe3b0');
    addText(this, VIEW_W / 2, 272, 'Carry the lantern to the greenhouse', 'body', UI.text);
    addText(this, VIEW_W / 2, 312, 'at the top of the hill before dawn.', 'body', UI.text);

    addButton(this, VIEW_W / 2, VIEW_H - 280, 340, 'Play', true, () => this.begin());
    addText(this, VIEW_W / 2, VIEW_H - 196, 'Catch fireflies. Keep to the shadows.', 'body', UI.warm);
    addText(this, VIEW_W / 2, VIEW_H - 146, 'WASD or arrows move, mouse looks, Shift sprints', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 110, 'Phone: left thumb moves, right thumb looks', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 62, 'Press any key or tap to start', 'small', UI.muted);

    this.input.keyboard?.once('keydown', () => this.begin());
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
