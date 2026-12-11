// One run of Night Orchard: the fox, the fireflies, the owls, the clock.
// Pure game logic with no drawing, so it can be stepped and tested on its own.
import {
  BAT_CARRY,
  BAT_COOLDOWN,
  BAT_LEASH,
  BRIGHTNESS_EXPOSURE,
  DAWN_EXPOSURE,
  DIVE_COMMIT,
  DIVE_SECONDS,
  EXPOSURE_FILL,
  FOX_RADIUS,
  FOX_SPEED,
  GOLDEN_PER_TERRACE,
  GOLDEN_VALUE,
  HOOD_EXPOSURE,
  HOOD_REGEN,
  HOOD_SPEED,
  SPRINT_REGEN,
  SPRINT_SECONDS,
  SPRINT_SPEED,
  START_GRACE,
  STRIKE_GRACE,
  STRIKE_RADIUS,
} from './config';
import { LANTERN_LOCAL } from './actors';
import type { ControlState } from './controls';
import { clamp, lerp, placeY, v3, type V3 } from './math3d';
import { difficulty, type Difficulty } from './settings';
import { DOOR, HALF_WIDTH, LAMPS, LAMP_REACH, RAMPS, START, TERRACES, World, heightAt, onRamp, terraceOfHeight } from './world';

export interface Firefly {
  home: V3;
  pos: V3;
  phase: number;
  /** Seconds before a scattered firefly can be caught again. */
  wait: number;
  taken: boolean;
  /** How many fireflies this one counts for: golden ones count more. */
  value: number;
}

export type BatState = 'roost' | 'chase' | 'flee';

/** Bats hunt light, not moonlight: they chase an open lantern and steal a firefly. */
export interface Bat {
  terrace: number;
  roost: V3;
  pos: V3;
  state: BatState;
  angle: number;
  t: number;
  flap: number;
  heading: number;
  cooldown: number;
  giveUp: number;
}

/** A firefly in flight from the lantern to a ramp lamp (drawn only). */
export interface Spark {
  from: V3;
  to: V3;
  t: number;
}

/** An expanding ring of light on the ground: the answer to a catch, a hit or a lamp. */
export interface Pulse {
  pos: V3;
  t: number;
  color: number;
  size: number;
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
  pickup(count: number, golden: boolean): void;
  hood(closed: boolean): void;
  batChase(): void;
  steal(): void;
  lamp(index: number): void;
  screech(): void;
  strike(): void;
  escaped(): void;
  terrace(index: number): void;
  message(text: string, seconds?: number): void;
  end(won: boolean): void;
}

export type EndReason = 'greenhouse' | 'dawn' | 'owls';

export class Run {
  fox = { pos: v3(START.x, START.y, START.z), heading: 0, speed: 0, walk: 0, stamina: 1, sprinting: false };
  /** Smoothed ground velocity of the fox in m/s: owls lead their dive by it. */
  foxVel = v3(0, 0, 0);
  yaw = 0;
  pitch = 0.28;
  fireflies: Firefly[] = [];
  owls: Owl[] = [];
  count = 0;
  caught = 0;
  strikes = 0;
  exposure = 0;
  elapsed = 0;
  bats: Bat[] = [];
  sparks: Spark[] = [];
  pulses: Pulse[] = [];
  terrace = 0;
  maxTerrace = 0;
  invuln = 0;
  inShadow = false;
  ended = false;
  won = false;
  reason: EndReason = 'dawn';
  flash = 0;
  /** Amber flash when a bat steals a firefly. */
  stealFlash = 0;
  hooded = false;
  /** Hood meter, 0 to 1. Drains while hooded, refills while open. */
  hoodMeter = 1;
  lampsLit = [false, false];
  /** Gate animation per ramp, 0 closed to 1 sunk into the ground. */
  gateOpen = [0, 0];
  steals = 0;
  goldenCaught = 0;
  lampFlash = 0;
  /** How to hood the lantern on the device in use ('press Space', 'tap Hood', 'press X'), set by the scene. */
  hoodKey = 'press Space';
  readonly diff: Difficulty;
  private lightR = 5;
  private lightI = 0.55;
  private doorNag = 0;
  private lampNag = 0;
  private center = v3(START.x, 0, START.z);
  private said = new Set<string>();
  private tips: string[] = [];
  private tipWait = 4.2;
  private wasExposedTip = false;

