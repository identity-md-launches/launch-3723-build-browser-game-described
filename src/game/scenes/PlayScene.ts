import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { batFaces, foxFaces, gateFaces, owlFaces } from '../actors';
import { OrchardAudio } from '../audio';
import { FOV_Y, VIEW_H, VIEW_W } from '../config';
import { Controls } from '../controls';
import { Hud } from '../hud';
import { Camera, clamp, lerp, v3 } from '../math3d';
import type { Face } from '../meshes';
import { Renderer, type Glow, type Ring } from '../renderer';
import { Run } from '../run';
import { getWorld, type RunResult } from '../shared';
import { DOOR, LAMPS, RAMPS } from '../world';

const TERRACE_NOTES = ['', 'Terrace 2: more owls and bats, fewer shadows', 'Terrace 3: the greenhouse is at the top'];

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
      pickup: (n, golden) => {
        this.audio.pickup(n);
        if (golden) this.audio.golden();
      },
      hood: (closed) => this.audio.hood(closed),
      batChase: () => this.audio.batChase(),
      steal: () => {
        this.audio.steal();
        this.shake = Math.max(this.shake, 0.18);
      },
      lamp: () => this.audio.lamp(),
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
      message: (t, s) => this.hud.message(t, s),
      end: (won) => this.onEnd(won),
    });
    this.hud.message('Walk into the fireflies ahead to fill the lantern', 4);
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
    run.hoodKey = this.controls.touchSeen ? 'Hood' : 'Space';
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
          steals: run.steals,
          golden: run.goldenCaught,
          lamps: run.lampsLit.filter((l) => l).length,
          difficulty: run.diff.label,
          maxStrikes: run.maxStrikes,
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
    for (const b of run.bats) {
      if (Math.abs(b.pos.z - fox.pos.z) < 60) dynamic.push(...batFaces(b.pos, b.heading, b.flap, b.state === 'chase'));
    }
    for (let i = 0; i < RAMPS.length; i++) {
      const r = RAMPS[i];
      dynamic.push(...gateFaces(r.x - r.halfW, r.x + r.halfW, r.y0, r.z0 - 0.1, run.gateOpen[i]));
    }

    const lp = run.lanternPos();
    const lit = !(run.ended && !run.won);
    const glows: Glow[] = [];
    if (lit) {
      const hood = run.hooded ? 0.35 : 1;
      glows.push({ pos: lp, size: (0.9 + run.lanternRadius * 0.08) * (run.hooded ? 0.6 : 1), color: run.hooded ? 0xc08040 : 0xffc070, alpha: 0.95 * hood + 0.1 });
      // caught fireflies swirl inside the lantern's glow (hidden under the hood)
      const shown = run.hooded ? 0 : Math.min(run.count, 24);
      for (let i = 0; i < shown; i++) {
        const a = this.clock * 1.6 + (i / shown) * Math.PI * 2;
        const r = 0.45 + (i % 3) * 0.18;
        glows.push({ pos: v3(lp.x + Math.cos(a) * r, lp.y + Math.sin(a * 1.7 + i) * 0.25, lp.z + Math.sin(a) * r), size: 0.22, color: 0xe4ff8a, alpha: 0.9 });
      }
    }
    for (const f of run.fireflies) {
      if (f.taken) continue;
      const pulse = 0.55 + 0.45 * Math.sin(this.clock * 3.1 + f.phase * 2);
      if (f.value > 1) {
        glows.push({ pos: f.pos, size: 1.1 + 0.25 * pulse, color: 0xffd040, alpha: 0.6 + 0.4 * pulse });
        glows.push({ pos: v3(f.pos.x, f.pos.y + 2.4 + pulse * 0.4, f.pos.z), size: 0.5, color: 0xffd040, alpha: 0.25 + 0.2 * pulse });
      } else glows.push({ pos: f.pos, size: 0.55, color: f.wait > 0 ? 0xffe9a0 : 0xd8ff7a, alpha: pulse });
    }
    for (const b of run.bats) {
      if (Math.abs(b.pos.z - fox.pos.z) > 60) continue;
      const hunting = b.state === 'chase';
      glows.push({ pos: v3(b.pos.x, b.pos.y + 0.2, b.pos.z), size: hunting ? 0.45 : 0.25, color: hunting ? 0xff4040 : 0xffb040, alpha: hunting ? 0.9 : 0.5 });
      // a stolen firefly glows in the bat's claws
      if (b.state === 'flee') glows.push({ pos: v3(b.pos.x, b.pos.y - 0.25, b.pos.z), size: 0.6, color: 0xd8ff7a, alpha: 0.6 + 0.4 * Math.sin(this.clock * 9) });
    }
    for (let i = 0; i < LAMPS.length; i++) {
      const p = LAMPS[i];
      const on = run.lampsLit[i];
      const ready = !on && run.terrace === i && run.count >= run.diff.lampCost[i];
      const beat = 0.5 + 0.5 * Math.sin(this.clock * 4);
      glows.push({ pos: v3(p.x, p.y + 2.92, p.z), size: on ? 3.2 : ready ? 1.4 + beat * 0.8 : 0.7, color: on ? 0xffd28a : ready ? 0xffc070 : 0x6a7088, alpha: on ? 0.9 : ready ? 0.5 + beat * 0.4 : 0.35 });
      if (on) glows.push({ pos: v3(p.x - 1.5, p.y + 1.2, p.z + 2), size: 5, color: 0xffb860, alpha: 0.18 });
    }
    for (const sp of run.sparks) {
      if (sp.t < 0) continue;
      const e = clamp(sp.t, 0, 1);
      const arc = Math.sin(e * Math.PI) * 1.6;
      glows.push({ pos: v3(lerp(sp.from.x, sp.to.x, e), lerp(sp.from.y, sp.to.y, e) + arc, lerp(sp.from.z, sp.to.z, e)), size: 0.5, color: 0xe4ff8a, alpha: 0.95 });
    }
    for (const o of run.owls) {
      glows.push({ pos: v3(o.pos.x, o.pos.y + 0.65, o.pos.z), size: o.state === 'dive' ? 0.9 : 0.6, color: o.state === 'dive' ? 0xff7a50 : 0xffc040, alpha: 0.85 });
    }
    const goalReady = run.count >= run.goal;
    glows.push({ pos: v3(DOOR.x, DOOR.y + 2.4, DOOR.z + 5), size: goalReady ? 8 : 4, color: goalReady ? 0xffd28a : 0x9fd8ff, alpha: goalReady ? 0.75 : 0.35 });
    glows.push({ pos: v3(DOOR.x, DOOR.y + 9, DOOR.z + 5), size: 2.5, color: 0xffd28a, alpha: 0.25 + 0.1 * Math.sin(this.clock * 2) });

    const rings: Ring[] = [];
    for (const o of run.owls) {
      if (o.state !== 'dive') continue;
      rings.push({ pos: v3(o.target.x, o.target.y - 0.65, o.target.z), radius: 1.7 - o.t * 0.6, color: 0xff5040, alpha: 0.35 + 0.25 * Math.sin(this.clock * 18) });
    }
    for (const p of run.pulses) {
      const e = clamp(p.t / 0.9, 0, 1);
      rings.push({ pos: v3(p.pos.x, p.pos.y + 0.03, p.pos.z), radius: 0.4 + p.size * Math.sqrt(e), color: p.color, alpha: 0.7 * (1 - e) });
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
    this.controls.draw(fox.stamina, run.hoodMeter, run.hooded);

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
        hooded: r.hooded ? 1 : 0,
        hoodMeter: r.hoodMeter,
        exposure: r.exposure,
        steals: r.steals,
        lampsLit: r.lampsLit.filter((l) => l).length,
        batsChasing: r.bats.filter((b) => b.state === 'chase').length,
      },
    };
  }
}
