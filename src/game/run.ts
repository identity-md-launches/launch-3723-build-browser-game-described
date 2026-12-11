// One run of Night Orchard: the fox, the fireflies, the owls, the clock.
// Pure game logic with no drawing, so it can be stepped and tested on its own.
import {
  DIVE_SECONDS,
  EXPOSURE_FILL,
  FOX_RADIUS,
  FOX_SPEED,
  GOAL_FIREFLIES,
  MAX_STRIKES,
  NIGHT_SECONDS,
  OWLS_PER_TERRACE,
  SPRINT_REGEN,
  SPRINT_SECONDS,
  SPRINT_SPEED,
  START_GRACE,
  STRIKE_GRACE,
} from './config';
import { LANTERN_LOCAL } from './actors';
import type { ControlState } from './controls';
import { clamp, lerp, placeY, v3, type V3 } from './math3d';
import { DOOR, HALF_WIDTH, START, TERRACES, World, heightAt, terraceOfHeight } from './world';

export interface Firefly {
  home: V3;
  pos: V3;
  phase: number;
  /** Seconds before a scattered firefly can be caught again. */
  wait: number;
  taken: boolean;
}

export type OwlState = 'circle' | 'dive' | 'climb';

export interface Owl {
  angle: number;
  radius: number;
  height: number;
  speed: number;
  state: OwlState;
  t: number;
  pos: V3;
  from: V3;
  target: V3;
  heading: number;
  flap: number;
}

export interface RunEvents {
  pickup(count: number): void;
  screech(): void;
  strike(): void;
  escaped(): void;
  terrace(index: number): void;
  message(text: string): void;
  end(won: boolean): void;
}

export type EndReason = 'greenhouse' | 'dawn' | 'owls';

export class Run {
  fox = { pos: v3(START.x, START.y, START.z), heading: 0, speed: 0, walk: 0, stamina: 1, sprinting: false };
  yaw = 0;
  pitch = 0.28;
  fireflies: Firefly[] = [];
  owls: Owl[] = [];
  count = 0;
  caught = 0;
  strikes = 0;
  exposure = 0;
  elapsed = 0;
  terrace = 0;
  maxTerrace = 0;
  invuln = 0;
  inShadow = false;
  ended = false;
  won = false;
  reason: EndReason = 'dawn';
  flash = 0;
  private doorNag = 0;
  private center = v3(START.x, 0, START.z);

  constructor(
    private world: World,
    private events: RunEvents,
  ) {
    let seed = 1;
    for (const list of world.fireflyHomes) {
      for (const home of list) {
        seed++;
        this.fireflies.push({ home, pos: v3(home.x, home.y, home.z), phase: seed * 1.37, wait: 0, taken: false });
      }
    }
    this.syncOwls();
  }

  get dawn(): number {
    return clamp(this.elapsed / NIGHT_SECONDS, 0, 1);
  }

  get timeLeft(): number {
    return Math.max(0, NIGHT_SECONDS - this.elapsed);
  }

  get health(): number {
    return clamp(1 - this.strikes / MAX_STRIKES, 0, 1);
  }

  /** 0 at the bottom gate, 1 at the greenhouse door with enough fireflies. */
  get progress(): number {
    const climb = clamp((this.fox.pos.z - START.z) / (DOOR.z - START.z), 0, 1);
    const light = clamp(this.count / GOAL_FIREFLIES, 0, 1);
    return this.won ? 1 : clamp(climb * 0.6 + light * 0.4, 0, 0.99);
  }

  get score(): number {
    let s = this.count * 100 + this.caught * 10 + this.maxTerrace * 300;
    if (this.won) s += Math.round(this.timeLeft) * 10 + (MAX_STRIKES - this.strikes) * 250 + 1000;
    return s;
  }

  get lanternRadius(): number {
    return Math.min(5 + this.count * 0.6, 19);
  }

  get lanternIntensity(): number {
    return Math.min(0.55 + this.count * 0.05, 1.35);
  }

  lanternPos(): V3 {
    return placeY(LANTERN_LOCAL, this.fox.heading, this.fox.pos);
  }

  private syncOwls(): void {
    const want = OWLS_PER_TERRACE[this.terrace];
    while (this.owls.length < want) {
      const i = this.owls.length;
      const angle = i * 2.1 + 0.5;
      const owl: Owl = {
        angle,
        radius: 13 + i * 2.5,
        height: 8 + i * 1.2,
        speed: (0.32 + i * 0.05) * (i % 2 ? -1 : 1),
        state: 'circle',
        t: 0,
        pos: v3(0, 0, 0),
        from: v3(0, 0, 0),
        target: v3(0, 0, 0),
        heading: 0,
        flap: i,
      };
      owl.pos = this.circlePos(owl);
      this.owls.push(owl);
    }
  }

  private circlePos(o: Owl): V3 {
    return v3(this.center.x + Math.cos(o.angle) * o.radius, this.center.y + o.height, this.center.z + Math.sin(o.angle) * o.radius);
  }

