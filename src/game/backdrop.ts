// The living orchard behind the title and end screens: a slow orbit around the fox.
import Phaser from 'phaser';
import { FOV_Y, VIEW_H, VIEW_W } from './config';
import { foxFaces, LANTERN_LOCAL } from './actors';
import { Camera, placeY, v3, type V3 } from './math3d';
import { Renderer, type Glow } from './renderer';
import { getWorld } from './shared';
import { DOOR, START } from './world';

export class Backdrop {
  private renderer: Renderer;
  private cam = new Camera();
  private time = 0;
  private focus: V3;

  constructor(
    scene: Phaser.Scene,
    private dawn: number,
    private atGreenhouse: boolean,
  ) {
    this.renderer = new Renderer(scene, getWorld());
    this.focus = atGreenhouse ? v3(DOOR.x, DOOR.y, DOOR.z - 1) : v3(START.x, START.y, START.z + 2);
  }

  update(dt: number): void {
    this.time += dt;
    const a = Math.PI + Math.sin(this.time * 0.07) * 0.6;
    const f = this.focus;
    const dist = 9;
    const pos = v3(f.x - Math.sin(a) * dist * -1, f.y + 3.4, f.z - Math.cos(a) * dist * -1);
    const yaw = Math.atan2(f.x - pos.x, f.z - pos.z);
    // looking a little further down puts the fox in the clear band between the title and the menu
    this.cam.set(pos, yaw, 0.3, VIEW_W, VIEW_H, FOV_Y);
    const heading = 0.5;
    const lantern = placeY(LANTERN_LOCAL, heading, f);
    const glows: Glow[] = [{ pos: lantern, size: 1.4, color: 0xffc070, alpha: 0.9 }];
    for (const list of getWorld().fireflyHomes) {
      list.forEach((h, i) => {
        const p = v3(h.x + Math.sin(this.time * 0.6 + i) * 0.8, h.y + Math.sin(this.time * 1.2 + i * 2) * 0.3, h.z + Math.cos(this.time * 0.5 + i) * 0.8);
        glows.push({ pos: p, size: 0.5, color: 0xd8ff7a, alpha: 0.55 + 0.45 * Math.sin(this.time * 3 + i) });
      });
    }
    if (this.atGreenhouse) glows.push({ pos: v3(DOOR.x, DOOR.y + 2.5, DOOR.z + 5), size: 9, color: 0xffd28a, alpha: 0.8 });
    this.renderer.render({
      cam: this.cam,
      dawn: this.dawn,
      time: this.time,
      light: { pos: lantern, radius: this.atGreenhouse ? 16 : 9, intensity: 1 },
      dynamic: foxFaces(f, heading, 0, 0, 1, false),
      glows,
      blobs: [],
      rings: [],
    });
  }
}