  constructor(
    private world: World,
    private events: RunEvents,
    diff?: Difficulty,
  ) {
    this.diff = diff ?? difficulty();
    let seed = 1;
    // a short trail straight ahead of the gate teaches the catch by play
    const trail = [v3(0.6, 0.95, -1.5), v3(-0.8, 1.05, 2.5), v3(1.2, 1, 6.5)];
    for (const home of trail) this.fireflies.push({ home, pos: v3(home.x, home.y, home.z), phase: seed++ * 1.37, wait: 0, taken: false, value: 1 });
    for (const list of world.fireflyHomes) {
      for (const home of list) {
        seed++;
        this.fireflies.push({ home, pos: v3(home.x, home.y, home.z), phase: seed * 1.37, wait: 0, taken: false, value: 1 });
      }
    }
    for (const list of world.goldenHomes) {
      for (const home of list.slice(0, GOLDEN_PER_TERRACE)) {
        seed++;
        this.fireflies.push({ home, pos: v3(home.x, home.y, home.z), phase: seed * 1.37, wait: 0, taken: false, value: GOLDEN_VALUE });
      }
    }
    for (let t = 0; t < 3; t++) {
      const roosts = world.batRoosts[t];
      for (let i = 0; i < this.diff.bats[t]; i++) {
        const roost = roosts[i % roosts.length];
        this.bats.push({
          terrace: t,
          roost,
          pos: v3(roost.x, roost.y, roost.z),
          state: 'roost',
          angle: i * 2.4 + t,
          t: 0,
          flap: i,
          heading: 0,
          cooldown: 0,
          giveUp: 0,
        });
      }
    }
    this.syncOwls();
  }

  get goal(): number {
    return this.diff.goal;
  }

  get maxStrikes(): number {
    return this.diff.strikes;
  }

  get night(): number {
    return this.diff.night;
  }

  get dawn(): number {
    return clamp(this.elapsed / this.diff.night, 0, 1);
  }

  get timeLeft(): number {
    return Math.max(0, this.diff.night - this.elapsed);
  }

  get health(): number {
    return clamp(1 - this.strikes / this.diff.strikes, 0, 1);
  }

  /** How fast open moonlight fills the exposure meter right now, per second. */
  get exposureRate(): number {
    const bright = 1 + BRIGHTNESS_EXPOSURE * this.count;
    const pale = 1 + DAWN_EXPOSURE * this.dawn;
    return (this.diff.exposure * bright * pale * (this.hooded ? HOOD_EXPOSURE : 1)) / EXPOSURE_FILL[this.terrace];
  }

  /** The next thing to do, in a few words, for the HUD. */
  get objective(): string {
    const t = this.terrace;
    if (t < 2 && !this.lampsLit[t]) {
      const cost = this.diff.lampCost[t];
      const side = RAMPS[t].x > 0 ? 'right' : 'left';
      return this.count >= cost ? `Bring the light to the ramp lamp (${side})` : `Catch ${cost} fireflies to light the ramp lamp`;
    }
    if (t < 2) return `Climb the ramp to terrace ${t + 2}`;
    return this.count >= this.diff.goal ? 'Carry the lantern into the greenhouse' : `Bring ${this.diff.goal} fireflies to the greenhouse`;
  }

  /** 0 at the bottom gate, 1 at the greenhouse door with enough fireflies. */
  get progress(): number {
    const climb = clamp((this.fox.pos.z - START.z) / (DOOR.z - START.z), 0, 1);
    const light = clamp(this.count / this.diff.goal, 0, 1);
    return this.won ? 1 : clamp(climb * 0.6 + light * 0.4, 0, 0.99);
  }

