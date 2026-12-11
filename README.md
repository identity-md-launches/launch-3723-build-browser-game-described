# Night Orchard

A fox carries a lantern up a terraced apple orchard at night. Walk through fireflies to add them
to the lantern, which glows brighter and wider with each one. Owls circle overhead and dive when
the fox stays too long in open moonlight, so move between the long shadows of trees, stone walls
and the water tower. A strike scatters half of your fireflies. Reach the greenhouse at the top of
the hill with 12 fireflies before dawn. The sky slowly lightens as the clock runs down.

The game is built on this repository's Vite + React + Phaser 3 arcade template. Everything the
player sees and hears is made in code: the 3D world, its lighting and the sound. There are no
image, model, font or audio files.

## How to play

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | left thumb (floating stick) |
| Look | move the mouse (click to lock the pointer, or drag); Q / E turn | drag with the right thumb |
| Sprint | Shift (short burst, refills) | Sprint button |
| Pause | P or Esc | pause button, top right |

- Three terraces, linked by stone ramps. Each one higher up has more owls (1, 2, 3) and less
  shade: about 38 %, 28 % and 11 % of the ground is in shadow.
- Standing in moonlight fills the exposure meter. When it is full an owl dives, and a red ring
  marks where it is aiming. Get into shadow or get clear to make it miss.
- Three strikes put the lantern out. If dawn comes first (3:30) you lose too. A fox that does
  nothing is struck three times in about 20 to 23 seconds.
- Score: fireflies in the lantern x 100, fireflies caught x 10, terraces reached x 300. A win
  adds 1000, plus 10 per second of night left and 250 per lantern pip left.

## Install, preview, rebuild

```bash
npm ci                      # install the locked dependencies
npm run dev                 # live development server
npm run build               # production build into dist/
node tools/share-meta.mjs   # add title, description, og tags and favicon to dist/index.html
npx vite preview            # serve the finished dist/ locally
```

`dist/` is committed and uses relative asset URLs (`./assets/...`), so it works from any static
host or gateway subpath. `index.html` belongs to the platform and is read-only. The share
metadata (title, description, og:title, og:image, favicon) is therefore added to the built
`dist/index.html` by `tools/share-meta.mjs`. Run it after every build. The favicon and og:image
are inline SVG data URIs, so no image file is added.

## Code map (`src/game/`)

| File | Role |
| --- | --- |
| `index.ts` | `gameDefinition`: title and scenes |
| `config.ts` | tuning, palette, type scale |
| `math3d.ts` | vectors, perspective camera, clipping |
| `meshes.ts` | low-poly builders: box, prism, cone, canopy, apple |
| `world.ts` | terraces, ramps, trees, walls, water tower, greenhouse, moon shadows, collision |
| `renderer.ts` | painter's-algorithm 3D renderer, sky, lantern pool, glows, mist |
| `actors.ts` | fox (with lantern) and owl meshes |
| `run.ts` | one run: movement, fireflies, owls, exposure, strikes, dawn, win and loss |
| `controls.ts` | keyboard, mouse and touch through Phaser input |
| `hud.ts`, `ui.ts` | HUD, buttons, text styles |
| `audio.ts` | synthesised wind, crickets, hoots, pickup bell, screech, strike, fanfares |
| `backdrop.ts`, `shared.ts` | orbiting orchard behind menus; the shared world |
| `scenes/` | Title, Play, Pause, GameOver |

## Validation (this build)

Commands run on this machine, with their results:

- `npx tsc --noEmit -p .`: no errors.
- `npm run build`: succeeds. Output: `dist/index.html`, `dist/assets/index-*.js` (about 1.67 MB,
  405 kB gzip, mostly Phaser) and `dist/assets/index-*.css`.