  private canStand(x: number, z: number, y: number): boolean {
    if (Math.abs(x) > HALF_WIDTH - 0.6) return false;
    if (z < TERRACES[0].z0 + 0.6 || z > TERRACES[2].z1 - 0.6) return false;
    if (Math.abs(heightAt(x, z) - y) > 0.9) return false;
    return !this.world.blocked(x, z, FOX_RADIUS);
  }

  step(dt: number, input: ControlState): void {
    if (this.ended) return;
    this.elapsed += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.doorNag = Math.max(0, this.doorNag - dt);

    // look
    this.yaw += input.lookX;
    this.pitch = clamp(this.pitch + input.lookY, 0.04, 0.62);

    // move relative to the camera
    const fox = this.fox;
    const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
    const wantSprint = input.sprint && mag > 0.1 && fox.stamina > 0.02;
    fox.sprinting = wantSprint;
    if (wantSprint) fox.stamina = Math.max(0, fox.stamina - dt / SPRINT_SECONDS);
    else fox.stamina = Math.min(1, fox.stamina + dt * SPRINT_REGEN);
    const top = wantSprint ? SPRINT_SPEED : FOX_SPEED;
    const target = mag * top;
    fox.speed = lerp(fox.speed, target, clamp(dt * 10, 0, 1));
    if (mag > 0.05) {
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const dx = fx * input.moveY + fz * input.moveX;
      const dz = fz * input.moveY - fx * input.moveX;
      const want = Math.atan2(dx, dz);
      let diff = want - fox.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      fox.heading += diff * clamp(dt * 12, 0, 1);
      const dl = Math.hypot(dx, dz) || 1;
      const step = fox.speed * dt;
      const nx = fox.pos.x + (dx / dl) * step;
      const nz = fox.pos.z + (dz / dl) * step;
      const y = heightAt(fox.pos.x, fox.pos.z);
      if (this.canStand(nx, nz, y)) {
        fox.pos.x = nx;
        fox.pos.z = nz;
      } else if (this.canStand(nx, fox.pos.z, y)) fox.pos.x = nx;
      else if (this.canStand(fox.pos.x, nz, y)) fox.pos.z = nz;
      else fox.speed *= 0.5;
    }
    fox.walk += fox.speed * dt * 2.4;
    fox.pos.y = heightAt(fox.pos.x, fox.pos.z);

    const t = terraceOfHeight(fox.pos.y);
    if (t !== this.terrace) {
      this.terrace = t;
      this.syncOwls();
      if (t > this.maxTerrace) {
        this.maxTerrace = t;
        this.events.terrace(t);
      }
    }

    this.stepFireflies(dt);
    this.stepOwls(dt);

    // reach the greenhouse door
    if (this.terrace === 2 && Math.hypot(fox.pos.x - DOOR.x, fox.pos.z - DOOR.z) < 2.4) {
      if (this.count >= GOAL_FIREFLIES) {
        this.finish(true, 'greenhouse');
        return;
      }
      if (this.doorNag <= 0) {
        this.doorNag = 3;
        const need = GOAL_FIREFLIES - this.count;
        this.events.message(`The greenhouse needs ${need} more firefl${need === 1 ? 'y' : 'ies'}`);
      }
    }
    if (this.elapsed >= NIGHT_SECONDS) this.finish(false, 'dawn');
  }

  private stepFireflies(dt: number): void {
    const lp = this.lanternPos();
    const reach = 1.5 + Math.min(this.count, 20) * 0.03;
    for (const f of this.fireflies) {
      if (f.taken) continue;
      f.phase += dt;
      if (f.wait > 0) f.wait = Math.max(0, f.wait - dt);
      const hx = f.home.x + Math.sin(f.phase * 0.7) * 0.9;
      const hy = f.home.y + Math.sin(f.phase * 1.3) * 0.35;
      const hz = f.home.z + Math.cos(f.phase * 0.5) * 0.9;
      const k = clamp(dt * (f.wait > 0 ? 2.5 : 1.5), 0, 1);
      f.pos.x = lerp(f.pos.x, hx, k);
      f.pos.y = lerp(f.pos.y, hy, k);
      f.pos.z = lerp(f.pos.z, hz, k);
      if (f.wait > 0) continue;
      const dx = f.pos.x - this.fox.pos.x;
      const dz = f.pos.z - this.fox.pos.z;
      const dy = f.pos.y - lp.y;
      if (dx * dx + dz * dz < reach * reach && Math.abs(dy) < 1.8) {
        f.taken = true;
        this.count++;
        this.caught++;
        this.events.pickup(this.count);
        if (this.count === GOAL_FIREFLIES) this.events.message('Enough light for the greenhouse. Climb!');
      }
    }
  }

