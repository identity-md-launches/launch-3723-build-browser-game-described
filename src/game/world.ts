// The hillside: three terraces, ramps, apple trees, stone walls, a water tower,
// the greenhouse, and the moon shadows they cast. Built once from a fixed seed.
import { PALETTE, SHADOW_DIR, SHADOW_LEN } from './config';
import { apple, box, canopy, cone, face, prism, type Face } from './meshes';
import { clipHalf, makeRng, mixRGB, v3, type RGB, type V3 } from './math3d';

export interface Terrace {
  index: number;
  y: number;
  z0: number;
  z1: number;
}

export interface Ramp {
  x: number;
  halfW: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
}

export interface Tile {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  color: RGB;
}

/** A group of faces with a bounding sphere, culled as one. */
export interface Prop {
  center: V3;
  radius: number;
  faces: Face[];
}

export interface Shadow {
  terrace: number;
  pts: V3[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Circle {
  x: number;
  z: number;
  r: number;
}

interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  r: number;
}

export const HALF_WIDTH = 30;
export const TERRACES: Terrace[] = [
  { index: 0, y: 0, z0: -12, z1: 56 },
  { index: 1, y: 4, z0: 56, z1: 116 },
  { index: 2, y: 8, z0: 116, z1: 178 },
];
export const RAMPS: Ramp[] = [
  { x: 18, halfW: 2.8, z0: 45, z1: 56, y0: 0, y1: 4 },
  { x: -16, halfW: 2.8, z0: 105, z1: 116, y0: 4, y1: 8 },
];
export const START = v3(0, 0, -6);
export const GREENHOUSE = { x: 0, z0: 160, z1: 171, halfW: 5.5, y: 8 };
/** Stand here, in front of the greenhouse door, to win. */
export const DOOR = v3(0, 8, 158.6);
export const WATER_TOWER = v3(7, 4, 82);
/** A lamp post beside the foot of each ramp. Lighting it opens the gate across the ramp. */
export const LAMPS: V3[] = RAMPS.map((r) => v3(r.x + r.halfW + 0.8, r.y0, r.z0 - 0.7));
/** Stand within this distance of the ramp foot to light the lamp. */
export const LAMP_REACH = 3.6;

/** True when (x, z) is on the slope of ramp i or just above its gate. */
export function onRamp(i: number, x: number, z: number): boolean {
  const r = RAMPS[i];
  return Math.abs(x - r.x) <= r.halfW + 0.2 && z >= r.z0 - 0.3 && z <= r.z1;
}

export function heightAt(x: number, z: number): number {
  for (const r of RAMPS) {
    if (Math.abs(x - r.x) <= r.halfW && z >= r.z0 && z <= r.z1) {
      return r.y0 + ((z - r.z0) / (r.z1 - r.z0)) * (r.y1 - r.y0);
    }
  }
  for (const t of TERRACES) if (z < t.z1) return t.y;
  return TERRACES[TERRACES.length - 1].y;
}

export function terraceOfHeight(y: number): number {
  return y < 2 ? 0 : y < 6 ? 1 : 2;
}

export class World {
  tiles: Tile[][] = [];
  props: Prop[] = [];
  shadows: Shadow[] = [];
  /** Candidate firefly homes per terrace: open and shaded ground alike. */
  fireflyHomes: V3[][] = [[], [], []];
  /** Golden firefly homes per terrace: well out in open moonlight. */
  goldenHomes: V3[][] = [[], [], []];
  /** Tree tops where bats hang, per terrace, spread along the terrace. */
  batRoosts: V3[][] = [[], [], []];
  private treeTops: V3[][] = [[], [], []];
  private circles: Circle[] = [];
  private segments: Segment[] = [];
  private rng = makeRng(20261211);

