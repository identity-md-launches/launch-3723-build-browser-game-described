import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { Backdrop } from '../backdrop';
import { UI, VIEW_H, VIEW_W } from '../config';
import type { RunResult } from '../shared';
import { addButton, addText, formatTime } from '../ui';

export class GameOverScene extends Phaser.Scene {
  private backdrop: Backdrop | null = null;
  private score = 0;
  private leaving = false;

  constructor() {
    super('gameover');
  }

  create(data: Partial<RunResult>): void {
    const won = data.won ?? false;
    this.score = data.score ?? 0;
    this.leaving = false;
    this.backdrop = new Backdrop(this, won ? 0.75 : data.reason === 'dawn' ? 1 : 0.2, won);
    const shade = this.add.graphics().setDepth(25);
    shade.fillStyle(0x050812, 0.6);
    shade.fillRect(0, 0, VIEW_W, VIEW_H);
    shade.fillStyle(UI.panel, 0.82);
    shade.fillRoundedRect(40, 200, VIEW_W - 80, 600, 28);

    const headline = won ? 'The greenhouse glows' : data.reason === 'dawn' ? 'Dawn came first' : 'The lantern went out';
    const line = won
      ? `You lit it with ${formatTime(data.timeLeft ?? 0)} of night to spare.`
      : data.reason === 'dawn'
        ? 'The sun rose before the fox reached the top.'
        : `${data.maxStrikes ?? 3} owl strikes scattered the light.`;
    addText(this, VIEW_W / 2, 290, `${won ? 'You made it' : 'Run over'} · ${data.difficulty ?? 'Standard'}`, 'body', won ? UI.warm : UI.danger);
    addText(this, VIEW_W / 2, 350, headline, 'headline', '#ffe3b0');
    addText(this, VIEW_W / 2, 412, line, 'body', UI.text);
    addText(this, VIEW_W / 2, 500, `Score ${this.score.toLocaleString('en-US')}`, 'headline', UI.warm);
    addText(this, VIEW_W / 2, 562, `Fireflies in the lantern: ${data.fireflies ?? 0} (caught ${data.caught ?? 0})`, 'body', UI.text);
    addText(this, VIEW_W / 2, 602, `Highest terrace: ${(data.terrace ?? 0) + 1} of 3 · lamps lit: ${data.lamps ?? 0}`, 'body', UI.text);
    addText(this, VIEW_W / 2, 642, `Owl strikes: ${data.strikes ?? 0} · bat thefts: ${data.steals ?? 0}`, 'body', UI.text);
    addText(this, VIEW_W / 2, 682, `Golden fireflies: ${data.golden ?? 0}`, 'body', UI.text);
    const tip = won
      ? 'Can you get there with more night left?'
      : data.reason === 'dawn'
        ? 'Tip: golden fireflies count three. Sprint between shadows.'
        : (data.steals ?? 0) > 2
          ? 'Tip: hood the lantern when a bat gives chase.'
          : 'Tip: keep to tree and wall shadows.';
    addText(this, VIEW_W / 2, 750, tip, 'small', UI.muted);

    addButton(this, VIEW_W / 2, 860, 340, 'Play again', true, () => this.again());
    addButton(this, VIEW_W / 2, 952, 340, 'Change difficulty', false, () => this.toTitle());
    addText(this, VIEW_W / 2, 1030, 'Enter or tap plays again, Esc changes difficulty', 'small', UI.muted);

    platform.report({ scene: 'gameover', score: this.score, tick: 0, playerX: 0, playerY: 0 });
    // a short delay so a key held at the end of the run does not restart it
    this.time.delayedCall(450, () => {
      this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Escape' || ev.key === 't' || ev.key === 'T') this.toTitle();
        else this.again();
      });
      this.input.once('pointerdown', () => this.again());
    });
  }

  private toTitle(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('title');
  }

  private again(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('play');
  }

  update(_t: number, delta: number): void {
    this.backdrop?.update(Math.min(delta / 1000, 0.05));
    platform.report({ scene: 'gameover', score: this.score, tick: 0, playerX: 0, playerY: 0 });
  }
}