  get score(): number {
    let s = this.count * 100 + this.caught * 10 + this.maxTerrace * 300;
    s += this.lampsLit.filter((l) => l).length * 200;
    if (this.won) s += Math.round(this.timeLeft) * 10 + (this.diff.strikes - this.strikes) * 250 + 1000;
    return s;
  }

  /** Light radius as drawn: eases toward its target and swells on each catch. */
  get lanternRadius(): number {
    return this.lightR;
  }

  get lanternIntensity(): number {
    return this.lightI;
  }

  private tip(key: string, text: string, urgent = false): void {
    if (this.said.has(key)) return;
    this.said.add(key);
    if (urgent) {
      this.tips.unshift(text);
      this.tipWait = Math.min(this.tipWait, 0.4);
    } else this.tips.push(text);
  }

  lanternPos(): V3 {
    return placeY(LANTERN_LOCAL, this.fox.heading, this.fox.pos);
  }

  private syncOwls(): void {
    const want = this.diff.owls[this.terrace];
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
    for (let i = 0; i < RAMPS.length; i++) if (!this.lampsLit[i] && onRamp(i, x, z)) return false;
    return !this.world.blocked(x, z, FOX_RADIUS);
  }

  step(dt: number, input: ControlState): void {
    if (this.ended) return;
    this.elapsed += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.doorNag = Math.max(0, this.doorNag - dt);
    this.lampNag = Math.max(0, this.lampNag - dt);
    this.stealFlash = Math.max(0, this.stealFlash - dt);
    this.lampFlash = Math.max(0, this.lampFlash - dt);

    // the hood: a toggle, limited by its meter
    if (input.hood) {
      if (this.hooded) this.setHood(false);
      else if (this.hoodMeter > 0.15) this.setHood(true);
      else this.events.message('The hood needs a moment to cool', 1.4);
    }
    if (this.hooded) {
      this.hoodMeter = Math.max(0, this.hoodMeter - dt / this.diff.hoodSeconds);
      if (this.hoodMeter <= 0) {
        this.setHood(false);
        this.events.message('The fireflies push the hood open');
      }
    } else this.hoodMeter = Math.min(1, this.hoodMeter + dt * HOOD_REGEN);

    // look
    this.yaw += input.lookX;
    this.pitch = clamp(this.pitch + input.lookY, 0.04, 0.62);

    // move relative to the camera
    const fox = this.fox;
    const fromX = fox.pos.x;
    const fromZ = fox.pos.z;
    const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
    const wantSprint = input.sprint && mag > 0.1 && fox.stamina > 0.02;
    fox.sprinting = wantSprint;
    if (wantSprint) fox.stamina = Math.max(0, fox.stamina - dt / SPRINT_SECONDS);
    else fox.stamina = Math.min(1, fox.stamina + dt * SPRINT_REGEN);
    const top = (wantSprint ? SPRINT_SPEED : FOX_SPEED) * (this.hooded ? HOOD_SPEED : 1);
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
    if (dt > 0) {
      const kv = clamp(dt * 8, 0, 1);
      this.foxVel.x = lerp(this.foxVel.x, (fox.pos.x - fromX) / dt, kv);
      this.foxVel.z = lerp(this.foxVel.z, (fox.pos.z - fromZ) / dt, kv);
    }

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
    this.stepBats(dt);
    this.stepLamps(dt);
    this.stepLight(dt);
    this.stepTips(dt);

    // reach the greenhouse door
    if (this.terrace === 2 && Math.hypot(fox.pos.x - DOOR.x, fox.pos.z - DOOR.z) < 2.4) {
      if (this.count >= this.diff.goal) {
        this.finish(true, 'greenhouse');
        return;
      }
      if (this.doorNag <= 0) {
        this.doorNag = 3;
        const need = this.diff.goal - this.count;
        this.events.message(`The greenhouse needs ${need} more firefl${need === 1 ? 'y' : 'ies'}`);
      }
    }
    if (this.elapsed >= this.diff.night) this.finish(false, 'dawn');
  }

