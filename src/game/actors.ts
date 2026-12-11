// The fox with its lantern, and the owls: meshes rebuilt each frame from their pose.
import { PALETTE } from './config';
import { face, localBox, type Face } from './meshes';
import { placeY, v3, type V3 } from './math3d';

/** Lantern position in the fox's local space (it hangs at the fox's right shoulder). */
export const LANTERN_LOCAL = v3(0.42, 0.95, 0.35);

export function foxFaces(pos: V3, heading: number, walk: number, speed: number, lanternLit: number, flash: boolean): Face[] {
  const out: Face[] = [];
  const body = flash ? PALETTE.foxWhite : PALETTE.fox;
  const swing = Math.sin(walk) * Math.min(1, speed / 5) * 0.7;
  const bob = Math.abs(Math.sin(walk)) * Math.min(1, speed / 5) * 0.05;
  const o = v3(pos.x, pos.y + bob, pos.z);
  // body and chest
  out.push(...localBox(0, 0.55, 0, 0.46, 0.38, 0.95, body, heading, o));
  out.push(...localBox(0, 0.5, 0.36, 0.34, 0.26, 0.3, PALETTE.foxWhite, heading, o));
  // head, snout and ears
  out.push(...localBox(0, 0.8, 0.55, 0.36, 0.3, 0.32, body, heading, o));
  out.push(...localBox(0, 0.73, 0.8, 0.16, 0.14, 0.24, PALETTE.foxWhite, heading, o));
  out.push(...localBox(0, 0.75, 0.93, 0.07, 0.07, 0.04, PALETTE.foxBlack, heading, o));
  for (const side of [-1, 1]) {
    const a = placeY(v3(side * 0.16, 0.94, 0.5), heading, o);
    const b = placeY(v3(side * 0.06, 0.94, 0.5), heading, o);
    const tip = placeY(v3(side * 0.13, 1.17, 0.48), heading, o);
    out.push(face([a, b, tip], PALETTE.foxDark, placeY(v3(0, 0.8, 0.5), heading, o), { twoSided: true }));
  }
  // legs swing in pairs
  const legs: Array<[number, number, number]> = [
    [-0.15, 0.3, 1],
    [0.15, 0.3, -1],
    [-0.15, -0.32, -1],
    [0.15, -0.32, 1],
  ];
  for (const [lx, lz, phase] of legs) {
    out.push(...localBox(lx, 0.2, lz, 0.11, 0.4, 0.11, PALETTE.foxBlack, heading, o, { pitch: swing * phase, pivot: v3(lx, 0.4, lz) }));
  }
  // bushy tail with a white tip, lifted a little while running
  const lift = 0.45 + Math.min(1, speed / 9) * 0.35 + Math.sin(walk * 0.5) * 0.08;
  out.push(...localBox(0, 0.58, -0.75, 0.24, 0.24, 0.6, body, heading, o, { pitch: lift, pivot: v3(0, 0.6, -0.45) }));
  out.push(...localBox(0, 0.58, -1.13, 0.2, 0.2, 0.2, PALETTE.foxWhite, heading, o, { pitch: lift, pivot: v3(0, 0.6, -0.45) }));
  // lantern on a short pole over the shoulder
  out.push(...localBox(0.22, 0.95, 0.25, 0.05, 0.05, 0.4, PALETTE.wood, heading, o));
  const lx = LANTERN_LOCAL.x;
  const ly = LANTERN_LOCAL.y;
  const lz = LANTERN_LOCAL.z;
  out.push(...localBox(lx, ly + 0.15, lz, 0.2, 0.05, 0.2, PALETTE.brass, heading, o));
  out.push(...localBox(lx, ly - 0.15, lz, 0.2, 0.05, 0.2, PALETTE.brass, heading, o));
  const flame = lanternLit > 0 ? PALETTE.flame : PALETTE.stoneDark;
  out.push(...localBox(lx, ly, lz, 0.15, 0.26, 0.15, flame, heading, o, { emissive: lanternLit > 0 }));
  return out;
}

