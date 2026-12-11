// Shared text styles and the one button component.
import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI, TYPE, UI, VIEW_W } from './config';

const VIEW_CENTER = VIEW_W / 2;

export type TypeRole = keyof typeof TYPE;

export function textStyle(role: TypeRole, color: string = UI.text): Phaser.Types.GameObjects.Text.TextStyle {
  const display = role === 'display' || role === 'headline';
  return {
    fontFamily: display ? FONT_DISPLAY : FONT_UI,
    fontSize: `${sizeOf(role)}px`,
    color,
    resolution: 2,
    fontStyle: role === 'title' ? '600' : 'normal',
  };
}

function sizeOf(role: TypeRole): number {
  switch (role) {
    case 'display':
      return TYPE.display;
    case 'headline':
      return TYPE.headline;
    case 'title':
      return TYPE.title;
    case 'body':
      return TYPE.body;
    default:
      return TYPE.small;
  }
}

export function addText(scene: Phaser.Scene, x: number, y: number, text: string, role: TypeRole, color?: string): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, textStyle(role, color)).setOrigin(0.5).setDepth(30);
}

/** A rounded button, at least 72px tall. Primary is filled lantern amber. */
export function addButton(scene: Phaser.Scene, x: number, y: number, width: number, label: string, primary: boolean, onPress: () => void): Phaser.GameObjects.Container {
  const h = 76;
  const g = scene.add.graphics();
  const draw = (hover: boolean) => {
    g.clear();
    if (primary) {
      g.fillStyle(hover ? 0xffc76e : UI.accent, 1);
      g.fillRoundedRect(-width / 2, -h / 2, width, h, 18);
    } else {
      g.fillStyle(UI.panel, hover ? 0.95 : 0.8);
      g.fillRoundedRect(-width / 2, -h / 2, width, h, 18);
      g.lineStyle(2, hover ? 0xffc76e : UI.panelEdge, 1);
      g.strokeRoundedRect(-width / 2, -h / 2, width, h, 18);
    }
  };
  draw(false);
  const t = scene.add.text(0, 0, label, textStyle('title', primary ? UI.accentText : UI.text)).setOrigin(0.5);
  const c = scene.add.container(x, y, [g, t]).setDepth(40).setSize(width, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerover', () => draw(true));
  c.on('pointerout', () => draw(false));
  // a press on a button never counts as "tap anywhere"
  c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev.stopPropagation());
  c.on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    onPress();
  });
  return c;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/**
 * A row of choices, one selected (amber outline and warm label). Fires on pointer down and
 * stops the event, so a "tap anywhere to start" listener does not also fire.
 */
export function addSegments(scene: Phaser.Scene, y: number, width: number, labels: string[], selected: number, onSelect: (index: number) => void): { select(index: number): void } {
  const h = 72;
  const gap = 12;
  const w = (width - gap * (labels.length - 1)) / labels.length;
  let current = selected;
  const parts = labels.map((label, i) => {
    const x = VIEW_CENTER - width / 2 + w / 2 + i * (w + gap);
    const g = scene.add.graphics();
    const t = scene.add.text(0, 0, label, textStyle('title', UI.text)).setOrigin(0.5);
    const c = scene.add.container(x, y, [g, t]).setDepth(40).setSize(w, h);
    c.setInteractive({ useHandCursor: true });
    return { g, t, c };
  });
  const draw = (hover = -1) => {
    parts.forEach((p, i) => {
      const on = i === current;
      p.g.clear();
      p.g.fillStyle(UI.panel, on ? 0.95 : hover === i ? 0.9 : 0.72);
      p.g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
      p.g.lineStyle(on ? 4 : 2, on ? UI.accent : hover === i ? 0xffc76e : UI.panelEdge, 1);
      p.g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      p.t.setColor(on ? UI.warm : UI.muted);
    });
  };
  parts.forEach((p, i) => {
    p.c.on('pointerover', () => draw(i));
    p.c.on('pointerout', () => draw());
    p.c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      current = i;
      draw(i);
      onSelect(i);
    });
  });
  draw();
  return {
    select(index: number) {
      current = index;
      draw();
    },
  };
}