  private setHood(closed: boolean): void {
    this.hooded = closed;
    this.events.hood(closed);
    if (closed) this.tip('hooded', 'Hooded: owls barely notice you and bats lose you, but no catching');
  }

  private stepLight(dt: number): void {
    const lit = !(this.ended && !this.won);
    const r = !lit ? 0 : this.hooded ? 1.6 : Math.min(5 + this.count * 0.6, 19);
    const i = !lit ? 0 : this.hooded ? 0.22 : Math.min(0.55 + this.count * 0.05, 1.35);
    const k = clamp(dt * 6, 0, 1);
    this.lightR = lerp(this.lightR, r, k);
    this.lightI = lerp(this.lightI, i, k);
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < 0.9);
    for (const s of this.sparks) s.t += dt / 0.7;
    this.sparks = this.sparks.filter((s) => s.t < 1);
  }

  private pulse(pos: V3, color: number, size: number): void {
    this.pulses.push({ pos: v3(pos.x, heightAt(pos.x, pos.z), pos.z), t: 0, color, size });
  }

  private stepTips(dt: number): void {
    const fox = this.fox.pos;
    if (!this.inShadow && this.exposure > 0.4) {
      this.tip('moon', 'Owls watch the open moonlight. Step into a tree shadow', true);
      this.wasExposedTip = true;
    }
    if (this.inShadow && this.wasExposedTip) this.tip('shade', 'Hidden. In shadow the exposure meter drains');
    if (this.count >= 8) this.tip('bright', 'A bright lantern is easy to spot: owls notice you sooner');
    if (this.dawn >= 0.8) this.tip('dawn', 'The sky is paling and the owls see better. Hurry!');
    for (const f of this.fireflies) {
      if (f.taken || f.value === 1) continue;
      if (Math.hypot(f.pos.x - fox.x, f.pos.z - fox.z) < 15) this.tip('golden', `Golden fireflies count ${GOLDEN_VALUE}, but they rest in open moonlight`);
    }
    if (this.terrace < 2 && !this.lampsLit[this.terrace] && this.count >= this.diff.lampCost[this.terrace]) {
      const side = RAMPS[this.terrace].x > 0 ? 'right' : 'left';
      this.tip(`lampready${this.terrace}`, `Enough light. The ramp lamp is on the ${side}`);
    }
    this.tipWait -= dt;
    if (this.tipWait <= 0 && this.tips.length > 0) {
      const next = this.tips.shift();
      if (next) this.events.message(next, 3);
      this.tipWait = 3;
    }
  }

  private stepLamps(dt: number): void {
    for (let i = 0; i < RAMPS.length; i++) {
      if (this.lampsLit[i]) this.gateOpen[i] = Math.min(1, this.gateOpen[i] + dt / 0.8);
    }
    const t = this.terrace;
    if (t >= RAMPS.length || this.lampsLit[t]) return;
    const r = RAMPS[t];
    const fox = this.fox.pos;
    const near = Math.hypot(fox.x - r.x, fox.z - (r.z0 - 1.2)) < LAMP_REACH || Math.hypot(fox.x - LAMPS[t].x, fox.z - LAMPS[t].z) < LAMP_REACH;
    if (!near) return;
    const cost = this.diff.lampCost[t];
    if (this.count >= cost) {
      this.count -= cost;
      this.lampsLit[t] = true;
      this.lampFlash = 1;
      const lp = this.lanternPos();
      const to = v3(LAMPS[t].x, LAMPS[t].y + 2.9, LAMPS[t].z);
      for (let k = 0; k < cost; k++) this.sparks.push({ from: v3(lp.x, lp.y, lp.z), to, t: -k * 0.12 });
      this.pulse(LAMPS[t], 0xffd28a, 6);
      this.events.lamp(t);
      this.events.message(`The lamp is lit and the gate opens. ${cost} fireflies stay with it`);
    } else if (this.lampNag <= 0) {
      this.lampNag = 3;
      this.events.message(`The ramp lamp needs ${cost} fireflies. You have ${this.count}`);
    }
  }

  private stepBats(dt: number): void {
    const lp = this.lanternPos();
    const fox = this.fox.pos;
    const lit = !this.hooded && this.count > 0;
    for (const b of this.bats) {
      b.flap += dt * 18;
      b.cooldown = Math.max(0, b.cooldown - dt);
      const prev = b.pos;
      const active = b.terrace === this.terrace;
      if (b.state === 'roost') {
        b.angle += dt * 1.7;
        const want = v3(
          b.roost.x + Math.cos(b.angle) * 2.6,
          b.roost.y + 0.8 + Math.sin(b.angle * 2.3) * 0.6,
          b.roost.z + Math.sin(b.angle) * 2.6,
        );
        const k = clamp(dt * 3, 0, 1);
        b.pos = v3(lerp(prev.x, want.x, k), lerp(prev.y, want.y, k), lerp(prev.z, want.z, k));
        const d = Math.hypot(b.pos.x - lp.x, b.pos.z - lp.z);
        const homeD = Math.hypot(b.roost.x - fox.x, b.roost.z - fox.z);
        if (active && lit && b.cooldown <= 0 && !this.ended && d < this.lightR + 4 && homeD < BAT_LEASH) {
          b.state = 'chase';
          b.giveUp = 0;
          this.events.batChase();
          this.tip('bat', `A bat is after your light! ${this.hoodKey.charAt(0).toUpperCase()}${this.hoodKey.slice(1)} to hood the lantern`, true);
        }
      } else if (b.state === 'chase') {
        const speed = this.diff.batSpeed * (1 + 0.15 * this.dawn);
        const dx = lp.x - b.pos.x;
        const dy = lp.y + 0.2 - b.pos.y;
        const dz = lp.z - b.pos.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        const wob = Math.sin(b.flap * 0.23) * 1.4;
        const step = Math.min(d, speed * dt);
        b.pos = v3(b.pos.x + (dx / d) * step + (-dz / d) * wob * dt, b.pos.y + (dy / d) * step, b.pos.z + (dz / d) * step + (dx / d) * wob * dt);
        if (this.hooded) b.giveUp += dt;
        const homeD = Math.hypot(b.roost.x - fox.x, b.roost.z - fox.z);
        if (b.giveUp > 0.35 || !active || this.count === 0 || homeD > BAT_LEASH) {
          b.state = 'roost';
          b.cooldown = 2;
        } else if (d < 0.95) {
          this.count -= 1;
          this.steals++;
          this.stealFlash = 0.5;
          b.state = 'flee';
          b.t = 0;
          this.pulse(fox, 0xffb54d, 3);
          this.events.steal();
          this.events.message('A bat stole a firefly! Hood the lantern or outrun it');
        }
      } else {
        b.t += dt;
        const want = v3(b.roost.x, b.roost.y + 3, b.roost.z);
        const k = clamp(dt * 1.2, 0, 1);
        b.pos = v3(lerp(prev.x, want.x, k), lerp(prev.y, want.y, k), lerp(prev.z, want.z, k));
        if (b.t >= BAT_CARRY) {
          // the bat lets the firefly go near its tree, where it can be caught again
          const ty = TERRACES[b.terrace].y;
          const home = v3(b.roost.x + Math.cos(b.angle) * 3, ty + 1.2, b.roost.z + Math.sin(b.angle) * 3);
          this.fireflies.push({ home, pos: v3(b.pos.x, b.pos.y, b.pos.z), phase: b.flap, wait: 1.2, taken: false, value: 1 });
          b.state = 'roost';
          b.cooldown = BAT_COOLDOWN;
        }
      }
      b.heading = Math.atan2(b.pos.x - prev.x, b.pos.z - prev.z) || b.heading;
    }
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
      if (f.wait > 0 || this.hooded || this.ended) continue;
      const dx = f.pos.x - this.fox.pos.x;
      const dz = f.pos.z - this.fox.pos.z;
      const dy = f.pos.y - lp.y;
      if (dx * dx + dz * dz < reach * reach && Math.abs(dy) < 1.8) {
        f.taken = true;
        const before = this.count;
        this.count += f.value;
        this.caught += f.value;
        const golden = f.value > 1;
        if (golden) this.goldenCaught++;
        this.lightR += golden ? 3 : 1.2;
        this.pulse(this.fox.pos, golden ? 0xffd040 : 0xd8ff7a, golden ? 4.5 : 2.4);
        this.events.pickup(this.count, golden);
        if (before === 0 && this.caught === f.value) this.tip('first', 'Each firefly makes the lantern brighter and wider');
        if (this.terrace === 2 && before < this.diff.goal && this.count >= this.diff.goal) this.events.message('Enough light for the greenhouse. Go!');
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

    const active = this.diff.owls[this.terrace];
    const diving = this.owls.some((o) => o.state === 'dive');
    if (this.elapsed < START_GRACE) this.exposure = 0;
    else if (this.inShadow) this.exposure = Math.max(0, this.exposure - dt * 0.7);
    else if (!diving && this.invuln <= 0) this.exposure = Math.min(1, this.exposure + dt * this.exposureRate);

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
        // the owl leads the fox: it aims where the fox will be when the talons land,
        // and commits only in the last moment, so a straight run through moonlight is caught
        // and only shade or a late change of direction (a sprint sideways) escapes
        if (o.t < DIVE_COMMIT) {
          const left = (1 - o.t) * DIVE_SECONDS;
          o.target = v3(fox.pos.x + this.foxVel.x * left, fox.pos.y + 0.7, fox.pos.z + this.foxVel.z * left);
        }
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
          const near = Math.hypot(fox.pos.x - o.target.x, fox.pos.z - o.target.z) < STRIKE_RADIUS;
          this.climb(o);
          if (near && !this.inShadow && this.invuln <= 0) {
            this.strike();
            this.exposure = 0.25;
          } else {
            this.events.escaped();
            // a dodge in the open buys only a moment: the owls are still watching
            this.exposure = 0.6;
          }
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
    this.pulse(this.fox.pos, 0xff5040, 5);
    const lost = Math.ceil(this.count / 2);
    this.count -= lost;
    const fox = this.fox.pos;
    let placed = 0;
    for (let tries = 0; placed < lost && tries < lost * 20; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = 4 + Math.random() * 6;
      const x = fox.x + Math.cos(a) * d;
      const z = fox.z + Math.sin(a) * d;
      if (Math.abs(x) > HALF_WIDTH - 2 || z < TERRACES[0].z0 + 2 || z > TERRACES[2].z1 - 2 || this.world.blocked(x, z, 0.8)) continue;
      // land on flat ground of the terrace the point lies on (not a ramp or a wall face),
      // no more than one terrace step above or below the fox
      const h = heightAt(x, z);
      const ground = TERRACES[terraceOfHeight(h)].y;
      if (Math.abs(h - ground) > 0.01 || Math.abs(ground - fox.y) > 4.5) continue;
      if (RAMPS.some((_r, i) => onRamp(i, x, z))) continue;
      const lp = this.lanternPos();
      this.fireflies.push({ home: v3(x, ground + 0.9 + Math.random() * 0.8, z), pos: v3(lp.x, lp.y, lp.z), phase: Math.random() * 6, wait: 1.4, taken: false, value: 1 });
      placed++;
    }
    this.events.strike();
    if (this.strikes >= this.diff.strikes) this.finish(false, 'owls');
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