  constructor() {
    this.buildGround();
    this.buildRetainingWalls();
    this.buildTrees();
    this.buildStoneWalls();
    this.buildWaterTower();
    this.buildGreenhouse();
    this.buildLamps();
    this.buildFireflyHomes();
    this.buildGoldenHomes();
    this.buildRoosts();
  }

  private buildLamps(): void {
    for (const p of LAMPS) {
      const faces: Face[] = [];
      faces.push(...prism(p.x, p.z, p.y, p.y + 2.6, 0.09, 4, PALETTE.stoneDark));
      faces.push(...box(v3(p.x - 0.28, p.y + 2.6, p.z - 0.28), v3(p.x + 0.28, p.y + 2.66, p.z + 0.28), PALETTE.brass));
      faces.push(...cone(p.x, p.z, p.y + 3.2, p.y + 3.5, 0.34, 4, PALETTE.brass));
      this.addProp(faces, v3(p.x, p.y + 1.6, p.z), 3);
      this.circles.push({ x: p.x, z: p.z, r: 0.2 });
    }
  }

  private buildGoldenHomes(): void {
    for (const t of TERRACES) {
      let tries = 0;
      const list = this.goldenHomes[t.index];
      while (list.length < 2 && tries < 800) {
        tries++;
        const x = (this.rng() * 2 - 1) * (HALF_WIDTH - 5);
        const z = t.z0 + 8 + this.rng() * (t.z1 - t.z0 - 16);
        if (t.index === 0 && z < 16) continue;
        if (this.blocked(x, z, 1.5) || Math.abs(heightAt(x, z) - t.y) > 0.01) continue;
        // out in the open: no shade within 3.5 m all around
        let open = !this.inShadow(x, z, t.index);
        for (let a = 0; a < 8 && open; a++) {
          const ang = (a / 8) * Math.PI * 2;
          if (this.inShadow(x + Math.cos(ang) * 3.5, z + Math.sin(ang) * 3.5, t.index)) open = false;
        }
        if (!open) continue;
        if (list.some((o) => Math.hypot(o.x - x, o.z - z) < 18)) continue;
        list.push(v3(x, t.y + 1.2, z));
      }
    }
  }

  private buildRoosts(): void {
    for (let t = 0; t < 3; t++) {
      const tops = this.treeTops[t].filter((p) => (t > 0 || p.z > 18) && Math.abs(p.x) < 24).sort((a, b) => a.z - b.z);
      const want = 4;
      for (let i = 0; i < want && tops.length > 0; i++) {
        // spread along the terrace, alternating sides
        const k = Math.min(tops.length - 1, Math.floor(((i + 0.5) / want) * tops.length));
        this.batRoosts[t].push(tops[k]);
      }
      if (this.batRoosts[t].length === 0) this.batRoosts[t].push(v3(0, TERRACES[t].y + 4, (TERRACES[t].z0 + TERRACES[t].z1) / 2));
    }
  }

  private buildGround(): void {
    const step = 3;
    for (const t of TERRACES) {
      const list: Tile[] = [];
      for (let z = t.z0; z < t.z1 - 0.01; z += step) {
        for (let x = -HALF_WIDTH; x < HALF_WIDTH - 0.01; x += step) {
          const z1 = Math.min(z + step, t.z1);
          const cx = x + step / 2;
          const cz = (z + z1) / 2;
          const n = Math.sin(cx * 0.21 + cz * 0.13) + Math.sin(cx * 0.07 - cz * 0.19) + (this.rng() - 0.5) * 0.9;
          let color = n > 0.7 ? PALETTE.grassPale : n < -0.6 ? PALETTE.grassDark : PALETTE.grass;
          // a worn footpath winding up the middle of each terrace
          const pathX = Math.sin(cz * 0.08) * 6;
          if (Math.abs(cx - pathX) < 1.6) color = mixRGB(color, PALETTE.path, 0.75);
          list.push({ x0: x, z0: z, x1: x + step, z1, color });
        }
      }
      this.tiles.push(list);
    }
  }

