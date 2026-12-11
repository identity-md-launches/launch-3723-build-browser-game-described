// Every sound is synthesised with the Web Audio context that Phaser's sound manager owns.
import Phaser from 'phaser';

export class OrchardAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ambience: AudioScheduledSourceNode[] = [];
  private ambienceGain: GainNode | null = null;
  private cricketTimer = 0;
  private hootTimer = 6;

  constructor(scene: Phaser.Scene) {
    const sm = scene.sound;
    if (sm instanceof Phaser.Sound.WebAudioSoundManager) {
      this.ctx = sm.context;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Wind: looping filtered noise whose loudness drifts slowly. */
  startAmbience(level = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.ambienceGain) return;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(level, ctx.currentTime + 2);
    out.connect(this.master);
    this.ambienceGain = out;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 300;
    bp.Q.value = 0.6;
    const gust = ctx.createGain();
    gust.gain.value = 0.06;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.04;
    lfo.connect(lfoAmt);
    lfoAmt.connect(gust.gain);
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.05;
    const sweepAmt = ctx.createGain();
    sweepAmt.gain.value = 160;
    sweep.connect(sweepAmt);
    sweepAmt.connect(bp.frequency);
    src.connect(lp);
    lp.connect(bp);
    bp.connect(gust);
    gust.connect(out);
    src.start();
    lfo.start();
    sweep.start();
    this.ambience = [src, lfo, sweep];
  }

  stopAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambienceGain) return;
    const g = this.ambienceGain;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    const nodes = this.ambience;
    this.ambience = [];
    this.ambienceGain = null;
    for (const n of nodes) n.stop(ctx.currentTime + 0.7);
  }

  /** Crickets chirp at random; the odd distant hoot. Call once a frame. */
  tick(dt: number, dawn: number): void {
    if (!this.ready) return;
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0) {
      this.cricketTimer = 0.25 + Math.random() * 0.9 + dawn * 1.5;
      this.chirp();
    }
    this.hootTimer -= dt;
    if (this.hootTimer <= 0) {
      this.hootTimer = 9 + Math.random() * 10;
      this.hoot(0.05);
    }
  }

  private env(t: number, peak: number, attack: number, decay: number): GainNode | null {
    if (!this.ctx || !this.master) return null;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  private chirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);
    const freq = 4200 + Math.random() * 900;
    const now = ctx.currentTime;
    const pulses = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const g = this.env(t, 0.018, 0.006, 0.03);
      if (!g) return;
      osc.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + 0.05);
    }
  }

  hoot(level = 0.09): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.ready) return;
    const now = ctx.currentTime;
    for (const [d, f] of [[0, 410], [0.5, 380], [0.75, 395]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + d);
      osc.frequency.linearRampToValueAtTime(f * 0.92, now + d + 0.3);
      const g = this.env(now + d, level, 0.05, 0.32);
      if (!g) return;
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + d);
      osc.stop(now + d + 0.45);
    }
  }

  /** A firefly joins the lantern: a soft bell that rises with the count. */
  pickup(count: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.ready) return;
    const now = ctx.currentTime;
    const base = 660 * Math.pow(2, (count % 8) / 12);
    for (const [mul, lvl] of [[1, 0.09], [2.01, 0.03], [3, 0.015]]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = base * mul;
      const g = this.env(now, lvl, 0.005, 0.6);
      if (!g) return;
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.7);
    }
  }

  /** An owl folds its wings and dives. */
  screech(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || !this.ready) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(1300, now + 0.7);
    const g = this.env(now, 0.22, 0.04, 0.75);
    if (!g) return;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.9);
  }

  strike(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || !this.ready) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.35);
    const g = this.env(now, 0.35, 0.005, 0.4);
    if (!g) return;
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1500;
    const ng = this.env(now, 0.12, 0.005, 0.25);
    if (!ng) return;
    src.connect(hp);
    hp.connect(ng);
    ng.connect(this.master);
    src.start(now);
    src.stop(now + 0.3);
  }

  /** A short rising chord, or a falling one. */
  fanfare(won: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.ready) return;
    const now = ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      const t = now + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = won ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = this.env(t, 0.12, 0.02, won ? 1.4 : 0.9);
      if (!g || !this.master) return;
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.6);
    });
  }
  private tone(type: OscillatorType, f0: number, f1: number, at: number, peak: number, attack: number, decay: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, at);
    osc.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
    const g = this.env(at, peak, attack, decay);
    if (!g) return;
    osc.connect(g);
    g.connect(this.master);
    osc.start(at);
    osc.stop(at + attack + decay + 0.05);
  }

  /** A golden firefly: a bright three-note chord on top of the bell. */
  golden(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready) return;
    const now = ctx.currentTime;
    [880, 1108.7, 1318.5].forEach((f, i) => this.tone('sine', f, f, now + i * 0.06, 0.07, 0.005, 0.9));
  }

  /** The lantern hood: a soft brass click, low when shutting, higher when opening. */
  hood(closed: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready) return;
    const now = ctx.currentTime;
    this.tone('triangle', closed ? 520 : 760, closed ? 300 : 980, now, 0.09, 0.003, 0.12);
    this.tone('sine', closed ? 180 : 260, closed ? 120 : 320, now, 0.06, 0.01, 0.25);
  }

  /** A bat starts its chase: quick high chitters. */
  batChase(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) this.tone('square', 3800 - i * 200, 2600, now + i * 0.07, 0.025, 0.002, 0.04);
  }

  /** A bat snatches a firefly: a falling bell and a flutter. */
  steal(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || !this.ready) return;
    const now = ctx.currentTime;
    this.tone('sine', 990, 440, now, 0.1, 0.005, 0.45);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2;
    bp.frequency.value = 900;
    const g = this.env(now, 0.08, 0.01, 0.3);
    if (!g) return;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.4);
  }

  /** A ramp lamp lights: a warm rising arpeggio and a low thud as the gate sinks. */
  lamp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready) return;
    const now = ctx.currentTime;
    [392, 493.9, 587.3, 784].forEach((f, i) => this.tone('sine', f, f, now + i * 0.09, 0.09, 0.01, 1.1));
    this.tone('triangle', 110, 55, now + 0.35, 0.18, 0.01, 0.5);
  }

  /** A paw on grass: a short, soft brush of filtered noise. Sprinting steps are crisper. */
  step(sprint: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || !this.ready) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (sprint ? 2400 : 1500) + Math.random() * 600;
    bp.Q.value = 0.9;
    const g = this.env(now, sprint ? 0.05 : 0.03, 0.004, sprint ? 0.07 : 0.1);
    if (!g) return;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 1.5);
    src.stop(now + 0.2);
  }

  /** Wings beat past: a low swell of noise sweeping down, for an owl that pulls up or strikes. */
  whoosh(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || !this.ready) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, now);
    lp.frequency.exponentialRampToValueAtTime(260, now + 0.5);
    const g = this.env(now, 0.12, 0.08, 0.45);
    if (!g) return;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random());
    src.stop(now + 0.65);
  }
}
