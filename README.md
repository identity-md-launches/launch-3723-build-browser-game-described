# Night Orchard

A fox carries a lantern up a terraced apple orchard at night. Walk through fireflies to add them
to the lantern, which glows brighter and wider with each one. Owls circle overhead and dive when
the fox stays too long in open moonlight, so move between the long shadows of trees, stone walls,
the water tower and the greenhouse. A strike scatters half of your fireflies. Bats hunt the
lantern's light and steal fireflies, so hood the lantern when they come. Spend fireflies to light
the lamp at the foot of each ramp, then carry enough light into the greenhouse at the top before
dawn. The sky slowly lightens as the clock runs down.

The game is built on this repository's Vite + React + Phaser 3 arcade template. Everything the
player sees and hears is made in code: the 3D world, its lighting and the sound. There are no
image, model, font or audio files.

## How to play

| | Keyboard and mouse | Touch | Controller |
| --- | --- | --- | --- |
| Move | WASD or arrow keys | left thumb (floating stick) | left stick or d-pad |
| Look | move the mouse (clicking Play or the orchard captures the pointer; or drag); Q / E turn | drag with the right thumb | right stick |
| Sprint | Shift (short burst, refills) | Sprint button | A, RT or L3 |
| Hood the lantern | Space or H (toggle) | Hood button | X, Y, LB or RB |
| Pause | P or Esc | pause button, top right | Start or Back |
| Play again (end screen) | Enter or Space; Esc for the title | Play again button | A or Start; B for the title |
| Reduce motion | M in the pause menu | "Reduce motion" button in the pause menu |

The actions are also declared in `gameDefinition.actions` (`src/game/index.ts`). Each one does what it says.

### Mechanics and how they interact

1. **Fireflies and lantern light.** Walking through a firefly adds it to the lantern. The light
   swells and grows wider, and a ring of light answers each catch. **Golden fireflies** count 3. They
   rest out in open moonlight, well away from any shade, so catching one is a risk for a reward.
2. **Moonlight, shadows and owls.** In open moonlight the exposure meter fills. When it is full,
   an owl dives and a red ring marks where it aims. Get into shadow before it lands and it pulls up.
   Otherwise it strikes: half the fireflies scatter, the screen flashes red and the camera shakes.
   **A brighter lantern is easier to spot.** Each firefly makes the meter fill 3.5 % faster, and the
   paling dawn adds up to 45 % more. Shade covers about 39 %, 30 % and 13 % of the three terraces.
3. **The hood (Space / Hood).** Shutting the lantern makes moonlight fill the meter at 40 % of
   the speed. Bats lose the fox at once. But the fox walks at 80 % speed and cannot catch fireflies.
   The hood meter drains in 4.5 to 7 seconds and refills in about 8 when the lantern is open. When
   it runs out, "the fireflies push the hood open".
4. **Bats: the second opponent.** Bats circle their tree and ignore shadows. They chase an open
   lantern that has fireflies in it once it comes within its light radius plus 4 m, so a bright
   lantern draws them from further away. On contact a bat steals one firefly (amber flash) and
   carries it home. A few seconds later it lets it go near its tree, where you can catch it again.
   Hood the lantern or sprint away (bats are faster than walking and slower than sprinting).
   Owls want you in shadow and bats want you dark. Both cost you the light you need.
5. **Ramp lamps.** A gate closes each ramp up to the next terrace. Bring enough fireflies to the
   lamp beside the ramp foot and they leave the lantern to light it. The lamp blooms and the gate
   sinks into the ground. Spending light dims the lantern, which also makes the fox harder to spot.
6. **Sprint** is a short burst that drains a meter. It is also how to outrun bats and reach shade in time.

### Shape of a run

- **Opening, teaching by play.** Three fireflies sit in a line straight ahead of the gate. Short
  tips show up the first time each thing happens: the first catch, the first exposure in
  moonlight, the first shade, the first golden firefly, the first bat chase, the first hood,
  enough light for the lamp, and a bright lantern. A goal line under the top panels always gives
  the next step.