export function owlFaces(pos: V3, heading: number, flap: number, diving: boolean): Face[] {
  const out: Face[] = [];
  const s = 1.5;
  const o = pos;
  out.push(...localBox(0, 0, 0, 0.42 * s, 0.55 * s, 0.4 * s, PALETTE.owl, heading, o));
  out.push(...localBox(0, 0.42 * s, 0.03 * s, 0.38 * s, 0.3 * s, 0.34 * s, PALETTE.owl, heading, o));
  for (const side of [-1, 1]) {
    out.push(...localBox(side * 0.09 * s, 0.45 * s, 0.21 * s, 0.09 * s, 0.09 * s, 0.03 * s, PALETTE.owlEye, heading, o, { emissive: true }));
    // ear tufts
    const a = placeY(v3(side * 0.18 * s, 0.56 * s, 0.05 * s), heading, o);
    const b = placeY(v3(side * 0.06 * s, 0.56 * s, 0.05 * s), heading, o);
    const t = placeY(v3(side * 0.2 * s, 0.75 * s, 0), heading, o);
    out.push(face([a, b, t], PALETTE.owlWing, o, { twoSided: true }));
    // wings: folded back when diving, beating when circling
    const beat = diving ? 0.9 : Math.sin(flap) * 0.6;
    const span = diving ? 0.7 : 1.25;
    const root0 = placeY(v3(side * 0.2 * s, 0.2 * s, 0.15 * s), heading, o);
    const root1 = placeY(v3(side * 0.2 * s, 0.15 * s, -0.25 * s), heading, o);
    const tip = placeY(v3(side * span * s, (0.2 + beat * 0.9) * s, -0.15 * s - (diving ? 0.5 * s : 0)), heading, o);
    const back = placeY(v3(side * span * 0.6 * s, (0.1 + beat * 0.5) * s, -0.45 * s), heading, o);
    out.push(face([root0, tip, back, root1], PALETTE.owlWing, o, { twoSided: true }));
  }
  return out;
}

/** A small bat: a dark body and two jagged wings that beat fast. */
export function batFaces(pos: V3, heading: number, flap: number, hunting: boolean): Face[] {
  const out: Face[] = [];
  const o = pos;
  out.push(...localBox(0, 0, 0, 0.22, 0.24, 0.32, PALETTE.bat, heading, o));
  out.push(...localBox(0, 0.16, 0.16, 0.18, 0.16, 0.16, PALETTE.bat, heading, o));
  for (const side of [-1, 1]) {
    out.push(...localBox(side * 0.05, 0.2, 0.25, 0.04, 0.04, 0.02, hunting ? PALETTE.apple : PALETTE.owlEye, heading, o, { emissive: true }));
    const ear0 = placeY(v3(side * 0.09, 0.24, 0.16), heading, o);
    const ear1 = placeY(v3(side * 0.02, 0.24, 0.16), heading, o);
    const earT = placeY(v3(side * 0.08, 0.38, 0.14), heading, o);
    out.push(face([ear0, ear1, earT], PALETTE.bat, o, { twoSided: true }));
    const beat = Math.sin(flap) * 0.8;
    const root0 = placeY(v3(side * 0.1, 0.04, 0.12), heading, o);
    const root1 = placeY(v3(side * 0.1, 0.02, -0.14), heading, o);
    const tip = placeY(v3(side * 0.75, 0.1 + beat * 0.55, 0.05), heading, o);
    const mid = placeY(v3(side * 0.55, beat * 0.35 - 0.05, -0.2), heading, o);
    const back = placeY(v3(side * 0.3, beat * 0.2 - 0.02, -0.16), heading, o);
    out.push(face([root0, tip, mid, back, root1], PALETTE.batWing, o, { twoSided: true }));
  }
  return out;
}

/** The wooden gate across a ramp foot. `open` 0..1 sinks it into the ground. */
export function gateFaces(x0: number, x1: number, y: number, z: number, open: number): Face[] {
  if (open >= 1) return [];
  const out: Face[] = [];
  const sink = open * 1.3;
  const top = y + 1.25 - sink;
  const c = v3((x0 + x1) / 2, y + 0.5, z);
  for (const [a, b] of [[y + 0.25, y + 0.45], [y + 0.85, y + 1.05]]) {
    const hi = b - sink;
    const lo = Math.max(y, a - sink);
    if (hi <= lo + 0.01) continue;
    out.push(...localBox(0, (lo + hi) / 2, 0, x1 - x0, hi - lo, 0.12, PALETTE.gate, 0, v3(c.x, 0, z)));
  }
  for (let px = x0 + 0.15; px <= x1 - 0.1; px += (x1 - x0 - 0.3) / 4) {
    if (top <= y) break;
    out.push(...localBox(px - c.x, y + (top - y) / 2, 0, 0.14, top - y, 0.14, PALETTE.wood, 0, v3(c.x, 0, z)));
  }
  return out;
}
