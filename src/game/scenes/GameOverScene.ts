import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { Backdrop } from '../backdrop';
import { UI, VIEW_H, VIEW_W } from '../config';
import type { RunResult } from '../shared';
import { PAD, padScene, onPadButton } from '../pad';
import { addButton, addText, formatTime } from '../ui';

export class GameOverScene extends Phaser.Scene {
  private backdrop: Backdrop | null = null;
  private score = 0;
  private leaving = false;
  private armed = false;

  constructor() {
    super(padScene('gameover'));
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
        ? 'The sun rose before the fox got there.'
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
        ? 'Tip: golden fireflies count three.'
        : (data.steals ?? 0) > 2
          ? 'Tip: hood the lantern when a bat chases.'
          : 'Tip: keep to tree and wall shadows.';
    addText(this, VIEW_W / 2, 750, tip, 'small', UI.muted);

    addButton(this, VIEW_W / 2, 860, 340, 'Play again', true, () => this.again());
    addButton(this, VIEW_W / 2, 952, 340, 'Change difficulty', false, () => this.toTitle());
    addText(this, VIEW_W / 2, 1030, 'Enter plays again · Esc changes difficulty', 'small', UI.muted);

    platform.report({ scene: 'gameover', score: this.score, tick: 0, playerX: 0, playerY: 0 });
    // The run usually ends with W or Up held (walking into the greenhouse door), and a held key
    // keeps sending repeats. Only a fresh press counts: auto-repeats are ignored, and so is any
    // key that was already down when this screen opened, until it has been released.
    const held = new Set<string>();
    const kb = this.input.keyboard;
    kb?.on('keydown', (ev: KeyboardEvent) => {
      if (ev.repeat || held.has(ev.code) || !this.armed) {
        held.add(ev.code);
        return;
      }
      if (ev.key === 'Escape' || ev.key === 't' || ev.key === 'T') this.toTitle();
      else if (ev.key === 'Enter' || ev.key === ' ') this.again();
    });
    kb?.on('keyup', (ev: KeyboardEvent) => held.delete(ev.code));
    this.armed = false;
    this.time.delayedCall(600, () => {
      this.armed = true;
      this.input.once('pointerdown', () => this.again());
    });
    onPadButton(this, (b) => {
      if (!this.armed) return;
      if (b === PAD.A || b === PAD.START) this.again();
      else if (b === PAD.B || b === PAD.BACK) this.toTitle();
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