- **Rising pressure.** Each terrace has more owls (Standard: 1, 2, 3), more bats (1, 2, 3), less
  shade and a dearer lamp. Exposure fills faster as the lantern brightens and as dawn nears, and
  bats speed up toward dawn.
- **Peak.** Terrace 3 is mostly open moonlight with the most owls and bats, and it needs the most light.
- **Ending.** The greenhouse throws a short shadow over its door, a last refuge. Reach it with
  enough fireflies to win (a gold flash and a fanfare). You lose if dawn comes first or the owls
  strike too often. The end screen shows the score, stats, a tip, **Play again** and **Change difficulty**.

### Difficulty (title screen; `gameDefinition.options`)

| | Gentle | Standard | Hard |
| --- | --- | --- | --- |
| Night | 7:00 | 6:00 | 5:00 |
| Lantern strikes | 4 | 3 | 3 |
| Greenhouse needs | 12 | 16 | 18 |
| Ramp lamps cost | 5, 6 | 6, 8 | 7, 9 |
| Exposure speed | x0.72 | x1 | x1.3 |
| Owls per terrace | 1, 2, 2 | 1, 2, 3 | 2, 3, 4 |
| Bats per terrace | 1, 1, 2 | 1, 2, 3 | 2, 3, 3 |
| Bat speed (m/s) | 4.8 | 6.2 | 7.2 |
| Hood lasts | 7 s | 5.5 s | 4.5 s |

To choose, click or tap a segment, or press Left / Right (A / D) or 1 to 3. Enter or a tap
elsewhere starts the run. The choice lasts for the session and is not stored.

Score: fireflies in the lantern x 100, fireflies caught x 10, terraces reached x 300 and lamps
lit x 200. A win adds 1000, plus 10 per second of night left and 250 per lantern strike left.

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
| `settings.ts` | the three difficulties and the session's choice |
| `math3d.ts` | vectors, perspective camera, clipping |
| `meshes.ts` | low-poly builders: box, prism, cone, canopy, apple |
| `world.ts` | terraces, ramps, trees, walls, water tower, greenhouse, moon shadows, collision |
| `renderer.ts` | painter's-algorithm 3D renderer, sky, lantern pool, glows, mist |
| `actors.ts` | fox (with lantern), owl, bat and ramp-gate meshes |
| `run.ts` | one run: movement, fireflies, golden fireflies, owls, exposure, hood, bats, ramp lamps, tips, strikes, dawn, win and loss |
| `controls.ts` | keyboard, mouse and touch through Phaser input |
| `hud.ts`, `ui.ts` | HUD, buttons, text styles |
| `audio.ts` | synthesised wind, crickets, hoots, pickup bell, golden chord, hood click, bat chitter, theft, lamp arpeggio, screech, strike, wing whoosh, footsteps, fanfares |
| `settings.ts` | difficulty, reduced motion and the adaptive quality level (session only, nothing stored) |
| `items.json` | `{ "items": [] }`: this game has no items. Nothing is sold, priced or locked. |
| `backdrop.ts`, `shared.ts` | orbiting orchard behind menus; the shared world |
| `scenes/` | Title, Play, Pause, GameOver |

## Stage 3 (finish): what changed

- **Look.** Static surfaces get position-hashed grain (`grainAt`, `src/game/renderer.ts`), so turf,
  bark, leaves and stone read as material. There are soft contact shadows under the fox, the owls
  (they tighten as an owl comes down) and nearby bats. Every tree crown sways in a gusting wind.
  Pale pollen motes drift around the fox. A shooting star crosses the night sky now and then. The
  dawn glow grows on the horizon opposite the moon, and the sun's rim shows in the last 15 % of the night.
- **Effects on every event** (`PlayScene.burst`): sparks on a catch (gold for golden fireflies),
  a wisp or flare on the hood, amber on a bat theft, a burst at a lit lamp, feathers and embers
  on an owl strike, a gold fountain from the greenhouse on a win, a fading wisp on a loss, and dust at
  each sprinting stride. Each also has a sound. New sounds: footsteps on grass (crisper when
  sprinting), and a wing whoosh when an owl strikes or pulls up.
