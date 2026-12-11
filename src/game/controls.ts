// Keyboard, mouse and touch, read through Phaser's input plugin only.
// Keyboard: WASD or arrows move, Q/E turn, Shift sprints, Space (or H) hoods the lantern, P or Esc pauses.
// Mouse: drag (or move while the pointer is locked) to look.
// Touch: left thumb is a floating stick, right thumb drags to look, buttons sprint and hood.
// Controller: left stick or d-pad moves, right stick looks, A or RT sprints, X/Y/LB/RB hood, Start pauses.
import Phaser from 'phaser';
import { UI, VIEW_H, VIEW_W } from './config';
import { PAD, deadZone, firstPad, onPadButton, padPressed } from './pad';
import { textStyle } from './ui';

export type Device = 'keyboard' | 'touch' | 'pad';

/** The device the player last used, kept across scenes so the HUD names the right control. */
export const lastInput: { device: Device } = { device: 'keyboard' };

/** How the HUD and tips tell the player to hood the lantern on each device. */
export function hoodVerb(device: Device): string {
  return device === 'touch' ? 'tap Hood' : device === 'pad' ? 'press X' : 'press Space';
}

export interface ControlState {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  sprint: boolean;
  /** True on the frame the hood control was pressed: it toggles the hood. */
  hood: boolean;
}

const KC = Phaser.Input.Keyboard.KeyCodes;
export const SPRINT_BUTTON = { x: VIEW_W - 108, y: VIEW_H - 170, r: 64 };
export const HOOD_BUTTON = { x: VIEW_W - 262, y: VIEW_H - 112, r: 56 };
export const PAUSE_BUTTON = { x: VIEW_W - 76, y: 24, w: 56, h: 56 };

export class Controls {
  private keys: Record<'w' | 'a' | 's' | 'd' | 'up' | 'down' | 'left' | 'right' | 'shift' | 'q' | 'e', Phaser.Input.Keyboard.Key> | null = null;
  private stickId = -1;
  private stickBaseX = 0;
  private stickBaseY = 0;
  private stickX = 0;
  private stickY = 0;
  private lookId = -1;
  private lookLastX = 0;
  private lookLastY = 0;
  private sprintId = -1;
  private lookAccX = 0;
  private lookAccY = 0;
  touchSeen = lastInput.device === 'touch';
  private gfx: Phaser.GameObjects.Graphics;
  private sprintLabel: Phaser.GameObjects.Text;
  private hoodLabel: Phaser.GameObjects.Text;
  private hoodPress = false;

  constructor(
    private scene: Phaser.Scene,
    private onPause: () => void,
  ) {
    const kb = scene.input.keyboard;
    if (kb) {
      this.keys = {
        w: kb.addKey(KC.W),
        a: kb.addKey(KC.A),
        s: kb.addKey(KC.S),
        d: kb.addKey(KC.D),
        up: kb.addKey(KC.UP),
        down: kb.addKey(KC.DOWN),
        left: kb.addKey(KC.LEFT),
        right: kb.addKey(KC.RIGHT),
        shift: kb.addKey(KC.SHIFT),
        q: kb.addKey(KC.Q),
        e: kb.addKey(KC.E),
      };
      kb.addCapture('SPACE');
      kb.on('keydown-SPACE', () => (this.hoodPress = true));
      kb.on('keydown-H', () => (this.hoodPress = true));
      kb.on('keydown-P', () => this.onPause());
      kb.on('keydown-ESC', () => this.onPause());
      kb.on('keydown', () => (lastInput.device = 'keyboard'));
    }
    onPadButton(scene, (b) => {
      lastInput.device = 'pad';
      if (b === PAD.START || b === PAD.BACK) this.onPause();
      else if (b === PAD.X || b === PAD.Y || b === PAD.LB || b === PAD.RB) this.hoodPress = true;
    });
    scene.input.addPointer(2);
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    this.gfx = scene.add.graphics().setDepth(20);
    this.sprintLabel = scene.add
      .text(SPRINT_BUTTON.x, SPRINT_BUTTON.y, 'Sprint', textStyle('small', UI.text))
      .setOrigin(0.5)
      .setDepth(21)
      .setVisible(false);
    this.hoodLabel = scene.add
      .text(HOOD_BUTTON.x, HOOD_BUTTON.y, 'Hood', textStyle('small', UI.text))
      .setOrigin(0.5)
      .setDepth(21)
      .setVisible(false);
  }

