// The heads-up display: the objective, fireflies, terrace, time to dawn, lantern strikes,
// sprint and hood meters, moonlight exposure and threats, a pause button, and short messages.
import Phaser from 'phaser';
import { UI, VIEW_H, VIEW_W } from './config';
import { PAUSE_BUTTON } from './controls';
import type { Run } from './run';
import { formatTime, textStyle } from './ui';

/** Messages sit under the objective, or under the meters when they move to the top on touch. */
const TOAST_Y = 344;
const TOAST_Y_TOUCH = 500;
/** The meters panel: bottom-left with a keyboard or controller, under the top panels on touch,
 *  where the left thumb (the move stick) cannot cover it. */
const METERS_Y = VIEW_H - 196;
const METERS_Y_TOUCH = 276;
const PANEL_W = 400;
const BAR_X = 150;
const BAR_W = 258;
const OBJECTIVE_Y = 230;

export class Hud {
  private g: Phaser.GameObjects.Graphics;
  private fireflies: Phaser.GameObjects.Text;
  private terrace: Phaser.GameObjects.Text;
  private dawn: Phaser.GameObjects.Text;
  private objective: Phaser.GameObjects.Text;
  private sprint: Phaser.GameObjects.Text;
  private hood: Phaser.GameObjects.Text;
  private light: Phaser.GameObjects.Text;
  private toast: Phaser.GameObjects.Text;
  private toastTime = 0;
  private lookHint: Phaser.GameObjects.Text;
  private metersY = METERS_Y;
  private flash: Phaser.GameObjects.Rectangle;
  private lastCount = 0;
  private bump = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(30);
    this.fireflies = scene.add.text(40, 38, '', textStyle('title', UI.warm)).setDepth(31);
    this.terrace = scene.add.text(40, 82, '', textStyle('small', UI.text)).setDepth(31);
    scene.add.text(40, 120, 'Lantern', textStyle('small', UI.muted)).setDepth(31);
    this.dawn = scene.add.text(VIEW_W - 122, 34, '', textStyle('title', UI.text)).setOrigin(1, 0).setDepth(31);
    this.objective = scene.add.text(VIEW_W / 2, OBJECTIVE_Y, '', textStyle('body', UI.text)).setOrigin(0.5).setDepth(31);
    this.sprint = scene.add.text(40, 0, 'Sprint', textStyle('small', UI.text)).setDepth(31);
    this.hood = scene.add.text(40, 0, 'Hood', textStyle('small', UI.text)).setDepth(31);
    this.light = scene.add.text(40, 0, '', textStyle('small', UI.text)).setDepth(31);
    this.lookHint = scene.add
      .text(VIEW_W / 2, METERS_Y - 40, 'Click the orchard to look with the mouse', textStyle('small', UI.text))
      .setOrigin(0.5)
      .setDepth(31)
      .setVisible(false);
    this.toast = scene.add
      .text(VIEW_W / 2, TOAST_Y, '', { ...textStyle('body', UI.text), align: 'center', wordWrap: { width: 560 } })
      .setOrigin(0.5)
      .setDepth(32)
      .setAlpha(0);
    this.placeMeters(METERS_Y);
    this.flash = scene.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0xff4a3a, 0).setDepth(29);
  }

  message(text: string, seconds = 2.6): void {
    this.toast.setText(text);
    this.toastTime = seconds;
  }

  private placeMeters(y: number): void {
    this.metersY = y;
    this.sprint.setY(y + 10);
    this.hood.setY(y + 46);
    this.light.setY(y + 86);
    this.toast.setY(y === METERS_Y_TOUCH ? TOAST_Y_TOUCH : TOAST_Y);
  }

  /** touch: the touch controls are showing. lookHint: the mouse is not captured yet. */
  update(run: Run, dt: number, touch = false, lookHint = false): void {
    const g = this.g;
    g.clear();
    const want = touch ? METERS_Y_TOUCH : METERS_Y;
    if (want !== this.metersY) this.placeMeters(want);
    const BOTTOM_Y = this.metersY;
    const TOAST = this.toast.y;
    this.lookHint.setVisible(lookHint && !touch);
    if (lookHint && !touch) {
      g.fillStyle(UI.panel, 0.55);
      const hw = this.lookHint.width + 40;
      g.fillRoundedRect(VIEW_W / 2 - hw / 2, this.lookHint.y - this.lookHint.height / 2 - 8, hw, this.lookHint.height + 16, 14);
    }
    // the night itself: a thin bar along the top edge that fills toward dawn
    g.fillStyle(0x000000, 0.35);
    g.fillRect(0, 0, VIEW_W, 8);
    g.fillGradientStyle(0x3a4a8a, 0xf0a070, 0x3a4a8a, 0xf0a070, 1);
    g.fillRect(0, 0, VIEW_W * run.dawn, 8);

    // top-left panel: fireflies, terrace, lantern strikes left
    if (run.count !== this.lastCount) {
      this.bump = run.count > this.lastCount ? 0.35 : -0.35;
      this.lastCount = run.count;
    }
    this.bump = this.bump > 0 ? Math.max(0, this.bump - dt) : Math.min(0, this.bump + dt);
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(24, 24, 336, 162, 16);
    this.fireflies.setText(`Fireflies ${run.count} / ${run.goal}`);
    this.fireflies.setColor(this.bump < 0 ? UI.danger : run.count >= run.goal ? '#ffe08a' : UI.warm);
    this.fireflies.setScale(1 + Math.abs(this.bump) * 0.35);
    this.terrace.setText(`Terrace ${run.terrace + 1} of 3`);
    for (let i = 0; i < run.maxStrikes; i++) {
      const lit = i < run.maxStrikes - run.strikes;
      g.fillStyle(lit ? 0xffc46b : 0x4a4f63, 1);
      g.fillCircle(176 + i * 34, 138, 11);
    }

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

    // the objective, always on screen
    this.objective.setText(run.objective);
    const ow = Math.min(VIEW_W - 48, this.objective.width + 40);
    g.fillStyle(UI.panel, 0.7);
    g.fillRoundedRect(VIEW_W / 2 - ow / 2, OBJECTIVE_Y - 26, ow, 52, 14);
    g.fillStyle(UI.accent, 1);
    g.fillRoundedRect(VIEW_W / 2 - ow / 2, OBJECTIVE_Y - 26, 6, 52, { tl: 14, bl: 14, tr: 0, br: 0 });

    // bottom-left: sprint, hood, moonlight exposure and threats
    g.fillStyle(UI.panel, 0.62);
    g.fillRoundedRect(24, BOTTOM_Y, PANEL_W, 168, 16);
    this.bar(BOTTOM_Y + 20, run.fox.stamina, run.fox.sprinting ? 0xffe08a : 0xffc46b);
    this.hood.setText(run.hooded ? 'Hooded' : 'Hood');
    this.hood.setColor(run.hooded ? UI.cool : UI.text);
    this.bar(BOTTOM_Y + 56, run.hoodMeter, run.hooded ? 0xd6e4ff : 0xa9c6ff);

    const diving = run.owls.some((o) => o.state === 'dive');
    const chased = run.bats.some((bt) => bt.state === 'chase');
    const exposed = !run.inShadow;
    const danger = run.exposure > 0.6;
    let line = 'Shadow: hidden';
    let color = UI.cool;
    if (run.elapsed < 2.5) {
      line = 'The owls are waking';
      color = UI.text;
    } else if (diving) {
      line = exposed ? 'Owl diving: find shadow!' : 'Owl diving: stay hidden';
      color = UI.danger;
    } else if (chased) {
      line = `Bat chasing: ${run.hoodKey}`;
      color = UI.danger;
    } else if (exposed) {
      line = run.hooded ? 'Hooded in moonlight' : 'Moonlight: owls see you';
      color = danger ? UI.danger : UI.warm;
    }
    this.light.setText(line);
    this.light.setColor(color);
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(40, BOTTOM_Y + 134, PANEL_W - 32, 14, 7);
    if (run.exposure > 0.01) {
      g.fillStyle(danger ? 0xff6a5a : 0xffc46b, 1);
      g.fillRoundedRect(40, BOTTOM_Y + 134, Math.max(14, (PANEL_W - 32) * run.exposure), 14, 7);
    }

    // messages fade out
    this.toastTime = Math.max(0, this.toastTime - dt);
    const a = Math.min(1, this.toastTime * 2);
    this.toast.setAlpha(a);
    if (a > 0) {
      const w = Math.min(600, this.toast.width + 48);
      g.fillStyle(UI.panel, 0.75 * a);
      g.fillRoundedRect(VIEW_W / 2 - w / 2, TOAST - this.toast.height / 2 - 14, w, this.toast.height + 28, 16);
    }
    // a strike flashes red, a theft amber, a lit lamp warm gold
    if (run.flash > 0) this.flash.setFillStyle(0xff4a3a, run.flash * 0.5);
    else if (run.stealFlash > 0) this.flash.setFillStyle(0xffa030, run.stealFlash * 0.4);
    else this.flash.setFillStyle(0xffd28a, run.lampFlash * 0.22);
  }

  private bar(y: number, value: number, color: number): void {
    const g = this.g;
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(BAR_X, y, BAR_W, 12, 6);
    g.fillStyle(color, 1);
    g.fillRoundedRect(BAR_X, y, Math.max(12, BAR_W * value), 12, 6);
  }
}