  private addProp(faces: Face[], center: V3, radius: number): void {
    this.props.push({ faces, center, radius });
  }

  private addShadow(terrace: number, pts: V3[]): void {
    const t = TERRACES[terrace];
    let poly = pts;
    poly = clipHalf(poly, 1, 0, HALF_WIDTH);
    poly = clipHalf(poly, -1, 0, HALF_WIDTH);
    poly = clipHalf(poly, 0, 1, t.z1);
    poly = clipHalf(poly, 0, -1, -t.z0);
    if (poly.length < 3) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of poly) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    this.shadows.push({ terrace, pts: poly.map((p) => v3(p.x, t.y, p.z)), minX, maxX, minZ, maxZ });
  }

  /** Convex capsule from a to b on the ground. */
  private capsuleShadow(terrace: number, ax: number, az: number, bx: number, bz: number, r: number): void {
    const dx = bx - ax;
    const dz = bz - az;
    const base = Math.atan2(dz, dx);
    const pts: V3[] = [];
    const seg = 7;
    for (let i = 0; i <= seg; i++) {
      const a = base - Math.PI / 2 + (i / seg) * Math.PI;
      pts.push(v3(bx + Math.cos(a) * r, 0, bz + Math.sin(a) * r));
    }
    for (let i = 0; i <= seg; i++) {
      const a = base + Math.PI / 2 + (i / seg) * Math.PI;
      pts.push(v3(ax + Math.cos(a) * r, 0, az + Math.sin(a) * r));
    }
    this.addShadow(terrace, pts);
  }

  /** Shadow of a wall from a to b of height h: a parallelogram pushed along the moon. */
  private wallShadow(terrace: number, ax: number, az: number, bx: number, bz: number, h: number): void {
    const ox = SHADOW_DIR.x * h * SHADOW_LEN;
    const oz = SHADOW_DIR.z * h * SHADOW_LEN;
    const quad = [v3(ax, 0, az), v3(bx, 0, bz), v3(bx + ox, 0, bz + oz), v3(ax + ox, 0, az + oz)];
    // keep a consistent winding for the convex test
    const area = (quad[1].x - quad[0].x) * (quad[2].z - quad[0].z) - (quad[1].z - quad[0].z) * (quad[2].x - quad[0].x);
    this.addShadow(terrace, area < 0 ? quad.reverse() : quad);
  }

