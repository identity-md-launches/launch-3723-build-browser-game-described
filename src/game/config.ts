// Tuning and palette for Night Orchard. One place to balance the game.
import { norm, rgb, v3 } from './math3d';

export const VIEW_W = 720;
export const VIEW_H = 1080;
export const FOV_Y = 1.2;

// Night length, goal, strikes, owl and bat counts depend on the difficulty: see settings.ts.
/** Seconds of calm at the start before the owls notice the fox. */
export const START_GRACE = 2.5;

export const FOX_SPEED = 5.4;
export const SPRINT_SPEED = 9.6;
export const SPRINT_SECONDS = 1.3;
export const SPRINT_REGEN = 0.5;
export const FOX_RADIUS = 0.45;

/** Seconds of open moonlight before an owl dives, per terrace. */
export const EXPOSURE_FILL = [3.4, 2.7, 2.3];
export const DIVE_SECONDS = 1.5;
/** Fraction of the dive after which the owl stops correcting its aim (0.85 of 1.5 s leaves 0.225 s). */
export const DIVE_COMMIT = 0.85;
/** A dive lands if the fox is this close to where the owl committed. */
export const STRIKE_RADIUS = 1.9;
export const STRIKE_GRACE = 2.6;
/** Each firefly in the lantern makes the fox this much easier for owls to spot. */
export const BRIGHTNESS_EXPOSURE = 0.035;
/** At full dawn, moonlight exposure fills this much faster. */
export const DAWN_EXPOSURE = 0.45;

/** The hood: exposure fills this fraction as fast, and the fox walks this fraction as fast. */
export const HOOD_EXPOSURE = 0.4;
export const HOOD_SPEED = 0.8;
/** Hood meter refill per second while the lantern is open. */
export const HOOD_REGEN = 0.12;

/** Golden fireflies rest in open moonlight and count this many. */
export const GOLDEN_VALUE = 3;
export const GOLDEN_PER_TERRACE = 2;

/** Bats: how far a bat strays from its roost, and how long it carries a stolen firefly. */
export const BAT_LEASH = 24;
export const BAT_CARRY = 5;
export const BAT_COOLDOWN = 3.5;

/** Direction toward the moon. Low in the sky, so shadows are long. */
export const MOON_DIR = norm(v3(0.35, 0.45, 1));
const flat = norm(v3(-MOON_DIR.x, 0, -MOON_DIR.z));
/** Horizontal direction shadows fall in. */
export const SHADOW_DIR = flat;
/** Shadow length per metre of height. */
export const SHADOW_LEN = 1 / Math.tan(Math.asin(MOON_DIR.y));

export const PALETTE = {
  grass: rgb(0.17, 0.27, 0.16),
  grassDark: rgb(0.13, 0.21, 0.13),
  grassPale: rgb(0.22, 0.3, 0.18),
  path: rgb(0.34, 0.29, 0.21),
  stone: rgb(0.46, 0.46, 0.5),
  stoneDark: rgb(0.34, 0.34, 0.38),
  trunk: rgb(0.3, 0.2, 0.13),
  leaf: rgb(0.13, 0.33, 0.15),
  leafDeep: rgb(0.09, 0.25, 0.12),
  leafLight: rgb(0.18, 0.4, 0.18),
  apple: rgb(0.82, 0.16, 0.12),
  fox: rgb(0.95, 0.47, 0.16),
  foxDark: rgb(0.62, 0.27, 0.09),
  foxWhite: rgb(0.96, 0.93, 0.88),
  foxBlack: rgb(0.1, 0.07, 0.06),
  owl: rgb(0.42, 0.33, 0.25),
  owlWing: rgb(0.3, 0.23, 0.17),
  owlEye: rgb(1, 0.82, 0.25),
  wood: rgb(0.38, 0.27, 0.18),
  tank: rgb(0.5, 0.24, 0.18),
  roof: rgb(0.3, 0.3, 0.33),
  frame: rgb(0.8, 0.82, 0.84),
  glass: rgb(0.55, 0.78, 0.86),
  brass: rgb(0.78, 0.6, 0.28),
  flame: rgb(1, 0.82, 0.45),
  bat: rgb(0.16, 0.13, 0.17),
  batWing: rgb(0.24, 0.17, 0.22),
  gate: rgb(0.44, 0.31, 0.2),
};

/** Moonlit night, then the grey-pink of dawn. */
export const SKY = {
  nightTop: rgb(0.02, 0.035, 0.1),
  nightHorizon: rgb(0.1, 0.13, 0.25),
  dawnTop: rgb(0.24, 0.3, 0.5),
  dawnHorizon: rgb(0.95, 0.6, 0.42),
  nightAmbient: rgb(0.36, 0.44, 0.66),
  dawnAmbient: rgb(0.8, 0.74, 0.74),
  lantern: rgb(1, 0.68, 0.34),
  valleyNight: rgb(0.04, 0.06, 0.1),
  valleyDawn: rgb(0.25, 0.24, 0.3),
};

/** UI colours, as CSS strings for Phaser text. */
export const UI = {
  text: '#f4ead8',
  muted: '#c9c2b4',
  warm: '#ffc46b',
  danger: '#ff8a7a',
  cool: '#a9c6ff',
  panel: 0x0a0e1c,
  panelEdge: 0x3a4466,
  accent: 0xffb54d,
  accentText: '#1b1205',
};

export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The type scale: five sizes, used everywhere. */
/** body and small were raised from 28/24 so phone text stays legible after the platform scales the 720x1080 view. */
export const TYPE = { display: 80, headline: 52, title: 36, body: 32, small: 28 };