  private stepOwls(dt: number): void {
    const fox = this.fox;
    // the owls' circle follows the fox, lazily
    const k = clamp(dt * 0.6, 0, 1);
    this.center.x = lerp(this.center.x, fox.pos.x, k);
    this.center.z = lerp(this.center.z, fox.pos.z, k);
    this.center.y = lerp(this.center.y, fox.pos.y, clamp(dt * 2, 0, 1));
    this.inShadow = this.world.inShadow(fox.pos.x, fox.pos.z, this.terrace);

    const active = OWLS_PER_TERRACE[this.terrace];
    const diving = this.owls.some((o) => o.state === 'dive');
    if (this.elapsed < START_GRACE) this.exposure = 0;
    else if (this.inShadow) this.exposure = Math.max(0, this.exposure - dt * 0.7);
    else if (!diving && this.invuln <= 0) this.exposure = Math.min(1, this.exposure + dt / EXPOSURE_FILL[this.terrace]);

    if (this.exposure >= 1 && !diving && this.invuln <= 0) {
      let pick: Owl | null = null;
      let best = Infinity;
      for (let i = 0; i < active && i < this.owls.length; i++) {
        const o = this.owls[i];
        if (o.state !== 'circle') continue;
        const d = Math.hypot(o.pos.x - fox.pos.x, o.pos.z - fox.pos.z);
        if (d < best) {
          best = d;
          pick = o;
        }
      }
      if (pick) {
        pick.state = 'dive';
        pick.t = 0;
        pick.from = v3(pick.pos.x, pick.pos.y, pick.pos.z);
        pick.target = v3(fox.pos.x, fox.pos.y + 0.7, fox.pos.z);
        this.events.screech();
      }
    }

    for (let i = 0; i < this.owls.length; i++) {
      const o = this.owls[i];
      const resting = i >= active;
      o.flap += dt * (o.state === 'circle' ? 7 : 3);
      if (o.state === 'circle') {
        o.angle += o.speed * dt;
        const want = this.circlePos(o);
        if (resting) want.y += 14; // owls of higher terraces wait far overhead
        const prev = o.pos;
        o.pos = v3(lerp(prev.x, want.x, clamp(dt * 2, 0, 1)), lerp(prev.y, want.y, clamp(dt * 2, 0, 1)), lerp(prev.z, want.z, clamp(dt * 2, 0, 1)));
        o.heading = Math.atan2(o.pos.x - prev.x, o.pos.z - prev.z) || o.heading;
      } else if (o.state === 'dive') {
        o.t += dt / DIVE_SECONDS;
        if (o.t < 0.65) o.target = v3(fox.pos.x, fox.pos.y + 0.7, fox.pos.z);
        const e = Math.pow(clamp(o.t, 0, 1), 1.7);
        const prev = o.pos;
        o.pos = v3(lerp(o.from.x, o.target.x, e), lerp(o.from.y, o.target.y, Math.sqrt(e)), lerp(o.from.z, o.target.z, e));
        o.heading = Math.atan2(o.pos.x - prev.x, o.pos.z - prev.z) || o.heading;
        if (this.inShadow && o.t > 0.3 && o.t < 0.95) {
          // lost the fox in the shade: pull up
          this.climb(o);
          this.exposure = 0.2;
          this.events.escaped();
        } else if (o.t >= 1) {
          const near = Math.hypot(fox.pos.x - o.target.x, fox.pos.z - o.target.z) < 1.7;
          if (near && !this.inShadow && this.invuln <= 0) this.strike();
          else this.events.escaped();
          this.climb(o);
          this.exposure = 0.25;
        }
      } else {
        o.t += dt / 1.6;
        const want = this.circlePos(o);
        const e = clamp(o.t, 0, 1);
        o.pos = v3(lerp(o.from.x, want.x, e), lerp(o.from.y, want.y, e * e), lerp(o.from.z, want.z, e));
        if (o.t >= 1) o.state = 'circle';
      }
    }
  }

  private climb(o: Owl): void {
    o.state = 'climb';
    o.t = 0;
    o.from = v3(o.pos.x, o.pos.y, o.pos.z);
  }

  private strike(): void {
    this.strikes++;
    this.invuln = STRIKE_GRACE;
    this.flash = 0.6;
    const lost = Math.ceil(this.count / 2);
    this.count -= lost;
    const fox = this.fox.pos;
    let placed = 0;
    for (let tries = 0; placed < lost && tries < lost * 20; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = 4 + Math.random() * 6;
      const x = fox.x + Math.cos(a) * d;
      const z = fox.z + Math.sin(a) * d;
      if (Math.abs(x) > HALF_WIDTH - 2 || Math.abs(heightAt(x, z) - fox.y) > 0.01 || this.world.blocked(x, z, 0.8)) continue;
      const lp = this.lanternPos();
      this.fireflies.push({ home: v3(x, fox.y + 0.9 + Math.random() * 0.8, z), pos: v3(lp.x, lp.y, lp.z), phase: Math.random() * 6, wait: 1.4, taken: false });
      placed++;
    }
    this.events.strike();
    if (this.strikes >= MAX_STRIKES) this.finish(false, 'owls');
    else this.events.message(lost > 0 ? `Owl strike! ${lost} firefl${lost === 1 ? 'y' : 'ies'} scattered` : 'Owl strike! Find shadow');
  }

  private finish(won: boolean, reason: EndReason): void {
    if (this.ended) return;
    this.ended = true;
    this.won = won;
    this.reason = reason;
    this.events.end(won);
  }
}
