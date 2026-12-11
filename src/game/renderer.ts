// A small painter's-algorithm 3D renderer drawn through Phaser Graphics.
// Layers, back to front: sky, ground and moon shadows, lantern pool (additive),
// sorted solid faces, glows (additive), low mist.
import Phaser from 'phaser';
import { MOON_DIR, PALETTE, SKY, VIEW_H, VIEW_W } from './config';
import { Camera, clamp, clipNear, dot, mixRGB, sub, toHex, v3, type RGB, type V3 } from './math3d';
import type { Face } from './meshes';
import { qualityLevel, reducedMotion } from './settings';
import { TERRACES, type World } from './world';

export interface Light {
  pos: V3;
  radius: number;
  intensity: number;
}

export interface Glow {
  pos: V3;
  size: number;
  color: number;
  alpha: number;
}

export interface Ring {
  pos: V3;
  radius: number;
  color: number;
  alpha: number;
}

/** A soft contact shadow on the ground under something alive. */
export interface Blob {
  pos: V3;
  radius: number;
  alpha: number;
}

export interface Frame {
  cam: Camera;
  dawn: number;
  time: number;
  light: Light | null;
  dynamic: Face[];
  glows: Glow[];
  rings: Ring[];
  blobs: Blob[];
}

interface Item {
  depth: number;
  xs: number[];
  ys: number[];
  color: number;
  alpha: number;
}

/** Draw distance per quality level (see settings.qualityLevel). */
const VIEW_DISTS = [54, 66, 78];
let VIEW_DIST = 78;
/** Mist banks drawn per quality level. */
const MIST_SHOWN = [6, 11, 16];
const POOL_STEPS = [6, 9, 12];
const GLOW_POOL = 150;
const MIST_COUNT = 16;

export function makeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('orchard-glow')) {
    const tex = scene.textures.createCanvas('orchard-glow', 64, 64);
    if (tex) {
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      tex.refresh();
    }
  }
  if (!scene.textures.exists('orchard-mist')) {
    const tex = scene.textures.createCanvas('orchard-mist', 256, 96);
    if (tex) {
      const ctx = tex.getContext();
      ctx.save();
      ctx.scale(1, 96 / 256);
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.2)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.restore();
      tex.refresh();
    }
  }
}

interface Star {
  dir: V3;
  size: number;
  twinkle: number;
}

interface Mist {
  pos: V3;
  drift: number;
  size: number;
}

export class Renderer {
  private sky: Phaser.GameObjects.Graphics;
  private ground: Phaser.GameObjects.Graphics;
  private pool: Phaser.GameObjects.Graphics;
  private solid: Phaser.GameObjects.Graphics;
  private glowImages: Phaser.GameObjects.Image[] = [];
  private mistImages: Phaser.GameObjects.Image[] = [];
  private stars: Star[] = [];
  private mists: Mist[] = [];
  private hills: number[] = [];