- Headless logic test (the game's `Run` and `World` bundled with esbuild and stepped in Node):
  - The start point is in open moonlight.
  - An idle fox loses to owls after 20.8 s of game time.
  - Walking forward moves the fox.
  - Reaching the door with 12 fireflies wins (score 5650, progress 1). With 3 fireflies it does not.
  - The run is lost at dawn.
  - Ramps lift the fox to terrace 2. Retaining walls block it elsewhere.
- Browser test (Playwright with headless Chromium on `vite preview`):
  - Desktop 1440 x 900: a click starts the run. Holding W and Shift moves the fox (z from -6 to -1.9).
    A mouse drag plus D turns and strafes.
  - P pauses: the frame tick stays at 116 while paused and goes on after resuming.
  - Left idle, the run reaches the game-over scene after 22.7 s of wall time. A key press restarts it.
  - Phone 390 x 844 with touch: a tap starts the run, and a drag on the left half moves the fox
    (z from -6 to -2.1). The touch stick and Sprint button appear.
  - No page errors and no failed requests. The only console messages were Chromium's software-GL
    performance warnings.
- Design probe (`node .imd/reads/skills/design-critic/scripts/taste.mjs --out test/scratch/taste`):
  all 16 checks pass (render, layout, targets, contrast, casing, tracking, eyebrows, type-sizes,
  type-faces, glyphs, slogans, repetition, copy-budget, chrome, motion, share). The 390 screenshot
  shows the title, a one-line description, the fox with its lantern and the Play button.
  Everything except the page head is drawn on a canvas, so the probe's DOM text checks have no
  text to measure. The canvas text was reviewed by hand (below).

### Better Interface review (pinned guide, six domains)

Coverage: accessibility, layout, writing, typography, colour and UI, checked against the canvas
source and against screenshots at 390 x 844 and 1440 x 900.

- Typography: one scale of five sizes (`src/game/config.ts:95`) and two system faces.
  Found and fixed: the Sprint label set its own font (`src/game/controls.ts:66`); it now uses
  `textStyle('small')`. Found and fixed: the small size of 20 px showed at about 11 CSS px on
  phones; the scale was raised to 24/28/34/48/80.
- Layout: the HUD panels were widened for the larger type (`src/game/hud.ts`). The fox and the
  lantern stay clear of the HUD, and messages sit above the horizon.
- Accessibility:
  - Every action works from the keyboard. Enter, P and Esc resume from pause (`src/game/scenes/PauseScene.ts:25`).
  - Hit areas: buttons are 76 px tall (`src/game/ui.ts:24`), the pause button is 56 px with an 8 px
    slop, and the Sprint button is 128 px.
  - Exposure is given in words as well as colour (`src/game/hud.ts:77`).
- Writing: the directions sit next to the controls. Messages are short and say what to do ("An owl dives! Get into shadow").
- Colour: light text on panels at 0.62 to 0.95 alpha over a dark scene, and dark text on the amber primary.
- UI: there is one primary action per screen, hover states, and pointer-up activation that does not also trigger "tap anywhere".

### Limitations

- The repository is the Phaser 3 template. It has no Three.js kit (`src/platform/kit/types.ts`
  does not exist), so the game follows this repository's `TEMPLATE_RULES.md`: Phaser scenes,
  `platform.report` every frame, and `platform.gameOver(score)` once when a run ends, won or
  lost. The 3D view is a custom renderer drawn through Phaser rather than three.js.
  `PlayScene.snapshot()` gives score, progress, health and stats for tests.
- Controller input is not supported, because the platform's Phaser config does not enable the gamepad plugin.
- The game cannot read `prefers-reduced-motion`: the rules forbid touching page globals, and Phaser
  does not expose the setting. Camera shake is short (0.4 s) and the only flashing is the strike flash.
- Frame rate was measured only in software-rendered headless Chromium (15 to 19 frames per second
  at 1440 x 900). Real GPU frame rates were not measured.
- Contrast ratios on the canvas were not measured numerically. They were judged from screenshots.
- A full winning run was not played end to end in the browser. The win path was checked in the logic test.