- **Comfort and speed.** "Reduce motion" in the pause menu (or M) removes camera shake, the strike
  flicker and shooting stars, calms the wind and the motes, and halves the particles. The quality
  level adapts to the frame time: it drops a level after 2 s over 40 ms per frame and climbs back
  after 6 s under 22 ms. The levels set the draw distance, mist, pool rings, motes and the particle cap.
- **Pause menu.** The overlay is darker (0.9) so the HUD no longer shows through behind
  "Paused". The buttons are 420 px wide so the longest label fits.
- **No items.** `src/game/items.json` is `{ "items": [] }`. No file calls `kit.owns`, there is no
  `resume()` or preview, and nothing is sold, priced, locked or promised.

## Revision (review findings)

What changed in answer to the review, all inside `src/game/`:

- **Owls lead their dive** (`run.ts`, `config.ts` `DIVE_COMMIT`, `STRIKE_RADIUS`). The owl aims at
  where the fox will be when it lands (fox position plus smoothed velocity times the time left) and
  stops correcting only at 85 % of the 1.5 s dive, with a 1.9 m strike radius. Crossing open
  moonlight in a straight line, walking or sprinting, is now struck; only reaching shade or a late
  change of direction (a sideways sprint) escapes. A dodge in the open leaves exposure at 0.6, so
  the next dive follows soon.
- **End screen** (`GameOverScene.ts`): only a fresh Enter or Space plays again (Esc or T for the
  title). Auto-repeats and keys still held from the run are ignored, and input arms after 0.6 s.
  The title screen ignores auto-repeats too.
- **Controller** (`pad.ts`): every scene turns on Phaser's gamepad plugin in its own settings.
  See the controls table.
- **Touch after pause** (`controls.ts` `reset()`): pausing and resuming forget held touches, so a
  thumb lifted during the pause menu no longer leaves the stick or Sprint held.
- **Mouse look**: clicking Play captures the pointer, as does clicking Resume. While it is not
  captured, the HUD says "Click the orchard to look with the mouse".
- **Ground rings** (`renderer.ts` `outline`): catch pulses and the owl marker are stroked rings,
  not filled discs.
- **Scattered fireflies** land on flat ground of any terrace within one step of the fox, so a
  strike on a ramp no longer deletes them.
- **Type and layout**: body 32 and small 28 (were 28 / 24). On touch the meters panel moves under
  the top panels, where the move stick cannot cover it. The title puts the tagline under the name,
  drops the two-line description and frames the fox above the difficulty row.

## Validation (revision)

Run on this machine after the last source change:

- `npx tsc --noEmit -p .`: no errors. `npm run build` then `node tools/share-meta.mjs`: both succeed.
- Owl simulation (scratch script bundling `run.ts` and `world.ts` with esbuild, stepped at 60 Hz;
  fox in open ground with exposure forced to 0.99, 24 headings x 3 difficulties = 72 dives each):
  walking straight, 28 strikes, 34 escapes by reaching shade, **0 misses in the open** (before the
  fix: 0 strikes). Sprinting straight: 27 strikes, 37 shade escapes, 0 open misses. Standing
  still: 57 strikes. A sideways sprint in the last 0.3 s of the dive: 13 strikes, 17 open dodges, 32 shade.
- Run length: a greedy bot that ignores shade now loses to owl strikes in 30 to 50 s on every
  difficulty (it won 6 of 6 before). A shade-seeking bot without path finding got stuck on walls
  and never hooded against bats, so it gives no usable run times. The run length is therefore not
  measured. Crossing open ground now costs strikes, so runs are longer than the 50 to 100 s that
  were measured before. The night lengths are unchanged.
