// Shared text styles and the one button component.
import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI, TYPE, UI } from './config';

export type TypeRole = keyof typeof TYPE;

export function textStyle(role: TypeRole, color: string = UI.text): Phaser.Types.GameObjects.Text.TextStyle {
  const display = role === 'display' || role === 'headline';
  return {
    fontFamily: display ? FONT_DISPLAY : FONT_UI,
    fontSize: `${TYPE[role]}px`,
    color,
    resolution: 2,
    fontStyle: role === 'title' ? '600' : 'normal',
  };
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