  constructor(
    private scene: Phaser.Scene,
    private world: World,
  ) {
    makeTextures(scene);
    this.sky = scene.add.graphics().setDepth(0);
    this.ground = scene.add.graphics().setDepth(1);
    this.pool = scene.add.graphics().setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
    this.solid = scene.add.graphics().setDepth(3);
    for (let i = 0; i < GLOW_POOL; i++) {
      this.glowImages.push(scene.add.image(0, 0, 'orchard-glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(4).setVisible(false));
    }
    for (let i = 0; i < MIST_COUNT; i++) {
      this.mistImages.push(scene.add.image(0, 0, 'orchard-mist').setDepth(5).setVisible(false));
      this.mists.push({ pos: v3(0, 0, 0), drift: 0.3 + Math.random() * 0.5, size: 10 + Math.random() * 10 });
    }
    for (let i = 0; i < 170; i++) {
      const az = Math.random() * Math.PI * 2;
      const el = 0.03 + Math.pow(Math.random(), 0.7) * 1.3;
      this.stars.push({ dir: v3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), size: 0.6 + Math.random() * 1.4, twinkle: Math.random() * 6 });
    }
    for (let i = 0; i < 72; i++) this.hills.push(0.02 + 0.05 * Math.abs(Math.sin(i * 0.37) + Math.sin(i * 0.91) * 0.6));
    this.placeMist(true, v3(0, 0, 0));
  }

  private placeMist(all: boolean, around: V3): void {
    for (const m of this.mists) {
      const far = Math.hypot(m.pos.x - around.x, m.pos.z - around.z) > 45;
      if (!all && !far) continue;
      const x = around.x + (Math.random() * 2 - 1) * 36;
      const z = around.z + (Math.random() * 2 - 1) * 36;
      const zz = clamp(z, TERRACES[0].z0, TERRACES[2].z1);
      m.pos = v3(x, 0, zz);
    }
  }

  private meteor = { t: -1, wait: 9, az: 0, el: 0.6, dir: 1 };

  render(f: Frame): void {
    VIEW_DIST = VIEW_DISTS[qualityLevel()];
    this.drawSky(f);
    this.drawGround(f);
    this.drawPool(f);
    this.drawSolids(f);
    this.drawGlows(f);
    this.drawMist(f);
  }

  private fogColor(dawn: number): RGB {
    return mixRGB(mixRGB(SKY.nightHorizon, SKY.valleyNight, 0.35), mixRGB(SKY.dawnHorizon, SKY.dawnTop, 0.45), dawn);
  }

  private drawSky(f: Frame): void {
    const g = this.sky;
    const cam = f.cam;
    g.clear();
    const hy = cam.horizonY();
    const top = toHex(mixRGB(SKY.nightTop, SKY.dawnTop, f.dawn));
    const hor = toHex(mixRGB(SKY.nightHorizon, SKY.dawnHorizon, f.dawn));
    const skyBottom = clamp(hy + 4, 0, VIEW_H);
    if (skyBottom > 0) {
      g.fillGradientStyle(top, top, hor, hor, 1);
      g.fillRect(0, 0, VIEW_W, skyBottom);
    }
    const valley = toHex(mixRGB(SKY.valleyNight, SKY.valleyDawn, f.dawn));
    g.fillStyle(valley, 1);
    g.fillRect(0, skyBottom, VIEW_W, VIEW_H - skyBottom);

    // stars fade out as the sky lightens
    const starAlpha = clamp(1 - f.dawn * 1.6, 0, 1);
    if (starAlpha > 0) {
      for (const s of this.stars) {
        const c = cam.dirToCam(s.dir);
        if (c.z <= 0.05) continue;
        const x = cam.screenX(c);
        const y = cam.screenY(c);
        if (x < -4 || x > VIEW_W + 4 || y < -4 || y > hy) continue;
        const tw = 0.55 + 0.45 * Math.sin(f.time * 1.7 + s.twinkle);
        g.fillStyle(0xe8eeff, starAlpha * tw);
        g.fillRect(x, y, s.size, s.size);
      }
    }
    // dawn: a warm glow swells on the horizon opposite the moon, and the sun's rim shows at the end
    if (f.dawn > 0.2) {
      const sunDir = v3(-MOON_DIR.x, 0.02 + Math.max(0, f.dawn - 0.85) * 0.25, -MOON_DIR.z);
      const sd = cam.dirToCam(sunDir);
      if (sd.z > 0.05) {
        const sx = cam.screenX(sd);
        const sy = cam.screenY(sd);
        const k = clamp((f.dawn - 0.2) / 0.8, 0, 1);
        for (let i = 5; i >= 1; i--) {
          g.fillStyle(0xffb070, 0.05 * k);
          g.fillCircle(sx, sy, 40 + i * 42 * (0.6 + k));
        }
        if (f.dawn > 0.85) {
          g.fillStyle(0xfff0c8, clamp((f.dawn - 0.85) * 8, 0, 1));
          g.fillCircle(sx, sy, 22);
        }
      }
    }
    // now and then a shooting star crosses the night sky (not with reduced motion)
    const mt = this.meteor;
    if (mt.t < 0) {
      mt.wait -= 1 / 60;
      if (mt.wait <= 0 && starAlpha > 0.5 && !reducedMotion()) {
        mt.t = 0;
        mt.az = cam.yaw + (Math.random() - 0.5) * 1.2;
        mt.el = 0.35 + Math.random() * 0.4;
        mt.dir = Math.random() < 0.5 ? -1 : 1;
      }
    } else {
      mt.t += 1 / 60;
      const e = mt.t / 0.7;
      if (e >= 1) {
        mt.t = -1;
        mt.wait = 10 + Math.random() * 14;
      } else {
        const head = this.skyDir(mt.az + mt.dir * e * 0.5, mt.el - e * 0.12);
        const tail = this.skyDir(mt.az + mt.dir * (e * 0.5 - 0.12), mt.el - e * 0.12 + 0.03);
        const a = cam.dirToCam(head);
        const b = cam.dirToCam(tail);
        if (a.z > 0.05 && b.z > 0.05) {
          g.lineStyle(2, 0xf0f4ff, starAlpha * Math.sin(e * Math.PI));
          g.lineBetween(cam.screenX(b), cam.screenY(b), cam.screenX(a), cam.screenY(a));
        }
      }
    }
    // the moon
    const m = cam.dirToCam(MOON_DIR);
    if (m.z > 0.05) {
      const x = cam.screenX(m);
      const y = cam.screenY(m);
      const moonAlpha = clamp(1 - f.dawn * 0.7, 0.25, 1);
      for (let i = 6; i >= 1; i--) {
        g.fillStyle(0xbfd0ff, 0.035 * moonAlpha);
        g.fillCircle(x, y, 26 + i * 16);
      }
      g.fillStyle(0xf4f1e4, moonAlpha);
      g.fillCircle(x, y, 26);
      g.fillStyle(0xd9d4c4, moonAlpha);
      g.fillCircle(x - 7, y - 5, 6);
      g.fillCircle(x + 8, y + 7, 4);
    }
    // a ring of far hills on the horizon
    const hill = toHex(mixRGB(mixRGB(SKY.valleyNight, SKY.nightHorizon, 0.35), mixRGB(SKY.valleyDawn, SKY.dawnTop, 0.3), f.dawn));
    g.fillStyle(hill, 1);
    const n = this.hills.length;
    let started = false;
    let lastX = 0;
    for (let i = 0; i <= n; i++) {
      const az = (i / n) * Math.PI * 2;
      const el = this.hills[i % n];
      const d = cam.dirToCam(v3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)));
      if (d.z <= 0.08) {
        if (started) {
          g.lineTo(lastX, skyBottom + 2);
          g.closePath();
          g.fillPath();
          started = false;
        }
        continue;
      }
      const x = cam.screenX(d);
      const y = cam.screenY(d);
      if (!started) {
        g.beginPath();
        g.moveTo(x, skyBottom + 2);
        g.lineTo(x, y);
        started = true;
      } else g.lineTo(x, y);
      lastX = x;
    }
    if (started) {
      g.lineTo(lastX, skyBottom + 2);
      g.closePath();
      g.fillPath();
    }
  }

  private skyDir(az: number, el: number): V3 {
    return v3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  }

  /** Light a point: moonlight from above, warm lantern falloff, fog by depth. */
  private shade(color: RGB, n: V3, c: V3, depth: number, f: Frame, lanternScale = 1, grain = 1): number {
    const amb = mixRGB(SKY.nightAmbient, SKY.dawnAmbient, f.dawn);
    const moon = (0.42 + Math.max(0, dot(n, MOON_DIR)) * 0.55) * grain;
    let r = color.r * amb.r * moon;
    let g = color.g * amb.g * moon;
    let b = color.b * amb.b * moon;
    if (f.light) {
      const L = f.light;
      const dx = L.pos.x - c.x;
      const dy = L.pos.y - c.y;
      const dz = L.pos.z - c.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < L.radius) {
        const fall = Math.pow(1 - d / L.radius, 1.5) * L.intensity * (1 - f.dawn * 0.6);
        const facing = d > 0.01 ? Math.max(0.3, (n.x * dx + n.y * dy + n.z * dz) / d) : 1;
        const k = fall * facing * 1.9 * lanternScale;
        r += color.r * SKY.lantern.r * k;
        g += color.g * SKY.lantern.g * k;
        b += color.b * SKY.lantern.b * k;
      }
    }
    const fog = clamp((depth - 22) / 60, 0, 0.88);
    const fc = this.fogColor(f.dawn);
    return toHex({ r: r + (fc.r - r) * fog, g: g + (fc.g - g) * fog, b: b + (fc.b - b) * fog });
  }

  /** Project a world polygon; returns false when it is off screen. */
  private project(pts: V3[], cam: Camera, xs: number[], ys: number[]): number {
    const camPts: V3[] = [];
    let anyIn = false;
    for (const p of pts) {
      const c = cam.toCam(p);
      if (c.z >= cam.near) anyIn = true;
      camPts.push(c);
    }
    if (!anyIn) return -1;
    const clipped = clipNear(camPts, cam.near);
    if (clipped.length < 3) return -1;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let depth = 0;
    for (const c of clipped) {
      const x = cam.screenX(c);
      const y = cam.screenY(c);
      xs.push(x);
      ys.push(y);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      depth += c.z;
    }
    if (maxX < 0 || minX > VIEW_W || maxY < 0 || minY > VIEW_H) return -1;
    return depth / clipped.length;
  }

  private fill(g: Phaser.GameObjects.Graphics, xs: number[], ys: number[], color: number, alpha: number): void {
    g.fillStyle(color, alpha);
    g.beginPath();
    g.moveTo(xs[0], ys[0]);
    for (let i = 1; i < xs.length; i++) g.lineTo(xs[i], ys[i]);
    g.closePath();
    g.fillPath();
  }

  private inRange(cam: Camera, x: number, z: number, r: number): boolean {
    const dx = x - cam.pos.x;
    const dz = z - cam.pos.z;
    if (dx * dx + dz * dz > (VIEW_DIST + r) * (VIEW_DIST + r)) return false;
    // behind the camera
    return dx * cam.fx + dz * cam.fz > -r - 3;
  }

  private drawGround(f: Frame): void {
    const g = this.ground;
    const cam = f.cam;
    g.clear();
    const order = TERRACES.map((t) => {
      const z = clamp(cam.pos.z, t.z0, t.z1);
      return { t, d: Math.abs(cam.pos.z - z) * 10 + Math.abs(cam.pos.y - t.y) * 0.01 };
    }).sort((a, b) => b.d - a.d);
    const up = v3(0, 1, 0);
    const shadowAlpha = 0.55 - f.dawn * 0.25;
    const shadowColor = toHex(mixRGB(SKY.valleyNight, SKY.valleyDawn, f.dawn * 0.4));
    for (const { t } of order) {
      for (const tile of this.world.tiles[t.index]) {
        const cx = (tile.x0 + tile.x1) / 2;
        const cz = (tile.z0 + tile.z1) / 2;
        if (!this.inRange(cam, cx, cz, 3)) continue;
        const xs: number[] = [];
        const ys: number[] = [];
        const depth = this.project([v3(tile.x0, t.y, tile.z0), v3(tile.x1, t.y, tile.z0), v3(tile.x1, t.y, tile.z1), v3(tile.x0, t.y, tile.z1)], cam, xs, ys);
        if (depth < 0) continue;
        this.fill(g, xs, ys, this.shade(tile.color, up, v3(cx, t.y, cz), depth, f, 0.3, grainAt(cx, t.y, cz)), 1);
      }
      for (const s of this.world.shadows) {
        if (s.terrace !== t.index) continue;
        if (!this.inRange(cam, (s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2, Math.max(s.maxX - s.minX, s.maxZ - s.minZ))) continue;
        const xs: number[] = [];
        const ys: number[] = [];
        const lifted = s.pts.map((p) => v3(p.x, p.y + 0.02, p.z));
        const depth = this.project(lifted, cam, xs, ys);
        if (depth < 0) continue;
        const fade = 1 - clamp((depth - 30) / 60, 0, 0.8);
        this.fill(g, xs, ys, shadowColor, shadowAlpha * fade);
      }
    }
    // contact shadows: soft dark pools under the fox, owls and bats, two rings for a soft edge
    for (const b of f.blobs) {
      if (!this.inRange(cam, b.pos.x, b.pos.z, b.radius)) continue;
      this.ring(g, cam, b.pos, b.radius, 0x02030a, b.alpha * 0.5, 14);
      this.ring(g, cam, b.pos, b.radius * 0.62, 0x02030a, b.alpha * 0.6, 12);
    }
  }

  private drawPool(f: Frame): void {
    const g = this.pool;
    const cam = f.cam;
    g.clear();
    if (f.light) {
      const L = f.light;
      const steps = POOL_STEPS[qualityLevel()];
      const base = L.pos.y - 1.1;
      const warm = toHex(mixRGB(SKY.lantern, PALETTE.flame, 0.3));
      for (let s = steps; s >= 1; s--) {
        const r = (L.radius * 0.85 * s) / steps;
        this.ring(g, cam, v3(L.pos.x, base + 0.05, L.pos.z), r, warm, 0.042 * L.intensity * (1 - f.dawn * 0.7), 24);
      }
    }
    for (const r of f.rings) this.outline(g, cam, r.pos, r.radius, r.color, r.alpha, 28);
  }

  /** An expanding ring of light: a soft wide stroke under a thin bright one, never a filled disc. */
  private outline(g: Phaser.GameObjects.Graphics, cam: Camera, c: V3, r: number, color: number, alpha: number, sides: number): void {
    const pts: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push(v3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r));
    }
    const xs: number[] = [];
    const ys: number[] = [];
    const depth = this.project(pts, cam, xs, ys);
    if (depth < 0) return;
    // nearer rings get a thicker line, as a ribbon of light on the ground would
    const w = clamp(60 / Math.max(depth, 3), 2, 9);
    const path = () => {
      g.beginPath();
      g.moveTo(xs[0], ys[0]);
      for (let i = 1; i < xs.length; i++) g.lineTo(xs[i], ys[i]);
      g.closePath();
      g.strokePath();
    };
    g.lineStyle(w * 2.6, color, alpha * 0.22);
    path();
    g.lineStyle(w, color, alpha);
    path();
  }

  private ring(g: Phaser.GameObjects.Graphics, cam: Camera, c: V3, r: number, color: number, alpha: number, sides: number): void {
    const pts: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push(v3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r));
    }
    const xs: number[] = [];
    const ys: number[] = [];
    if (this.project(pts, cam, xs, ys) < 0) return;
    this.fill(g, xs, ys, color, alpha);
  }

  private drawSolids(f: Frame): void {
    const g = this.solid;
    const cam = f.cam;
    g.clear();
    const items: Item[] = [];
    const windAmp = reducedMotion() ? 0.03 : 0.11 + 0.05 * Math.sin(f.time * 0.21);
    const consider = (face: Face, still: boolean) => {
      const toCam = sub(cam.pos, face.c);
      let n = face.n;
      if (dot(n, toCam) <= 0) {
        if (!face.twoSided) return;
        n = v3(-n.x, -n.y, -n.z);
      }
      const xs: number[] = [];
      const ys: number[] = [];
      let verts = face.v;
      if (face.sway !== undefined && windAmp > 0) {
        // wind: gusts roll up the hill, so neighbouring trees lean a moment apart
        const ph = f.time * 1.3 + face.sway;
        const dx = (Math.sin(ph) + 0.4 * Math.sin(ph * 2.3 + 1)) * windAmp;
        const dz = Math.cos(ph * 0.8) * windAmp * 0.5;
        verts = face.v.map((p) => v3(p.x + dx, p.y, p.z + dz));
      }
      const depth = this.project(verts, cam, xs, ys);
      if (depth < 0) return;
      const color = face.emissive ? toHex(face.color) : this.shade(face.color, n, face.c, depth, f, 1, still ? grainAt(face.c.x, face.c.y, face.c.z) : 1);
      items.push({ depth, xs, ys, color, alpha: face.alpha });
    };
    for (const p of this.world.props) {
      if (!this.inRange(cam, p.center.x, p.center.z, p.radius)) continue;
      for (const face of p.faces) consider(face, true);
    }
    for (const face of f.dynamic) consider(face, false);
    items.sort((a, b) => b.depth - a.depth);
    for (const it of items) this.fill(g, it.xs, it.ys, it.color, it.alpha);
  }

  private drawGlows(f: Frame): void {
    const cam = f.cam;
    let used = 0;
    for (const gl of f.glows) {
      if (used >= this.glowImages.length) break;
      const c = cam.toCam(gl.pos);
      if (c.z < 0.3 || c.z > VIEW_DIST) continue;
      const x = cam.screenX(c);
      const y = cam.screenY(c);
      const px = (gl.size * cam.focal) / c.z;
      if (x < -px || x > VIEW_W + px || y < -px || y > VIEW_H + px) continue;
      const img = this.glowImages[used++];
      const fade = 1 - clamp((c.z - 35) / 45, 0, 1);
      img.setPosition(x, y).setScale(Math.max(px / 32, 0.08)).setTint(gl.color).setAlpha(gl.alpha * fade).setVisible(true);
    }
    for (let i = used; i < this.glowImages.length; i++) this.glowImages[i].setVisible(false);
  }

  private drawMist(f: Frame): void {
    const cam = f.cam;
    this.placeMist(false, cam.pos);
    const tint = toHex(mixRGB(rgbMist(), SKY.dawnHorizon, f.dawn * 0.6));
    const shown = MIST_SHOWN[qualityLevel()];
    for (let i = 0; i < this.mists.length; i++) {
      const m = this.mists[i];
      const img = this.mistImages[i];
      if (i >= shown) {
        img.setVisible(false);
        continue;
      }
      m.pos.x += Math.sin(f.time * 0.1 + i) * 0.01 + m.drift * 0.004;
      const y = groundY(m.pos.z) + 0.6;
      const c = cam.toCam(v3(m.pos.x, y, m.pos.z));
      if (c.z < 2) {
        img.setVisible(false);
        continue;
      }
      const w = (m.size * cam.focal) / c.z;
      const x = cam.screenX(c);
      const sy = cam.screenY(c);
      if (x < -w || x > VIEW_W + w) {
        img.setVisible(false);
        continue;
      }
      const near = clamp((c.z - 2) / 6, 0, 1);
      img.setPosition(x, sy).setScale(w / 256, (w / 256) * 0.9).setTint(tint).setAlpha(0.2 * near).setVisible(true);
    }
  }

  destroy(): void {
    this.sky.destroy();
    this.ground.destroy();
    this.pool.destroy();
    this.solid.destroy();
    for (const i of this.glowImages) i.destroy();
    for (const i of this.mistImages) i.destroy();
  }
}

/**
 * Surface grain: a fixed, position-hashed brightness for each static face, so bark, leaves,
 * stones and turf read as mottled material rather than flat colour.
 */
function grainAt(x: number, y: number, z: number): number {
  const h = Math.sin(x * 12.9898 + y * 4.1414 + z * 78.233) * 43758.5453;
  return 0.86 + (h - Math.floor(h)) * 0.28;
}

function rgbMist(): RGB {
  return { r: 0.62, g: 0.68, b: 0.86 };
}

function groundY(z: number): number {
  for (const t of TERRACES) if (z < t.z1) return t.y;
  return TERRACES[TERRACES.length - 1].y;
}