  private buildRetainingWalls(): void {
    for (let i = 0; i < RAMPS.length; i++) {
      const ramp = RAMPS[i];
      const lower = TERRACES[i];
      const upper = TERRACES[i + 1];
      const z = lower.z1;
      const h = upper.y - lower.y;
      const behind = v3(0, lower.y + h / 2, z + 5);
      const panels: Array<[number, number]> = [];
      const step = 4;
      const gap0 = ramp.x - ramp.halfW;
      const gap1 = ramp.x + ramp.halfW;
      for (let x = -HALF_WIDTH; x < HALF_WIDTH - 0.01; x += step) {
        const a = x;
        const b = Math.min(x + step, HALF_WIDTH);
        if (b <= gap0 || a >= gap1) panels.push([a, b]);
        else {
          if (a < gap0) panels.push([a, gap0]);
          if (b > gap1) panels.push([gap1, b]);
        }
      }
      for (const [a, b] of panels) {
        const k = this.rng();
        const color = mixRGB(PALETTE.stone, PALETTE.stoneDark, k * 0.7);
        const faces = [
          face([v3(a, lower.y, z), v3(b, lower.y, z), v3(b, upper.y, z), v3(a, upper.y, z)], color, behind),
          // coping stones along the top edge
          face([v3(a, upper.y + 0.25, z - 0.3), v3(b, upper.y + 0.25, z - 0.3), v3(b, upper.y + 0.25, z + 0.4), v3(a, upper.y + 0.25, z + 0.4)], PALETTE.stoneDark, v3((a + b) / 2, upper.y, z)),
          face([v3(a, upper.y, z - 0.3), v3(b, upper.y, z - 0.3), v3(b, upper.y + 0.25, z - 0.3), v3(a, upper.y + 0.25, z - 0.3)], PALETTE.stone, v3((a + b) / 2, upper.y, z + 1)),
        ];
        this.addProp(faces, v3((a + b) / 2, lower.y + h / 2, z), Math.max(b - a, h));
      }
      // the ramp: a sloped path with stone sides
      const rx0 = ramp.x - ramp.halfW;
      const rx1 = ramp.x + ramp.halfW;
      const under = v3(ramp.x, ramp.y0 - 3, (ramp.z0 + ramp.z1) / 2);
      const rampFaces: Face[] = [];
      const slices = 4;
      for (let s = 0; s < slices; s++) {
        const za = ramp.z0 + ((ramp.z1 - ramp.z0) * s) / slices;
        const zb = ramp.z0 + ((ramp.z1 - ramp.z0) * (s + 1)) / slices;
        const ya = heightAt(ramp.x, za);
        const yb = heightAt(ramp.x, zb);
        rampFaces.push(face([v3(rx0, ya, za), v3(rx1, ya, za), v3(rx1, yb, zb), v3(rx0, yb, zb)], s % 2 ? PALETTE.path : mixRGB(PALETTE.path, PALETTE.stone, 0.4), under));
      }
      for (const sx of [rx0, rx1]) {
        rampFaces.push(face([v3(sx, ramp.y0, ramp.z0), v3(sx, ramp.y0, ramp.z1), v3(sx, ramp.y1, ramp.z1)], PALETTE.stoneDark, v3(ramp.x, ramp.y0, ramp.z1 - 1)));
      }
      this.addProp(rampFaces, v3(ramp.x, (ramp.y0 + ramp.y1) / 2, (ramp.z0 + ramp.z1) / 2), 7);
      // collision: the wall line, except the ramp gap; ramp sides
      this.segments.push({ ax: -HALF_WIDTH, az: z, bx: rx0, bz: z, r: 0.05 });
      this.segments.push({ ax: rx1, az: z, bx: HALF_WIDTH, bz: z, r: 0.05 });
      // shade under the wall on the lower terrace (moon is uphill)
      this.wallShadow(i, -HALF_WIDTH, z, HALF_WIDTH, z, h);
    }
  }

  private freeSpot(x: number, z: number, terrace: number): boolean {
    if (terrace === 0 && Math.abs(x - START.x) < 9 && z < 14) return false;
    for (const r of RAMPS) {
      if (Math.abs(x - r.x) < r.halfW + 3.5 && z > r.z0 - 5 && z < r.z1 + 4) return false;
    }
    if (terrace === 1 && Math.hypot(x - WATER_TOWER.x, z - WATER_TOWER.z) < 6) return false;
    if (terrace === 2 && Math.abs(x) < GREENHOUSE.halfW + 4 && z > GREENHOUSE.z0 - 7) return false;
    for (const c of this.circles) if (Math.hypot(c.x - x, c.z - z) < c.r + 2.4) return false;
    return true;
  }

