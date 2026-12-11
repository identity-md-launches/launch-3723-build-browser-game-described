import Phaser from 'phaser';
import { platform } from '../../platform/sdk';
import { batFaces, foxFaces, gateFaces, owlFaces } from '../actors';
import { OrchardAudio } from '../audio';
import { FOV_Y, STRIKE_RADIUS, VIEW_H, VIEW_W } from '../config';
import { Controls, hoodVerb, lastInput } from '../controls';
import { padScene } from '../pad';
import { Hud } from '../hud';
import { Camera, clamp, lerp, v3 } from '../math3d';
import type { Face } from '../meshes';
import { Renderer, type Blob, type Glow, type Ring } from '../renderer';
import { Run } from '../run';
import { getWorld, type RunResult } from '../shared';
import { qualityLevel, reducedMotion, setQualityLevel } from '../settings';
import { DOOR, LAMPS, RAMPS, heightAt } from '../world';
import type { V3 } from '../math3d';

/** A spark, feather, petal or puff of dust: drawn as a glow, moved by simple physics. */
interface Particle {
  pos: V3;
  vel: V3;
  life: number;
  max: number;
  size: number;
  color: number;
  gravity: number;
  /** Feathers and dust drift sideways as they fall. */
  flutter: number;
}

const MAX_PARTICLES = [70, 120, 180];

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
  private particles: Particle[] = [];
  private motes: V3[] = [];
  private lastStep = 0;
  private dustTimer = 0;
  private slowTime = 0;
  private fastTime = 0;
  private frameAvg = 16;

  constructor() {
    super(padScene('play'));
  }

  create(): void {
    this.tick = 0;
    this.clock = 0;
    this.shake = 0;
    this.endTimer = -1;
    this.particles = [];
    this.motes = [];
    this.lastStep = 0;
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
        this.burst(this.run.lanternPos(), golden ? 22 : 10, golden ? 0xffd040 : 0xd8ff7a, 2.2, 0.6, 0.3);
      },
      hood: (closed) => {
        this.audio.hood(closed);
        this.burst(this.run.lanternPos(), closed ? 6 : 8, closed ? 0x8a8070 : 0xffc070, closed ? 0.8 : 1.6, 0.5, closed ? -0.6 : 0.2);
      },
      batChase: () => this.audio.batChase(),
      steal: () => {
        this.audio.steal();
        this.addShake(0.18);
        this.burst(this.run.lanternPos(), 9, 0xffb040, 2.6, 0.5, 0.5);
      },
      lamp: (i) => {
        this.audio.lamp();
        const p = LAMPS[i];
        if (p) this.burst(v3(p.x, p.y + 2.9, p.z), 30, 0xffd28a, 3.4, 1.1, 1.2);
      },
      screech: () => {
        this.audio.screech();
        this.hud.message('An owl dives! Get into shadow');
      },
      strike: () => {
        this.audio.strike();
        this.audio.whoosh();
        this.addShake(0.4);
        const at = this.run.fox.pos;
        // feathers drift down and the scattered fireflies fly off
        this.burst(v3(at.x, at.y + 1.4, at.z), 14, 0xd8c8b0, 2.4, 2.2, 1.5, 0.35);
        this.burst(this.run.lanternPos(), 14, 0xff7a50, 3.4, 0.8, 0.6);
      },
      escaped: () => {
        this.audio.whoosh();
        this.hud.message('The owl missed you', 1.6);
      },
      terrace: (i) => this.hud.message(TERRACE_NOTES[i] ?? ''),
      message: (t, s) => this.hud.message(t, s),
      end: (won) => this.onEnd(won),
    });
    this.hud.message('Walk into the fireflies ahead to fill the lantern', 4);
    // touches lifted while the pause menu was open never reach this scene: start clean
    this.events.on(Phaser.Scenes.Events.RESUME, () => this.controls.reset());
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
    this.controls.reset();
    this.scene.launch('pause');
    this.scene.pause();
  }

  private addShake(seconds: number): void {
    if (!reducedMotion()) this.shake = Math.max(this.shake, seconds);
  }

  /** Throw a burst of particles from a point. Reduced motion and lower quality throw fewer. */
  private burst(at: V3, count: number, color: number, speed: number, life: number, up: number, gravity = 3): void {
    const scale = (reducedMotion() ? 0.5 : 1) * (qualityLevel() === 0 ? 0.6 : 1);
    const n = Math.max(1, Math.round(count * scale));
    const cap = MAX_PARTICLES[qualityLevel()];
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const vel = v3(Math.cos(a) * s, up + Math.random() * speed * 0.6, Math.sin(a) * s);
      const max = life * (0.7 + Math.random() * 0.6);
      this.particles.push({ pos: v3(at.x, at.y, at.z), vel, life: max, max, size: 0.16 + Math.random() * 0.14, color, gravity, flutter: gravity < 1 ? 1 : 0 });
    }
  }

  private stepParticles(dt: number, glows: Glow[]): void {
    const keep: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vel.y -= p.gravity * dt;
      const drag = p.flutter > 0 ? Math.exp(-2.5 * dt) : Math.exp(-0.8 * dt);
      p.vel.x *= drag;
      p.vel.z *= drag;
      if (p.flutter > 0) p.vel.y = Math.max(p.vel.y, -0.9);
      p.pos.x += (p.vel.x + (p.flutter > 0 ? Math.sin(p.life * 7 + p.max * 13) * 0.8 : 0)) * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;
      const floor = heightAt(p.pos.x, p.pos.z) + 0.05;
      if (p.pos.y < floor) {
        p.pos.y = floor;
        p.vel.y = 0;
      }
      const k = p.life / p.max;
      glows.push({ pos: p.pos, size: p.size * (0.6 + 0.4 * k), color: p.color, alpha: Math.min(1, k * 1.4) });
      keep.push(p);
    }
    this.particles = keep;
  }

  /** Pale motes of pollen and mist hang in the air around the camera and drift on the wind. */
  private stepMotes(dt: number, centre: V3, glows: Glow[], dawn: number): void {
    const want = [12, 22, 32][qualityLevel()];
    while (this.motes.length < want) this.motes.push(v3(centre.x + (Math.random() - 0.5) * 30, centre.y + Math.random() * 4, centre.z + (Math.random() - 0.5) * 30));
    if (this.motes.length > want) this.motes.length = want;
    const drift = reducedMotion() ? 0.2 : 0.6;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += (0.5 + Math.sin(this.clock * 0.3 + i)) * drift * dt;
      m.y += Math.sin(this.clock * 0.7 + i * 1.3) * 0.15 * dt;
      m.z += Math.cos(this.clock * 0.2 + i * 0.7) * drift * 0.5 * dt;
      if (Math.abs(m.x - centre.x) > 16 || Math.abs(m.z - centre.z) > 16) {
        m.x = centre.x + (Math.random() - 0.5) * 30;
        m.z = centre.z + (Math.random() - 0.5) * 30;
        m.y = heightAt(m.x, m.z) + 0.4 + Math.random() * 3.5;
      }
      glows.push({ pos: m, size: 0.07, color: dawn > 0.5 ? 0xffe0c0 : 0xc8d4ff, alpha: 0.35 + 0.25 * Math.sin(this.clock * 2 + i) });
    }
  }

  /** Lower the draw detail when frames run slow; raise it again once they recover. */
  private adaptQuality(delta: number): void {
    this.frameAvg += (delta - this.frameAvg) * 0.05;
    if (this.frameAvg > 40) {
      this.slowTime += delta / 1000;
      this.fastTime = 0;
      if (this.slowTime > 2 && qualityLevel() > 0) {
        setQualityLevel(qualityLevel() - 1);
        this.slowTime = 0;
      }
    } else if (this.frameAvg < 22) {
      this.fastTime += delta / 1000;
      this.slowTime = 0;
      if (this.fastTime > 6 && qualityLevel() < 2) {
        setQualityLevel(qualityLevel() + 1);
        this.fastTime = 0;
      }
    } else {
      this.slowTime = 0;
      this.fastTime = 0;
    }
  }

  private onEnd(won: boolean): void {
    this.audio.fanfare(won);
    if (won) this.burst(v3(DOOR.x, DOOR.y + 3, DOOR.z + 1), 60, 0xffd28a, 5, 1.8, 3.5);
    else this.burst(this.run.lanternPos(), 20, 0x8a8070, 1, 1.4, 0.8, -0.4);
    platform.gameOver(this.run.score);
    this.endTimer = 1.4;
    this.hud.message(won ? 'The greenhouse lights up!' : this.run.reason === 'dawn' ? 'The sun is rising...' : 'The lantern goes out', 2);
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.clock += dt;
    this.adaptQuality(delta);
    const run = this.run;
    const input = this.controls.read(dt);
    run.hoodKey = hoodVerb(lastInput.device);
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
    const jitter = reducedMotion() ? 0 : this.shake * 0.5;
    const camPos = v3(
      target.x - fx * cp * dist + (Math.random() - 0.5) * jitter,
      target.y + sp * dist + (Math.random() - 0.5) * jitter,
      target.z - fz * cp * dist,
    );
    this.cam.set(camPos, run.yaw, run.pitch, VIEW_W, VIEW_H, FOV_Y);

    const dynamic: Face[] = foxFaces(fox.pos, fox.heading, fox.walk, fox.speed, run.ended && !run.won ? 0 : 1, run.flash > 0 && (reducedMotion() ? run.flash > 0.3 : Math.floor(this.clock * 20) % 2 === 0));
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

    // footsteps on the grass, a puff of dust at each sprinting stride
    const stride = Math.floor(fox.walk / Math.PI);
    if (stride !== this.lastStep) {
      this.lastStep = stride;
      if (fox.speed > 1 && !run.ended) {
        this.audio.step(fox.sprinting);
        if (fox.sprinting) this.burst(v3(fox.pos.x, fox.pos.y + 0.1, fox.pos.z), 3, 0x8a7a66, 0.8, 0.5, 0.4, 0.5);
      }
    }
    this.stepParticles(dt, glows);
    this.stepMotes(dt, fox.pos, glows, run.dawn);

    // contact shadows under everything alive; an owl's shadow tightens as it comes down
    const blobs: Blob[] = [{ pos: v3(fox.pos.x, fox.pos.y + 0.03, fox.pos.z), radius: 0.75, alpha: 0.75 }];
    for (const o of run.owls) {
      const gy = heightAt(o.pos.x, o.pos.z);
      const h = Math.max(0, o.pos.y - gy);
      if (h > 26) continue;
      blobs.push({ pos: v3(o.pos.x, gy + 0.04, o.pos.z), radius: 0.6 + h * 0.05, alpha: clamp(0.85 - h * 0.03, 0.15, 0.8) });
    }
    for (const b of run.bats) {
      if (Math.abs(b.pos.z - fox.pos.z) > 40) continue;
      const gy = heightAt(b.pos.x, b.pos.z);
      blobs.push({ pos: v3(b.pos.x, gy + 0.04, b.pos.z), radius: 0.35, alpha: clamp(0.6 - (b.pos.y - gy) * 0.06, 0.1, 0.5) });
    }

    const rings: Ring[] = [];
    for (const o of run.owls) {
      if (o.state !== 'dive') continue;
      rings.push({ pos: v3(o.target.x, o.target.y - 0.65, o.target.z), radius: STRIKE_RADIUS - o.t * 0.6, color: 0xff5040, alpha: 0.55 + 0.3 * Math.sin(this.clock * 18) });
    }
    for (const p of run.pulses) {
      const e = clamp(p.t / 0.9, 0, 1);
      rings.push({ pos: v3(p.pos.x, p.pos.y + 0.03, p.pos.z), radius: 0.4 + p.size * Math.sqrt(e), color: p.color, alpha: 0.6 * (1 - e) });
    }

    this.view.render({
      cam: this.cam,
      dawn: run.dawn,
      time: this.clock,
      light: lit ? { pos: lp, radius: run.lanternRadius, intensity: run.lanternIntensity } : null,
      dynamic,
      glows,
      rings,
      blobs,
    });
    this.hud.update(run, dt, this.controls.touchSeen, lastInput.device === 'keyboard' && !this.controls.mouseLocked);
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