- Browser (Playwright 1.x, headless Chromium with SwiftShader, on `vite preview` of `dist/`):
  - 1280 x 720 keyboard: Enter starts the run, holding W moves the fox, P opens the pause menu.
    Screenshots of title, play and pause: nothing overlaps and nothing is cut off.
  - 390 x 844 and 844 x 390 touch: a tap on Play starts, the stick moves the fox (playerY -6 to
    -5.32). With the stick held, a second finger tapped pause, both fingers lifted, then Resume was
    tapped: playerY stayed at -5.07 for the next 2 s (before the fix the fox walked on).
    The meters panel sits under the top panels, clear of the stick.
  - Controller: a standard-mapping pad stubbed through the page's gamepad list. A pressed on the
    title starts the run, and the left stick forward moves the fox (playerY -6 to -5.48 in 10 frames).
  - No page errors and no failed requests.
  - Not exercised in the browser: the end screen with a held key. The fix is in the key handler
    (`ev.repeat` and keys held on entry are ignored) and was checked by reading the code.
- Design probe (`taste.mjs --out test/scratch/taste`, Playwright from outside the repository): all
  16 checks pass (render, layout, targets, contrast, casing, tracking, eyebrows, type-sizes,
  type-faces, glyphs, slogans, repetition, copy-budget, chrome, motion, share). The 390 screenshot
  shows the title, tagline, fox, difficulty and Play on the first screen.
- Better Interface, re-checked for the changed parts: accessibility (larger type; each threat
  given in words; controller added as an input), layout (meters moved off the thumb zone on touch;
  toast moved below the objective), writing (the tagline pairs with the title; the mouse-look
  direction is next to the control it explains), typography (still five sizes, two faces), colour
  (unchanged tokens), UI (rings stroked; end screen waits for a deliberate press).
- Frame rate was not measured here: SwiftShader software rendering runs at a few frames per
  second. The renderer, quality levels and draw budget did not change, apart from the ring stroke.

## Validation (stage 3 build)

Run on this machine after the last source change:

- `npx tsc --noEmit -p .`: no errors.
- `npm run build` then `node tools/share-meta.mjs`: both succeed. Output is `dist/index.html`,
  `dist/assets/index-B0tM7aQa.js` (1.70 MB, 413 kB gzip, mostly Phaser) and
  `dist/assets/index-Ddii4qzD.css`. Asset URLs are relative (`./assets/...`). The head has a
  title, description, og:title, og:image and favicon. `dist/` is 1.7 MB.
- Source scan of `src/game` for page globals, `any`, `as unknown`, `eval`, `new Function`,
  character-code or base64 strings, URLs, `kit.owns`, `resume()` and `preview`, and for computed
  member lookups (`x['...']`): no matches.
- Geometry: the world has 190 props, 3,704 faces and 4,824 triangles, plus 2,560 ground triangles
  and 1,552 moon-shadow triangles. That is about 8,900 before the fox, owls and bats. 2,781 faces sway.
- Headless logic test (`Run` and `World` bundled with esbuild and stepped at 30 Hz in Node):
  - An idle fox loses to owls: Gentle in 31.2 s, Standard in 20.4 s and Hard in 18.5 s.
  - A scripted bot played three runs per difficulty. It won Gentle 3 of 3 (62 to 68 s),
    Standard 3 of 3 (66 to 75 s) and Hard 2 of 3 (76 and 96 s). It lost one Hard run to owls on
    terrace 3.
  - Every event that drives an effect fired: pickup, hood, bat chase, steal, lamp, screech, strike,
    escaped, terrace, win and lose.