  private addTree(x: number, z: number, terrace: number, size: number): void {
    const y = TERRACES[terrace].y;
    const trunkH = 1.7 * size;
    const r = 2.1 * size;
    const top = v3(x, y + trunkH + r * 0.55, z);
    const faces: Face[] = [];
    faces.push(...prism(x, z, y, y + trunkH + 0.4, 0.24 * size, 5, PALETTE.trunk));
    const crown = canopy(top, r, [PALETTE.leaf, PALETTE.leafDeep, PALETTE.leafLight, PALETTE.leaf], this.rng);
    const apples = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < apples; i++) crown.push(apple(top, r, this.rng() * Math.PI * 2, (this.rng() - 0.5) * 0.6));
    // the whole crown sways together in the wind, each tree on its own beat
    const phase = x * 0.31 + z * 0.17;
    for (const f of crown) f.sway = phase;
    faces.push(...crown);
    this.addProp(faces, top, r + 2);
    this.treeTops[terrace].push(v3(top.x, top.y + r * 0.3, top.z));
    this.circles.push({ x, z, r: 0.3 * size });
    const capH0 = (trunkH - 0.2) * SHADOW_LEN;
    const capH1 = (trunkH + r * 0.8) * SHADOW_LEN;
    this.capsuleShadow(terrace, x + SHADOW_DIR.x * capH0, z + SHADOW_DIR.z * capH0, x + SHADOW_DIR.x * capH1, z + SHADOW_DIR.z * capH1, r * 0.92);
    // trunk shadow joins the canopy shadow to the tree
    this.capsuleShadow(terrace, x, z, x + SHADOW_DIR.x * capH0, z + SHADOW_DIR.z * capH0, 0.3 * size);
  }

  private buildTrees(): void {
    const keep = [0.72, 0.3, 0.3];
    for (const t of TERRACES) {
      for (let z = t.z0 + 7; z < t.z1 - 6; z += 8.5) {
        for (let x = -26; x <= 26; x += 7.4) {
          if (this.rng() > keep[t.index]) continue;
          const jx = x + (this.rng() - 0.5) * 2.4;
          const jz = z + (this.rng() - 0.5) * 2.4;
          if (!this.freeSpot(jx, jz, t.index)) continue;
          this.addTree(jx, jz, t.index, 0.85 + this.rng() * 0.35);
        }
      }
    }
    // a dark hedge of old trees along both sides closes the orchard in
    for (const side of [-1, 1]) {
      for (let z = -14; z < 182; z += 6.5) {
        const y = heightAt(0, z);
        const x = side * (HALF_WIDTH + 3 + this.rng() * 2);
        const r = 2.6 + this.rng() * 1.2;
        const top = v3(x, y + r * 1.4, z);
        const faces = canopy(top, r, [PALETTE.leafDeep, PALETTE.leaf], this.rng, 5);
        for (const f of faces) f.sway = z * 0.23 + side;
        faces.push(...prism(x, z, y, y + r, 0.3, 4, PALETTE.trunk));
        this.addProp(faces, top, r + 1.5);
      }
    }
  }

  private addStoneWall(terrace: number, ax: number, az: number, bx: number, bz: number): void {
    const y = TERRACES[terrace].y;
    const h = 1.5;
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    const pieces = Math.max(1, Math.ceil(length / 3.5));
    for (let i = 0; i < pieces; i++) {
      const t0 = i / pieces;
      const t1 = (i + 1) / pieces;
      const x0 = ax + dx * t0;
      const x1 = ax + dx * t1;
      const z0 = az + dz * t0;
      const z1 = az + dz * t1;
      const hh = h - 0.15 + this.rng() * 0.3;
      const minX = Math.min(x0, x1) - 0.35;
      const maxX = Math.max(x0, x1) + 0.35;
      const minZ = Math.min(z0, z1) - 0.35;
      const maxZ = Math.max(z0, z1) + 0.35;
      const color = mixRGB(PALETTE.stone, PALETTE.stoneDark, this.rng() * 0.8);
      const faces = box(v3(minX, y, minZ), v3(maxX, y + hh, maxZ), color, PALETTE.stoneDark);
      this.addProp(faces, v3((minX + maxX) / 2, y + hh / 2, (minZ + maxZ) / 2), 3);
    }
    this.segments.push({ ax, az, bx, bz, r: 0.4 });
    this.wallShadow(terrace, ax, az, bx, bz, h);
  }

  private buildStoneWalls(): void {
    const walls: Array<[number, number, number, number, number]> = [
      [0, -26, 22, -13, 22],
      [0, 5, 34, 20, 34],
      [0, -8, 44, 2, 44],
      [1, -25, 68, -11, 68],
      [1, 12, 98, 26, 98],
      [1, -5, 104, 6, 104],
      [1, -24, 90, -20, 82],
      [2, -21, 132, -8, 132],
      [2, 10, 141, 22, 141],
      [2, -15, 151, -5, 151],
    ];
    for (const [t, ax, az, bx, bz] of walls) this.addStoneWall(t, ax, az, bx, bz);
  }

  private buildWaterTower(): void {
    const { x, y, z } = WATER_TOWER;
    const faces: Face[] = [];
    const legs: Array<[number, number]> = [[-1.8, -1.8], [1.8, -1.8], [1.8, 1.8], [-1.8, 1.8]];
    for (const [lx, lz] of legs) {
      faces.push(...prism(x + lx, z + lz, y, y + 7.2, 0.18, 4, PALETTE.wood));
      this.circles.push({ x: x + lx, z: z + lz, r: 0.25 });
    }
    faces.push(...box(v3(x - 2, y + 3.4, z - 0.08), v3(x + 2, y + 3.65, z + 0.08), PALETTE.wood));
    faces.push(...box(v3(x - 0.08, y + 3.4, z - 2), v3(x + 0.08, y + 3.65, z + 2), PALETTE.wood));
    faces.push(...prism(x, z, y + 7.2, y + 10.4, 2.6, 10, PALETTE.tank));
    faces.push(...cone(x, z, y + 10.4, y + 12.2, 2.9, 10, PALETTE.roof));
    this.addProp(faces, v3(x, y + 6, z), 8);
    const a = 7.2 * SHADOW_LEN;
    const b = 11 * SHADOW_LEN;
    this.capsuleShadow(1, x + SHADOW_DIR.x * a, z + SHADOW_DIR.z * a, x + SHADOW_DIR.x * b, z + SHADOW_DIR.z * b, 2.7);
    // the leg shadows run thin; a narrow band keeps a path of shade to the tower
    this.capsuleShadow(1, x, z, x + SHADOW_DIR.x * a, z + SHADOW_DIR.z * a, 0.9);
  }

  private buildGreenhouse(): void {
    const g = GREENHOUSE;
    const y = g.y;
    const x0 = g.x - g.halfW;
    const x1 = g.x + g.halfW;
    const wallH = 3.2;
    const ridge = 5.4;
    const center = v3(g.x, y + 2, (g.z0 + g.z1) / 2);
    const faces: Face[] = [];
    // low brick base
    faces.push(...box(v3(x0, y, g.z0), v3(x1, y + 0.7, g.z1), PALETTE.tank, PALETTE.stoneDark));
    const glass = { alpha: 0.5 };
    faces.push(face([v3(x0, y + 0.7, g.z0), v3(x1, y + 0.7, g.z0), v3(x1, y + wallH, g.z0), v3(x0, y + wallH, g.z0)], PALETTE.glass, center, glass));
    faces.push(face([v3(x0, y + 0.7, g.z1), v3(x1, y + 0.7, g.z1), v3(x1, y + wallH, g.z1), v3(x0, y + wallH, g.z1)], PALETTE.glass, center, glass));
    faces.push(face([v3(x0, y + 0.7, g.z0), v3(x0, y + 0.7, g.z1), v3(x0, y + wallH, g.z1), v3(x0, y + wallH, g.z0)], PALETTE.glass, center, glass));
    faces.push(face([v3(x1, y + 0.7, g.z0), v3(x1, y + 0.7, g.z1), v3(x1, y + wallH, g.z1), v3(x1, y + wallH, g.z0)], PALETTE.glass, center, glass));
    faces.push(face([v3(x0, y + wallH, g.z0), v3(g.x, y + ridge, g.z0), v3(g.x, y + ridge, g.z1), v3(x0, y + wallH, g.z1)], PALETTE.glass, center, glass));
    faces.push(face([v3(x1, y + wallH, g.z0), v3(g.x, y + ridge, g.z0), v3(g.x, y + ridge, g.z1), v3(x1, y + wallH, g.z1)], PALETTE.glass, center, glass));
    faces.push(face([v3(x0, y + wallH, g.z0), v3(x1, y + wallH, g.z0), v3(g.x, y + ridge, g.z0)], PALETTE.glass, center, glass));
    faces.push(face([v3(x0, y + wallH, g.z1), v3(x1, y + wallH, g.z1), v3(g.x, y + ridge, g.z1)], PALETTE.glass, center, glass));
    // white frame posts and the door
    for (const px of [x0, g.x - 2.6, g.x + 2.6, x1]) {
      faces.push(...box(v3(px - 0.1, y + 0.7, g.z0 - 0.12), v3(px + 0.1, y + wallH, g.z0 + 0.05), PALETTE.frame));
    }
    faces.push(...box(v3(x0, y + wallH - 0.1, g.z0 - 0.12), v3(x1, y + wallH + 0.1, g.z0 + 0.05), PALETTE.frame));
    faces.push(face([v3(-1.1, y + 0.05, g.z0 - 0.15), v3(1.1, y + 0.05, g.z0 - 0.15), v3(1.1, y + 2.6, g.z0 - 0.15), v3(-1.1, y + 2.6, g.z0 - 0.15)], PALETTE.wood, center));
    this.addProp(faces, center, 9);
    // walls of the greenhouse block the fox; the door is the goal in front
    this.segments.push({ ax: x0, az: g.z0, bx: x1, bz: g.z0, r: 0.2 });
    this.segments.push({ ax: x0, az: g.z0, bx: x0, bz: g.z1, r: 0.2 });
    this.segments.push({ ax: x1, az: g.z0, bx: x1, bz: g.z1, r: 0.2 });
    // the glasshouse throws a pale shadow downhill, over its door: the last refuge
    this.wallShadow(2, x0, g.z0, x1, g.z0, wallH);
  }

  private buildFireflyHomes(): void {
    const counts = [20, 18, 18];
    for (const t of TERRACES) {
      let made = 0;
      let tries = 0;
      while (made < counts[t.index] && tries < 500) {
        tries++;
        const x = (this.rng() * 2 - 1) * (HALF_WIDTH - 3);
        const z = t.z0 + 4 + this.rng() * (t.z1 - t.z0 - 8);
        if (t.index === 0 && Math.hypot(x - START.x, z - START.z) < 5) continue;
        if (this.blocked(x, z, 1.2)) continue;
        if (Math.abs(heightAt(x, z) - t.y) > 0.01) continue;
        this.fireflyHomes[t.index].push(v3(x, t.y + 0.8 + this.rng() * 1.1, z));
        made++;
      }
    }
  }

  /** True when a circle of radius r at (x, z) overlaps a trunk, post or wall. */
  blocked(x: number, z: number, r: number): boolean {
    for (const c of this.circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) return true;
    }
    for (const s of this.segments) {
      const vx = s.bx - s.ax;
      const vz = s.bz - s.az;
      const l2 = vx * vx + vz * vz || 1;
      let t = ((x - s.ax) * vx + (z - s.az) * vz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + vx * t - x;
      const pz = s.az + vz * t - z;
      if (px * px + pz * pz < (s.r + r) * (s.r + r)) return true;
    }
    return false;
  }

  /** True when (x, z) on the given terrace lies in moon shadow. */
  inShadow(x: number, z: number, terrace: number): boolean {
    for (const s of this.shadows) {
      if (s.terrace !== terrace) continue;
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      if (insideConvex(s.pts, x, z)) return true;
    }
    return false;
  }
}

function insideConvex(pts: V3[], x: number, z: number): boolean {
  let sign = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (Math.abs(c) < 1e-9) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}