  private inHood(p: Phaser.Input.Pointer): boolean {
    return Math.hypot(p.x - HOOD_BUTTON.x, p.y - HOOD_BUTTON.y) < HOOD_BUTTON.r + 10;
  }

  private inSprint(p: Phaser.Input.Pointer): boolean {
    return Math.hypot(p.x - SPRINT_BUTTON.x, p.y - SPRINT_BUTTON.y) < SPRINT_BUTTON.r + 10;
  }

  private inPause(p: Phaser.Input.Pointer): boolean {
    const b = PAUSE_BUTTON;
    return p.x >= b.x - 8 && p.x <= b.x + b.w + 8 && p.y >= b.y - 8 && p.y <= b.y + b.h + 8;
  }

  private down(p: Phaser.Input.Pointer): void {
    if (this.inPause(p)) {
      this.onPause();
      return;
    }
    if (p.wasTouch) {
      this.touchSeen = true;
      lastInput.device = 'touch';
    } else lastInput.device = 'keyboard';
    if (p.wasTouch && this.inHood(p)) {
      this.hoodPress = true;
      return;
    }
    if (p.wasTouch && this.inSprint(p)) {
      this.sprintId = p.id;
      return;
    }
    if (p.wasTouch && p.x < VIEW_W * 0.5 && this.stickId < 0) {
      this.stickId = p.id;
      this.stickBaseX = p.x;
      this.stickBaseY = p.y;
      this.stickX = 0;
      this.stickY = 0;
      return;
    }
    if (this.lookId < 0) {
      this.lookId = p.id;
      this.lookLastX = p.x;
      this.lookLastY = p.y;
    }
    if (!p.wasTouch && this.scene.input.mouse && !this.scene.input.mouse.locked) {
      this.scene.input.mouse.requestPointerLock();
    }
  }

