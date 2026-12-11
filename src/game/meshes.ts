// Low-poly mesh builders. A Face is a flat convex polygon with an outward normal.
import { PALETTE } from './config';
import { add, cross, dot, norm, placeY, sub, v3, type RGB, type V3 } from './math3d';

export interface Face {
  v: V3[];
  n: V3;
  c: V3;
  color: RGB;
  alpha: number;
  /** Ignores lighting: lantern flame, owl eyes, glass glow. */
  emissive: boolean;
  /** Drawn from both sides (wings, ears). */
  twoSided: boolean;
  /** Canopy and apples: the wind sways the face; the value is the tree's phase. Undefined is still. */
  sway?: number;
}

function centroid(v: V3[]): V3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of v) {
    x += p.x;
    y += p.y;
    z += p.z;
  }
  const k = 1 / v.length;
  return v3(x * k, y * k, z * k);
}

/** Build a face. `inside` is a point behind the face, used to point the normal outward. */
export function face(v: V3[], color: RGB, inside: V3, opts?: { alpha?: number; emissive?: boolean; twoSided?: boolean }): Face {
  const c = centroid(v);
  let n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0])));
  if (dot(n, sub(c, inside)) < 0) n = v3(-n.x, -n.y, -n.z);
  return {
    v,
    n,
    c,
    color,
    alpha: opts?.alpha ?? 1,
    emissive: opts?.emissive ?? false,
    twoSided: opts?.twoSided ?? false,
  };
}

/** Axis-aligned box. Bottom face skipped unless asked: it is never seen. */
export function box(min: V3, max: V3, color: RGB, top?: RGB, bottom = false): Face[] {
  const c = v3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  const p = (x: number, y: number, z: number) => v3(x ? max.x : min.x, y ? max.y : min.y, z ? max.z : min.z);
  const out = [
    face([p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)], color, c),
    face([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], color, c),
    face([p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], color, c),
    face([p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0)], color, c),
    face([p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], top ?? color, c),
  ];
  if (bottom) out.push(face([p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], color, c));
  return out;
}

/** Box in local space, turned by `angle` around Y and placed at `origin`. */
export function localBox(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  color: RGB,
  angle: number,
  origin: V3,
  opts?: { emissive?: boolean; pitch?: number; pivot?: V3 },
): Face[] {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const pitch = opts?.pitch ?? 0;
  const pivot = opts?.pivot ?? v3(cx, cy, cz);
  const corner = (x: number, y: number, z: number): V3 => {
    let p = v3(cx + x * hx, cy + y * hy, cz + z * hz);
    if (pitch !== 0) {
      // rotate around X through the pivot (leg swing, tail lift)
      const dy = p.y - pivot.y;
      const dz = p.z - pivot.z;
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      p = v3(p.x, pivot.y + dy * cp - dz * sp, pivot.z + dy * sp + dz * cp);
    }
    return placeY(p, angle, origin);
  };
  const ctr = placeY(v3(cx, cy, cz), angle, origin);
  const q = (a: V3, b: V3, c: V3, d: V3) => face([a, b, c, d], color, ctr, { emissive: opts?.emissive });
  const c000 = corner(-1, -1, -1);
  const c100 = corner(1, -1, -1);
  const c110 = corner(1, 1, -1);
  const c010 = corner(-1, 1, -1);
  const c001 = corner(-1, -1, 1);
  const c101 = corner(1, -1, 1);
  const c111 = corner(1, 1, 1);
  const c011 = corner(-1, 1, 1);
  return [
    q(c000, c100, c110, c010),
    q(c001, c101, c111, c011),
    q(c000, c001, c011, c010),
    q(c100, c101, c111, c110),
    q(c010, c110, c111, c011),
    q(c000, c100, c101, c001),
  ];
}

/** Upright prism (trunk, post, tank). */
export function prism(cx: number, cz: number, y0: number, y1: number, r: number, sides: number, color: RGB, cap?: RGB): Face[] {
  const out: Face[] = [];
  const mid = v3(cx, (y0 + y1) / 2, cz);
  const ring = (y: number) => {
    const pts: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pts.push(v3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
    }
    return pts;
  };
  const lo = ring(y0);
  const hi = ring(y1);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    out.push(face([lo[i], lo[j], hi[j], hi[i]], color, mid));
  }
  if (cap) out.push(face(hi, cap, mid));
  return out;
}

/** Cone roof. */
export function cone(cx: number, cz: number, y0: number, y1: number, r: number, sides: number, color: RGB): Face[] {
  const out: Face[] = [];
  const apex = v3(cx, y1, cz);
  const mid = v3(cx, y0 + (y1 - y0) * 0.25, cz);
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    out.push(face([v3(cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r), v3(cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r), apex], color, mid));
  }
  return out;
}

/** Rounded canopy: two staggered rings between a top and bottom point. */
export function canopy(center: V3, r: number, colors: RGB[], rand: () => number, sides = 6): Face[] {
  const out: Face[] = [];
  const top = v3(center.x, center.y + r * 0.95, center.z);
  const bot = v3(center.x, center.y - r * 0.7, center.z);
  const ringA: V3[] = [];
  const ringB: V3[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const b = a + Math.PI / sides;
    const ja = 0.85 + rand() * 0.3;
    const jb = 0.9 + rand() * 0.25;
    ringA.push(v3(center.x + Math.cos(a) * r * 0.8 * ja, center.y + r * 0.45, center.z + Math.sin(a) * r * 0.8 * ja));
    ringB.push(v3(center.x + Math.cos(b) * r * jb, center.y - r * 0.15, center.z + Math.sin(b) * r * jb));
  }
  const pick = () => colors[Math.floor(rand() * colors.length) % colors.length];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    out.push(face([top, ringA[i], ringA[j]], pick(), center));
    out.push(face([ringA[i], ringB[i], ringA[j]], pick(), center));
    out.push(face([ringA[j], ringB[i], ringB[j]], pick(), center));
    out.push(face([ringB[i], bot, ringB[j]], pick(), center));
  }
  return out;
}

/** An apple: a small quad set on the canopy surface, facing out. */
export function apple(center: V3, r: number, angle: number, height: number): Face {
  const dir = v3(Math.cos(angle), height, Math.sin(angle));
  const p = add(center, v3(dir.x * r * 0.92, dir.y * r, dir.z * r * 0.92));
  const s = 0.14;
  const side = v3(-Math.sin(angle) * s, 0, Math.cos(angle) * s);
  return face(
    [add(p, v3(0, s, 0)), add(p, side), add(p, v3(0, -s, 0)), sub(p, side)],
    PALETTE.apple,
    center,
  );
}
