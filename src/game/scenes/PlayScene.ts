import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { foxFaces, owlFaces } from '../actors';
import { OrchardAudio } from '../audio';
import { FOV_Y, GOAL_FIREFLIES, VIEW_H, VIEW_W } from '../config';
import { Controls } from '../controls';
import { Hud } from '../hud';
import { Camera, v3 } from '../math3d';
import type { Face } from '../meshes';
import { Renderer, type Glow, type Ring } from '../renderer';
import { Run } from '../run';
import { getWorld, type RunResult } from '../shared';
import { DOOR } from '../world';

const TERRACE_NOTES = ['', 'Terrace 2: more owls, fewer shadows', 'Terrace 3: the greenhouse is near'];

export class PlayScene extends Phaser.Scene {
  private run!: Run;
  private view!: Renderer;
  private controls!: Controls;
  private hud!: Hud;
  private audio!: OrchardAudio;
  private cam = new Camera();
  private tick = 0;
  private clock = 0;
  private shake = 0;
  private endTimer = -1;

  constructor() {
    super('play');
  }

  create(): void {
    this.tick = 0;
    this.clock = 0;
    this.shake = 0;
    this.endTimer = -1;
    const world = getWorld();
    this.view = new Renderer(this, world);
    this.hud = new Hud(this);
    this.audio = new OrchardAudio(this);
    this.audio.startAmbience();
    this.controls = new Controls(this, () => this.openPause());
    this.run = new Run(world, {
      pickup: (n) => this.audio.pickup(n),
      screech: () => {
        this.audio.screech();
        this.hud.message('An owl dives! Get into shadow');
      },
      strike: () => {
        this.audio.strike();
        this.shake = 0.4;
      },
      escaped: () => this.hud.message('The owl missed you', 1.6),
      terrace: (i) => this.hud.message(TERRACE_NOTES[i] ?? ''),
      message: (t) => this.hud.message(t),
      end: (won) => this.onEnd(won),
    });
    this.hud.message(`Gather ${GOAL_FIREFLIES} fireflies and climb to the greenhouse`, 4);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.audio.stopAmbience();
    });
    platform.gameplayStart();
  }

  private openPause(): void {
    if (this.run.ended || !this.scene.isActive()) return;
    const mouse = this.input.mouse;
    if (mouse && mouse.locked) mouse.releasePointerLock();
    this.scene.launch('pause');
    this.scene.pause();
  }

  private onEnd(won: boolean): void {
    this.audio.fanfare(won);
    platform.gameOver(this.run.score);
    this.endTimer = 1.4;
    this.hud.message(won ? 'The greenhouse lights up!' : this.run.reason === 'dawn' ? 'The sun is rising...' : 'The lantern goes out', 2);
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.clock += dt;
    const run = this.run;
    const input = this.controls.read(dt);
    run.step(dt, input);
    this.audio.tick(dt, run.dawn);

    if (this.endTimer >= 0) {
      this.endTimer -= dt;
      if (this.endTimer < 0) {
        const result: RunResult = {
          won: run.won,
          reason: run.reason,
          score: run.score,
          fireflies: run.count,
          caught: run.caught,
          terrace: run.maxTerrace,
          strikes: run.strikes,
          timeLeft: run.timeLeft,
        };
        this.scene.start('gameover', result);
        return;
      }
    }

    // third-person camera behind and above the fox
    const fox = run.fox;
    const fx = Math.sin(run.yaw);
    const fz = Math.cos(run.yaw);
    const cp = Math.cos(run.pitch);
    const sp = Math.sin(run.pitch);
    const dist = 7.2;
    const target = v3(fox.pos.x + fx * 1.4, fox.pos.y + 1.6, fox.pos.z + fz * 1.4);
    this.shake = Math.max(0, this.shake - dt);
    const jitter = this.shake * 0.5;
    const camPos = v3(
      target.x - fx * cp * dist + (Math.random() - 0.5) * jitter,
      target.y + sp * dist + (Math.random() - 0.5) * jitter,
      target.z - fz * cp * dist,
    );
    this.cam.set(camPos, run.yaw, run.pitch, VIEW_W, VIEW_H, FOV_Y);

    const dynamic: Face[] = foxFaces(fox.pos, fox.heading, fox.walk, fox.speed, run.ended && !run.won ? 0 : 1, run.flash > 0 && Math.floor(this.clock * 20) % 2 === 0);
    for (const o of run.owls) dynamic.push(...owlFaces(o.pos, o.heading, o.flap, o.state === 'dive'));

    const lp = run.lanternPos();
    const lit = !(run.ended && !run.won);
    const glows: Glow[] = [];
    if (lit) {
      glows.push({ pos: lp, size: 0.9 + run.lanternRadius * 0.08, color: 0xffc070, alpha: 0.95 });
      // caught fireflies swirl inside the lantern's glow
      const shown = Math.min(run.count, 24);
      for (let i = 0; i < shown; i++) {
        const a = this.clock * 1.6 + (i / shown) * Math.PI * 2;
        const r = 0.45 + (i % 3) * 0.18;
        glows.push({ pos: v3(lp.x + Math.cos(a) * r, lp.y + Math.sin(a * 1.7 + i) * 0.25, lp.z + Math.sin(a) * r), size: 0.22, color: 0xe4ff8a, alpha: 0.9 });
      }
    }
    for (const f of run.fireflies) {
      if (f.taken) continue;
      const pulse = 0.55 + 0.45 * Math.sin(this.clock * 3.1 + f.phase * 2);
      glows.push({ pos: f.pos, size: 0.55, color: f.wait > 0 ? 0xffe9a0 : 0xd8ff7a, alpha: pulse });
    }
    for (const o of run.owls) {
      glows.push({ pos: v3(o.pos.x, o.pos.y + 0.65, o.pos.z), size: o.state === 'dive' ? 0.9 : 0.6, color: o.state === 'dive' ? 0xff7a50 : 0xffc040, alpha: 0.85 });
    }
    const goalReady = run.count >= GOAL_FIREFLIES;
    glows.push({ pos: v3(DOOR.x, DOOR.y + 2.4, DOOR.z + 5), size: goalReady ? 8 : 4, color: goalReady ? 0xffd28a : 0x9fd8ff, alpha: goalReady ? 0.75 : 0.35 });
    glows.push({ pos: v3(DOOR.x, DOOR.y + 9, DOOR.z + 5), size: 2.5, color: 0xffd28a, alpha: 0.25 + 0.1 * Math.sin(this.clock * 2) });

    const rings: Ring[] = [];
    for (const o of run.owls) {
      if (o.state !== 'dive') continue;
      rings.push({ pos: v3(o.target.x, o.target.y - 0.65, o.target.z), radius: 1.7 - o.t * 0.6, color: 0xff5040, alpha: 0.35 + 0.25 * Math.sin(this.clock * 18) });
    }

    this.view.render({
      cam: this.cam,
      dawn: run.dawn,
      time: this.clock,
      light: lit ? { pos: lp, radius: run.lanternRadius, intensity: run.lanternIntensity } : null,
      dynamic,
      glows,
      rings,
    });
    this.hud.update(run, dt);
    this.controls.draw(fox.stamina);

    this.tick++;
    platform.report({ scene: 'play', score: run.score, tick: this.tick, playerX: Math.round(fox.pos.x * 100) / 100, playerY: Math.round(fox.pos.z * 100) / 100 });
  }

  /** Read by tests: the state of the current run. */
  snapshot(): { score: number; progress: number; health: number; stats: Record<string, number> } {
    const r = this.run;
    return {
      score: r.score,
      progress: r.progress,
      health: r.health,
      stats: {
        fireflies: r.count,
        lanternRadius: r.lanternRadius,
        speed: r.fox.speed,
        stamina: r.fox.stamina,
        terrace: r.terrace + 1,
        strikes: r.strikes,
        timeLeft: r.timeLeft,
      },
    };
  }
}
