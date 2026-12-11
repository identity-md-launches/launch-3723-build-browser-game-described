// Controllers, read through Phaser's gamepad plugin only. Each scene turns the plugin on
// in its own settings (input: { gamepad: true }); the buttons follow the standard mapping.
import Phaser from 'phaser';

export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

/**
 * Scene settings that switch the gamepad plugin on for one scene. Phaser reads a scene's own
 * input settings before the game config (InputPluginCache.install), though its typings omit them.
 */
export function padScene(key: string): Phaser.Types.Scenes.SettingsConfig {
  const settings = { key, input: { gamepad: true } };
  return settings;
}

/**
 * Calls handler with the button index each time a controller button goes down.
 * A button already held when the scene starts is ignored until it is released,
 * so the press that ended one screen does not also act on the next.
 */
export function onPadButton(scene: Phaser.Scene, handler: (index: number) => void, armAfterMs = 120): void {
  const gp = scene.input.gamepad;
  if (!gp) return;
  const held = new Set<string>();
  let armed = armAfterMs <= 0;
  // the first frames only record what is already held
  if (!armed) scene.time.delayedCall(armAfterMs, () => (armed = true));
  gp.on('down', (pad: Phaser.Input.Gamepad.Gamepad, button: Phaser.Input.Gamepad.Button) => {
    const key = `${pad.index}:${button.index}`;
    if (!armed) {
      held.add(key);
      return;
    }
    if (held.has(key)) return;
    handler(button.index);
  });
  gp.on('up', (pad: Phaser.Input.Gamepad.Gamepad, button: Phaser.Input.Gamepad.Button) => {
    held.delete(`${pad.index}:${button.index}`);
  });
}

/** The first connected controller, or null. */
export function firstPad(scene: Phaser.Scene): Phaser.Input.Gamepad.Gamepad | null {
  const gp = scene.input.gamepad;
  if (!gp || gp.total === 0) return null;
  for (const pad of gp.gamepads) if (pad && pad.connected) return pad;
  return null;
}

export function padPressed(pad: Phaser.Input.Gamepad.Gamepad, index: number): boolean {
  const b = pad.buttons[index];
  return b ? b.pressed : false;
}

/** A stick axis with a dead zone, rescaled so it still reaches 1. */
export function deadZone(v: number, zone = 0.18): number {
  const a = Math.abs(v);
  if (a < zone) return 0;
  return (Math.sign(v) * (a - zone)) / (1 - zone);
}
