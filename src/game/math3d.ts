// Small 3D math kit: vectors, a perspective camera and near-plane clipping.
// Everything here is plain arithmetic; drawing happens in renderer.ts.

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z });
export const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: V3, s: number): V3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): V3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const len = (a: V3): number => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => ({
  r: lerp(a.r, b.r, t),
  g: lerp(a.g, b.g, t),
  b: lerp(a.b, b.b, t),
});
export const toHex = (c: RGB): number => {
  const r = Math.round(clamp(c.r, 0, 1) * 255);
  const g = Math.round(clamp(c.g, 0, 1) * 255);
  const b = Math.round(clamp(c.b, 0, 1) * 255);
  return (r << 16) | (g << 8) | b;
};

/** Rotate a local point around Y by `angle` (0 faces +z) and move it to `origin`. */
export function placeY(p: V3, angle: number, origin: V3): V3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: origin.x + p.x * c + p.z * s, y: origin.y + p.y, z: origin.z - p.x * s + p.z * c };
}

/** Seeded random numbers so the orchard is the same on every run. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Camera {
  pos: V3 = v3(0, 0, 0);
  yaw = 0;
  pitch = 0.3;
  focal = 700;
  cx = 360;
  cy = 540;
  near = 0.12;
  // basis
  rx = 1;
  rz = 0;
  ux = 0;
  uy = 1;
  uz = 0;
  fx = 0;
  fy = 0;
  fz = 1;

  set(pos: V3, yaw: number, pitch: number, width: number, height: number, fovY: number): void {
    this.pos = pos;
    this.yaw = yaw;
    this.pitch = pitch;
    this.cx = width / 2;
    this.cy = height / 2;
    this.focal = height / 2 / Math.tan(fovY / 2);
    const sy = Math.sin(yaw);
    const cyaw = Math.cos(yaw);
    const sp = Math.sin(pitch);
    const cp = Math.cos(pitch);
    this.rx = cyaw;
    this.rz = -sy;
    this.fx = sy * cp;
    this.fy = -sp;
    this.fz = cyaw * cp;
    this.ux = sy * sp;
    this.uy = cp;
    this.uz = cyaw * sp;
  }

  /** World point to camera space: x right, y up, z depth. */
  toCam(p: V3): V3 {
    const dx = p.x - this.pos.x;
    const dy = p.y - this.pos.y;
    const dz = p.z - this.pos.z;
    return {
      x: dx * this.rx + dz * this.rz,
      y: dx * this.ux + dy * this.uy + dz * this.uz,
      z: dx * this.fx + dy * this.fy + dz * this.fz,
    };
  }

  /** Camera-space direction (no translation), used for the sky. */
  dirToCam(d: V3): V3 {
    return {
      x: d.x * this.rx + d.z * this.rz,
      y: d.x * this.ux + d.y * this.uy + d.z * this.uz,
      z: d.x * this.fx + d.y * this.fy + d.z * this.fz,
    };
  }

  screenX(c: V3): number {
    return this.cx + (c.x / c.z) * this.focal;
  }

  screenY(c: V3): number {
    return this.cy - (c.y / c.z) * this.focal;
  }

  /** Screen y of the horizon. */
  horizonY(): number {
    return this.cy - Math.tan(this.pitch) * this.focal;
  }
}

/** Clip a camera-space polygon against the near plane (Sutherland-Hodgman). */
export function clipNear(pts: V3[], near: number): V3[] {
  const out: V3[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ina = a.z >= near;
    const inb = b.z >= near;
    if (ina) out.push(a);
    if (ina !== inb) {
      const t = (near - a.z) / (b.z - a.z);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: near });
    }
  }
  return out;
}

/** Clip a 2D polygon (x, z) to the half plane a*x + b*z <= c. */
export function clipHalf(pts: V3[], a: number, b: number, c: number): V3[] {
  const out: V3[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const dp = a * p.x + b * p.z - c;
    const dq = a * q.x + b * q.z - c;
    if (dp <= 0) out.push(p);
    if (dp <= 0 !== dq <= 0) {
      const t = dp / (dp - dq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t });
    }
  }
  return out;
}
