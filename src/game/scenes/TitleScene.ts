import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { OrchardAudio } from '../audio';
import { Backdrop } from '../backdrop';
import { UI, VIEW_H, VIEW_W } from '../config';
import { lastInput } from '../controls';
import { PAD, padScene, onPadButton } from '../pad';
import { DIFFICULTIES, difficulty, difficultyIndex, setDifficulty } from '../settings';
import { addButton, addSegments, addText } from '../ui';

export class TitleScene extends Phaser.Scene {
  private backdrop: Backdrop | null = null;
  private started = false;

  constructor() {
    super(padScene('title'));
  }

  create(): void {
    this.started = false;
    this.backdrop = new Backdrop(this, 0.05, false);
    const shade = this.add.graphics().setDepth(25);
    shade.fillGradientStyle(0x050812, 0x050812, 0x050812, 0x050812, 0.82, 0.82, 0, 0);
    shade.fillRect(0, 0, VIEW_W, 470);
    shade.fillGradientStyle(0x050812, 0x050812, 0x050812, 0x050812, 0, 0, 0.88, 0.88);
    shade.fillRect(0, VIEW_H - 470, VIEW_W, 470);

    // a headline and one plain line under it; the fox and its lantern stand in the gap below
    addText(this, VIEW_W / 2, 190, 'Night Orchard', 'display', '#ffe3b0');
    addText(this, VIEW_W / 2, 268, 'Catch fireflies. Keep to the shadows.', 'body', UI.warm);

    const blurb = addText(this, VIEW_W / 2, VIEW_H - 340, difficulty().blurb, 'small', UI.muted);
    const pick = (i: number) => {
      setDifficulty(i);
      blurb.setText(difficulty().blurb);
    };
    const segs = addSegments(this, VIEW_H - 400, 600, DIFFICULTIES.map((d) => d.label), difficultyIndex(), pick);
    addButton(this, VIEW_W / 2, VIEW_H - 260, 340, 'Play', true, () => this.begin());
    addText(this, VIEW_W / 2, VIEW_H - 176, 'WASD or arrows move · Shift sprints · Space hoods', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 134, 'Click the orchard, then the mouse looks around', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 92, 'Phone: left thumb walks, right thumb looks', 'small', UI.muted);
    addText(this, VIEW_W / 2, VIEW_H - 50, 'Controller: sticks, A sprints, X hoods', 'small', UI.muted);

    const kb = this.input.keyboard;
    kb?.on('keydown', (ev: KeyboardEvent) => {
      // a key still held from the end screen repeats: only a fresh press counts
      if (ev.repeat) return;
      lastInput.device = 'keyboard';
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
    this.input.once('pointerdown', (p: Phaser.Input.Pointer) => {
      lastInput.device = p.wasTouch ? 'touch' : 'keyboard';
      // a mouse click is the gesture that may capture the pointer, so look works from the first frame
      const mouse = this.input.mouse;
      if (!p.wasTouch && mouse && !mouse.locked) mouse.requestPointerLock();
      this.begin();
    });
    onPadButton(this, (b) => {
      lastInput.device = 'pad';
      if (b === PAD.LEFT || b === PAD.LB) {
        pick(difficultyIndex() - 1);
        segs.select(difficultyIndex());
      } else if (b === PAD.RIGHT || b === PAD.RB) {
        pick(difficultyIndex() + 1);
        segs.select(difficultyIndex());
      } else if (b === PAD.A || b === PAD.START) this.begin();
    }, 0);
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
