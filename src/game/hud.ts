// The heads-up display: fireflies, terrace, time to dawn, lantern strength,
// moonlight exposure, a pause button, and short messages.
import Phaser from 'phaser';
import { GOAL_FIREFLIES, MAX_STRIKES, UI, VIEW_H, VIEW_W } from './config';
import { PAUSE_BUTTON } from './controls';
import type { Run } from './run';
import { formatTime, textStyle } from './ui';

export class Hud {
  private g: Phaser.GameObjects.Graphics;
  private fireflies: Phaser.GameObjects.Text;
  private terrace: Phaser.GameObjects.Text;
  private dawn: Phaser.GameObjects.Text;
  private light: Phaser.GameObjects.Text;
  private toast: Phaser.GameObjects.Text;
  private toastTime = 0;
  private flash: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(30);
    this.fireflies = scene.add.text(40, 38, '', textStyle('title', UI.warm)).setDepth(31);
    this.terrace = scene.add.text(40, 84, '', textStyle('small', UI.text)).setDepth(31);
    this.dawn = scene.add.text(VIEW_W - 122, 34, '', textStyle('title', UI.text)).setOrigin(1, 0).setDepth(31);
    this.light = scene.add.text(40, VIEW_H - 102, '', textStyle('small', UI.text)).setDepth(31);
    this.toast = scene.add
      .text(VIEW_W / 2, 250, '', { ...textStyle('body', UI.text), align: 'center', wordWrap: { width: 560 } })
      .setOrigin(0.5)
      .setDepth(32)
      .setAlpha(0);
    this.flash = scene.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0xff4a3a, 0).setDepth(29);
  }

  message(text: string, seconds = 2.6): void {
    this.toast.setText(text);
    this.toastTime = seconds;
  }

  update(run: Run, dt: number): void {
    const g = this.g;
    g.clear();
    // the night itself: a thin bar along the top edge that fills toward dawn
    g.fillStyle(0x000000, 0.35);
    g.fillRect(0, 0, VIEW_W, 8);
    g.fillGradientStyle(0x3a4a8a, 0xf0a070, 0x3a4a8a, 0xf0a070, 1);
    g.fillRect(0, 0, VIEW_W * run.dawn, 8);

    // top-left panel
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(24, 24, 300, 104, 16);
    this.fireflies.setText(`Fireflies ${run.count} / ${GOAL_FIREFLIES}`);
    this.fireflies.setColor(run.count >= GOAL_FIREFLIES ? '#ffe08a' : UI.warm);
    this.terrace.setText(`Terrace ${run.terrace + 1} of 3`);

    // top-right: time to dawn and pause
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(VIEW_W - 296, 24, 188, 60, 16);
    this.dawn.setText(`Dawn ${formatTime(run.timeLeft)}`);
    this.dawn.setColor(run.timeLeft < 30 ? UI.danger : UI.text);
    const b = PAUSE_BUTTON;
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(b.x, b.y, b.w, b.h, 14);
    g.fillStyle(0xf4ead8, 1);
    g.fillRect(b.x + 19, b.y + 16, 6, 24);
    g.fillRect(b.x + 31, b.y + 16, 6, 24);

    // bottom-left: lantern strength and moonlight exposure
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(24, VIEW_H - 150, 420, 122, 16);
    for (let i = 0; i < MAX_STRIKES; i++) {
      const lit = i < MAX_STRIKES - run.strikes;
      g.fillStyle(lit ? 0xffc46b : 0x4a4f63, 1);
      g.fillCircle(54 + i * 36, VIEW_H - 122, 12);
    }
    const exposed = !run.inShadow;
    const danger = run.exposure > 0.6;
    this.light.setText(run.elapsed < 2.5 ? 'The owls are waking' : exposed ? 'Moonlight: owls see you' : 'Shadow: hidden');
    this.light.setColor(exposed ? (danger ? UI.danger : UI.warm) : UI.cool);
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(40, VIEW_H - 58, 388, 14, 7);
    if (run.exposure > 0.01) {
      g.fillStyle(danger ? 0xff6a5a : 0xffc46b, 1);
      g.fillRoundedRect(40, VIEW_H - 58, Math.max(14, 388 * run.exposure), 14, 7);
    }
    // sprint stamina, small, beside the pips
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(180, VIEW_H - 128, 248, 12, 6);
    g.fillStyle(run.fox.sprinting ? 0xffe08a : 0xa9c6ff, 1);
    g.fillRoundedRect(180, VIEW_H - 128, Math.max(12, 248 * run.fox.stamina), 12, 6);

    // messages fade out
    this.toastTime = Math.max(0, this.toastTime - dt);
    const a = Math.min(1, this.toastTime * 2);
    this.toast.setAlpha(a);
    if (a > 0) {
      const w = Math.min(600, this.toast.width + 48);
      g.fillStyle(UI.panel, 0.7 * a);
      g.fillRoundedRect(VIEW_W / 2 - w / 2, 250 - this.toast.height / 2 - 14, w, this.toast.height + 28, 16);
    }
    this.flash.setFillStyle(0xff4a3a, run.flash * 0.5);
  }
}