  private move(p: Phaser.Input.Pointer): void {
    const mouse = this.scene.input.mouse;
    if (!p.wasTouch && mouse && mouse.locked) {
      this.lookAccX += p.movementX * 0.0035;
      this.lookAccY += p.movementY * 0.0025;
      return;
    }
    if (p.id === this.stickId) {
      const dx = p.x - this.stickBaseX;
      const dy = p.y - this.stickBaseY;
      const max = 70;
      const d = Math.hypot(dx, dy);
      const k = d > max ? max / d : 1;
      this.stickX = (dx * k) / max;
      this.stickY = (dy * k) / max;
    } else if (p.id === this.lookId && p.isDown) {
      const sens = p.wasTouch ? 0.009 : 0.006;
      this.lookAccX += (p.x - this.lookLastX) * sens;
      this.lookAccY += (p.y - this.lookLastY) * sens * 0.7;
      this.lookLastX = p.x;
      this.lookLastY = p.y;
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    if (p.id === this.stickId) {
      this.stickId = -1;
      this.stickX = 0;
      this.stickY = 0;
    }
    if (p.id === this.lookId) this.lookId = -1;
    if (p.id === this.sprintId) this.sprintId = -1;
  }

  /** True while the mouse pointer is captured for looking. */
  get mouseLocked(): boolean {
    const mouse = this.scene.input.mouse;
    return mouse ? mouse.locked : false;
  }

  /**
   * Forget every held touch. A paused scene receives no pointerup, so a thumb lifted
   * while the pause menu is open would otherwise leave the stick or sprint held.
   */
  reset(): void {
    this.stickId = -1;
    this.stickX = 0;
    this.stickY = 0;
    this.lookId = -1;
    this.sprintId = -1;
    this.hoodPress = false;
    this.lookAccX = 0;
    this.lookAccY = 0;
  }

  read(dt: number): ControlState {
    let mx = 0;
    let my = 0;
    let turn = 0;
    let sprint = this.sprintId >= 0;
    const k = this.keys;
    if (k) {
      if (k.w.isDown || k.up.isDown) my += 1;
      if (k.s.isDown || k.down.isDown) my -= 1;
      if (k.d.isDown || k.right.isDown) mx += 1;
      if (k.a.isDown || k.left.isDown) mx -= 1;
      if (k.e.isDown) turn += 1;
      if (k.q.isDown) turn -= 1;
      if (k.shift.isDown) sprint = true;
    }
    if (this.stickId >= 0) {
      mx += this.stickX;
      my -= this.stickY;
    }
    const pad = firstPad(this.scene);
    if (pad) {
      const lx = deadZone(pad.leftStick.x);
      const ly = deadZone(pad.leftStick.y);
      const rx = deadZone(pad.rightStick.x, 0.15);
      const ry = deadZone(pad.rightStick.y, 0.15);
      let dx = 0;
      let dy = 0;
      if (padPressed(pad, PAD.LEFT)) dx -= 1;
      if (padPressed(pad, PAD.RIGHT)) dx += 1;
      if (padPressed(pad, PAD.UP)) dy += 1;
      if (padPressed(pad, PAD.DOWN)) dy -= 1;
      const padSprint = padPressed(pad, PAD.A) || padPressed(pad, PAD.RT) || padPressed(pad, PAD.L3);
      if (lx !== 0 || ly !== 0 || rx !== 0 || ry !== 0 || dx !== 0 || dy !== 0 || padSprint) lastInput.device = 'pad';
      mx += lx + dx;
      my += -ly + dy;
      this.lookAccX += rx * 2.6 * dt;
      this.lookAccY += ry * 1.4 * dt;
      if (padSprint) sprint = true;
    }
    const l = Math.hypot(mx, my);
    if (l > 1) {
      mx /= l;
      my /= l;
    }
    const state: ControlState = { moveX: mx, moveY: my, lookX: this.lookAccX + turn * 2.2 * dt, lookY: this.lookAccY, sprint, hood: this.hoodPress };
    this.hoodPress = false;
    this.lookAccX = 0;
    this.lookAccY = 0;
    return state;
  }

  /** Draws the on-screen stick and sprint button once a touch has been seen. */
  draw(stamina: number, hoodMeter: number, hooded: boolean): void {
    const g = this.gfx;
    g.clear();
    if (lastInput.device === 'touch') this.touchSeen = true;
    this.sprintLabel.setVisible(this.touchSeen);
    this.hoodLabel.setVisible(this.touchSeen);
    if (!this.touchSeen) return;
    if (this.stickId >= 0) {
      g.fillStyle(0xffffff, 0.08);
      g.fillCircle(this.stickBaseX, this.stickBaseY, 76);
      g.lineStyle(3, 0xffffff, 0.35);
      g.strokeCircle(this.stickBaseX, this.stickBaseY, 76);
      g.fillStyle(0xffd28a, 0.55);
      g.fillCircle(this.stickBaseX + this.stickX * 70, this.stickBaseY + this.stickY * 70, 34);
    }
    const active = this.sprintId >= 0;
    g.fillStyle(UI.panel, active ? 0.75 : 0.5);
    g.fillCircle(SPRINT_BUTTON.x, SPRINT_BUTTON.y, SPRINT_BUTTON.r);
    g.lineStyle(5, UI.accent, 0.9);
    g.beginPath();
    g.arc(SPRINT_BUTTON.x, SPRINT_BUTTON.y, SPRINT_BUTTON.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * stamina, false);
    g.strokePath();
    // the hood button fills dark while the hood is shut; its ring is the hood meter
    g.fillStyle(hooded ? 0x1d2a52 : UI.panel, hooded ? 0.85 : 0.5);
    g.fillCircle(HOOD_BUTTON.x, HOOD_BUTTON.y, HOOD_BUTTON.r);
    g.lineStyle(5, 0xa9c6ff, 0.9);
    g.beginPath();
    g.arc(HOOD_BUTTON.x, HOOD_BUTTON.y, HOOD_BUTTON.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, hoodMeter), false);
    g.strokePath();
  }

  destroy(): void {
    const mouse = this.scene.input.mouse;
    if (mouse && mouse.locked) mouse.releasePointerLock();
    this.scene.input.off('pointerdown', this.down, this);
    this.scene.input.off('pointermove', this.move, this);
    this.scene.input.off('pointerup', this.up, this);
    this.scene.input.off('pointerupoutside', this.up, this);
  }
}