- Browser (Playwright 1.x driving this machine's headless Chromium build, run on the built `dist/`):
  - 1280 x 720, keyboard and mouse: Enter starts the run, and W with Shift moves the fox (z -6 to
    -5.4). A mouse drag plus D strafes it. P pauses and the frame tick holds (36, then 36 after 2.5 s).
    Escape resumes the play scene.
  - Pause menu: clicking "Reduce motion" switches it to On, and M switches it back to Off. Both
    were confirmed in screenshots.
  - 390 x 844, touch: a tap starts the run. A drag on the left half moves the fox (z -6 to -4.96).
    The Hood and Sprint buttons show and clear the bottom panel.
  - 1280 x 720, 390 x 844 and 844 x 390: screenshots of the title, play and pause screens. The HUD,
    messages, buttons and the pause button are all inside the canvas, with no overlap and nothing cut off.
  - No page errors, no console errors and no requests outside the local server, at all three sizes.
- Design probe (`node .imd/reads/skills/design-critic/scripts/taste.mjs --out test/scratch/taste`,
  with `IMD_PLAYWRIGHT` pointing at a scratch wrapper that launches this machine's Chromium): all
  16 checks pass (render, layout, targets, contrast, casing, tracking, eyebrows, type-sizes,
  type-faces, glyphs, slogans, repetition, copy-budget, chrome, motion, share). The 390
  screenshot shows the title, the one-line description, the difficulty choice and Play on the first
  screen.

### Better Interface review (stage 3)

Coverage: the six domains, checked against the source and against the screenshots above.

- Layout: found and fixed: "Reduce motion: Off" nearly filled the 340 px pause button. The
  pause buttons are now 420 px (`src/game/scenes/PauseScene.ts:17`). The HUD panels stay clear of
  the Hood and Sprint buttons at 390 x 844 and 844 x 390.
- Colour and contrast: found and fixed: at 0.72 the pause overlay let the HUD text show through
  behind "Paused". It is now 0.9 (`src/game/scenes/PauseScene.ts:13`).
- Accessibility: reduced motion is new. It is a labelled button with its state in words, it has a
  key (M), and a line under it says what it changes (`src/game/scenes/PauseScene.ts:21`). The game
  cannot read the system's `prefers-reduced-motion`, because the rules forbid page globals.
- Writing: the new note is plain and short ("No shake or flicker, calmer wind. M toggles it").
- Typography: no new sizes. The pause additions use `small` and the button style, so the scale
  stays at five sizes.
- UI: every event has motion, light and sound (see "Stage 3" above).

### Stage 3 limitations

- **Frame rate was not measurable here.** This machine's headless Chromium draws every WebGL Phaser
  page at about 1 to 1.3 frames a second, the title screen included. A bare WebGL clear runs at 59. A
  CPU profile showed the game's own work at 2.5 to 7 ms a frame. Over 9 s of the 10 s profile sat in
  native code (software GPU rasterisation). Removing any one render layer (glows and mist, the pool,
  the solids, the ground and sky) did not change the rate. So 30 frames a second at 1280 x 720 on a
  mid-range laptop is not measured. The adaptive quality level is the safeguard.
- Because of that rate, no full run was played in the browser. Win, loss, lamps and every event
  were checked in the headless logic test. The end screen was not re-shot in this stage, and its
  code did not change.
- Sound was checked in the code only (each event calls a synthesised sound, and the wind and
  crickets bed starts with the run). It was not listened to.
- Controller input is still not supported (the platform's Phaser config has no gamepad plugin).

## Validation (stage 2 build)

Commands run on this machine for this stage, with their results:

- `npx tsc --noEmit -p .`: no errors.
- `npm run build` and then `node tools/share-meta.mjs`: both succeed. Output is `dist/index.html`,
  `dist/assets/index-CTFUa291.js` (1.69 MB, 411 kB gzip, mostly Phaser) and
  `dist/assets/index-Ddii4qzD.css`. Asset URLs are relative (`./assets/...`). The head has a title,
  description, og:title, og:image and favicon.
- Source scan over `src/game` for page globals (`window`, `document`, `globalThis`, `navigator`,
  `fetch`, storage), `any`, `as unknown`, `eval`, `new Function`, character-code strings and
  URLs: no matches. The only hits were the word "top" as a local variable and in copy. The one
  string-keyed lookup (`TYPE[role]`) was replaced with a switch (`src/game/ui.ts`).
- Headless logic test (`Run` and `World` bundled with esbuild and stepped at 30 Hz in Node, with
  a scripted player):
  - An idle fox loses to owls on every difficulty: Gentle in 31.2 s, Standard in 20.4 s and Hard in 18.5 s.
  - Hood: moonlight exposure rate goes from 0.295/s to 0.118/s. The hood opens by itself after 5.5 s on Standard.
  - Brightness: the exposure rate is 0.297/s with 0 fireflies and 0.422/s with 12.
  - Bats chase, the hood makes them break off, and thefts happen and are counted.
  - Lamps light, take their cost from the lantern and open the gates. With a lamp unlit, the
    ramp cannot be climbed.
  - The bot steers in straight lines, knows where every firefly is and decides instantly. It won
    Standard in 84 s, 102 s and 109 s, lost one Standard run to owls at 81 s, and won Gentle in
    53 s. It did not win Hard (it stalled on terrace 2). With owls switched off it won every
    difficulty in 48 to 64 s.
  - The 3 to 8 minute run length is an estimate, not a measurement. A human has to steer the
    camera, search for fireflies and wait in shade, so a good run should take two to three times
    as long as the bot's, about 3 to 5 minutes. The night (5 to 7 minutes) caps every run below 8 minutes.
- Browser checks **were not performed for this stage**. Playwright installed outside the repository,
  but its Chromium could not start because the machine has no `libglib-2.0` and no root to install
  it. The design probe (`taste.mjs`) therefore failed at its render step. No screenshots, rendered
  contrast, frame rate or touch tests were made for stage 2. The stage 1 browser results (below)
  were for the earlier build.

### Better Interface review (stage 2, without a browser)

Coverage: the six domains, checked against the source (the "without a browser" checks). The
rendered checks were not performed (see above).

- Writing: tips and HUD lines say what to do ("Bat chasing: press Space"). Touch players see
  "tap Hood" instead of key names (`src/game/run.ts`, `src/game/hud.ts`).
  - Found and fixed: the HUD lines "Moonlight, hooded: hard to see" and "Owl diving: get into
    shadow!" would have run past the 360 px panel at 24 px. They were shortened (`src/game/hud.ts`).
  - Found and fixed: the touch tip read "Hood hoods the lantern". It now reads "Tap Hood to shutter the lantern".
- Layout: the bottom panel was narrowed to 360 px so it clears the touch Hood button
  (`src/game/controls.ts:21`). The objective strip sits at y 180 to 228, clear of the top panels
  and of messages at y 300.
- Typography: still five sizes from `TYPE`. The new segment labels use `title` and the new HUD labels use `small`.
- Colour: threats use `UI.danger`, the hood uses `UI.cool` and gold stays for light. Each state
  also has a word ("Hooded", "Bat chasing", "Owl diving"), not colour alone.
- Accessibility: difficulty can be chosen from the keyboard (Left / Right, 1 to 3). Esc on the end
  screen changes difficulty. Segments are 72 px tall and buttons 76 px.
  - Found and fixed: buttons now stop pointer-down too, so pressing "Change difficulty" can no
    longer also fire "tap anywhere to play again" (`src/game/ui.ts`).
- UI: every action and hit has an answer in motion and light:
  - a catch: a ring and a lantern swell
  - a golden catch: a gold ring and a chord
  - the hood: the light shrinks, and a click sounds
  - a bat theft: an amber flash, a small shake, and the stolen firefly glowing in the bat's claws
  - a lamp: sparks fly to it, it blooms, the gate sinks, and an arpeggio plays
  - a strike: a red flash, a shake and the scatter

### Stage 1 validation (earlier build, kept for the record)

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
- Stage 2: the difficulty option and the action list are declared on `gameDefinition` (`options`,
  `actions`). This template's platform (`src/main.tsx`) reads only `title`, `backgroundColor` and
  `scenes`. So the choice itself is made on the game's title screen, and the HUD is the game's own
  (`src/game/hud.ts`), because there is no `kit.hud`.
- Stage 2: nothing was checked in a browser (see above). Layout numbers in DESIGN.md come from the source.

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
