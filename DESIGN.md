# Night Orchard: design record

Taken from the source in `src/game/` as built. The template draws everything into one fixed
720 x 1080 portrait canvas. Phaser's `Scale.FIT` (in the platform's `src/main.tsx`) scales it to
fit the window and centres it, so every size below is in canvas pixels. At 390 CSS px wide the
scale is 0.54.

## Look

A moonlit hillside drawn by a small 3D renderer written for this game (`src/game/renderer.ts`).
It projects low-poly faces with a perspective camera, clips them at the near plane, sorts them back
to front and fills them through Phaser Graphics. The scene is drawn in six layers:

1. Sky: a gradient from zenith to horizon, stars, the moon with a soft halo, and a ring of far hills.
   Every 10 to 24 s a shooting star crosses the night sky (never with reduced motion). From a fifth
   of the way to dawn a warm glow swells on the horizon opposite the moon. In the last 15 % of the
   night the sun's rim shows there.
2. Ground: 3 m terrace tiles, then each terrace's moon shadows as dark polygons laid over it, then
   soft two-ring contact shadows under the fox, every owl and every nearby bat. An owl's shadow
   tightens and darkens as it comes down, so a dive can be read from the ground.
3. Lantern pool: additive rings on the ground under the lantern (12, 9 or 6 by quality level).
4. Solids: trees, apples, walls, ramps, ramp lamp posts and gates, the water tower, the greenhouse,
   the fox, the owls and the bats, depth-sorted. Every tree crown, with its apples, sways as one in
   the wind. Each tree has its own phase, and gusts swell and fade over about 30 s.
5. Glows: additive sprites (a pool of 150) for fireflies, golden fireflies (larger, gold `0xffd040`,
   with a marker glow above them), the lantern, owl and bat eyes (bats glow red while they chase), stolen
   fireflies, ramp lamps (dim grey, pulsing amber when you can afford them, warm gold when lit),
   sparks flying to a lamp, and the greenhouse beacon.
   The same pool carries particles (`PlayScene.burst`): green sparks on a catch, gold on a golden
   catch, amber on a bat theft, a warm burst at a lamp, feathers and red embers on an owl strike,
   a grey wisp when the hood shuts, a gold fountain from the greenhouse on a win, and dust at each
   sprinting stride. Pale motes of pollen (12 to 32) drift in the air around the fox.
6. Mist: low, slow puffs near the ground (16, 11 or 6 by quality level).

Materials (`grainAt` in `renderer.ts`): each static face, tile, leaf facet, stone and plank gets a
fixed brightness from 0.86 to 1.14, hashed from its position. Turf, bark and walls read as mottled
material, not flat colour. Moving actors keep flat colours, so they stand out from the world.

Quality (`settings.qualityLevel`, 0 to 2): the play scene averages the frame time. After 2 s above
40 ms it drops a level, and after 6 s below 22 ms it climbs back. The levels set the draw distance
(54, 66 or 78 m), the mist, the pool rings, the motes and the particle cap (70, 120 or 180).

Reduced motion (`settings.reducedMotion`, the pause menu or M): no camera shake, no strike flicker
(the fox shows one steady pale flash), no shooting stars, wind sway cut to about a quarter, slower
motes and half the particles.

Ground rings: owl dive targets (red, pulsing), and pulses that expand and fade over 0.9 s: catch
(green), golden catch (gold), bat theft (amber), owl strike (red), lamp lit (warm gold, 6 m).

Lighting (`Renderer.shade`): cool moonlight ambient plus a Lambert term toward `MOON_DIR`, then a warm
lantern falloff (`(1 - d / radius)^1.5`). The lantern's radius grows by 0.6 m per firefly, up to 19 m. It eases toward its target
(`Run.stepLight`), swells by 1.2 m (3 m for a golden firefly) on each catch, and shrinks to 1.6 m under the hood.
Fog blends toward the horizon colour between 22 m and 82 m. All of these move toward the dawn palette
as the night runs out, so the sky itself works as the timer.

## Colour tokens (`src/game/config.ts`)

| Token | Value | Use |
| --- | --- | --- |
| `SKY.nightTop` / `nightHorizon` | rgb(0.02, 0.035, 0.10) / rgb(0.10, 0.13, 0.25) | night sky gradient |
| `SKY.dawnTop` / `dawnHorizon` | rgb(0.24, 0.30, 0.50) / rgb(0.95, 0.60, 0.42) | dawn sky gradient |
| `SKY.nightAmbient` / `dawnAmbient` | rgb(0.36, 0.44, 0.66) / rgb(0.80, 0.74, 0.74) | light on every face |
| `SKY.lantern` | rgb(1.0, 0.68, 0.34) | warm lantern light |
| `PALETTE.*` | grass, path, stone, trunk, leaf, apple, fox, owl, wood, tank, glass, brass, flame | material base colours |
| `UI.text` | `#f4ead8` | main UI text |
| `UI.muted` | `#c9c2b4` | hints and secondary lines |
| `UI.warm` | `#ffc46b` | firefly count, exposed state, score |
| `UI.danger` | `#ff8a7a` | low time, owl dive, bat chase, a firefly count that just dropped, lose label |
| `UI.cool` | `#a9c6ff` | "Shadow: hidden", "Hooded", the hood meter and the touch Hood ring |
| `UI.panel` | `#0a0e1c` at 0.62 to 0.95 alpha | HUD panels, secondary buttons |
| `UI.panelEdge` | `#3a4466` | secondary button outline |
| `UI.accent` / `accentText` | `#ffb54d` / `#1b1205` | primary button fill and label, selected-segment outline, objective tab |
| `PALETTE.bat` / `batWing` / `gate` | dark plum / plum / oak | bats and ramp gates |
| Screen flashes | red `0xff4a3a` (strike), amber `0xffa030` (bat theft), gold `0xffd28a` (lamp lit) | full-screen feedback |

UI text is always light on the dark navy panels. Dark text sits only on the amber primary button.

## Typography (`TYPE`, `FONT_DISPLAY`, `FONT_UI`)

Five sizes, used everywhere through `textStyle()` in `src/game/ui.ts`:

| Role | Size | Face | Where |
| --- | --- | --- | --- |
| display | 80 | Georgia serif | game title |
| headline | 52 | Georgia serif | end-screen headline, score, "Paused" |
| title | 36, weight 600 | system UI sans | button labels, firefly count, dawn clock |
| body | 32 | system UI sans | tagline, objective, end-screen stats, messages |
| small | 28 | system UI sans | control hints, terrace line, threat line, Sprint / Hood labels, mouse-look hint |

body and small were raised from 28 / 24 in the revision so phone text stays legible after the
platform scales the 720 x 1080 view (small is 15 CSS px at 390 x 844 and 10 CSS px at 844 x 390).

The game uses only system fonts, so nothing is downloaded. Text renders at resolution 2 so it stays
sharp when the canvas is scaled. No all-caps text, no letter-spacing changes, and no label above a heading.

## Components

- **Button** (`addButton`, `src/game/ui.ts`): a 76 px tall rounded rectangle (radius 18). The primary
  button is filled amber with dark text. The secondary button is a navy panel with an outline.
  Hovering lightens the fill or edge. A button fires on pointer up and stops the event, so the
  "tap anywhere" start does not fire twice. Every screen has one primary button: Play, Resume or Play again.
- **Segmented control** (`addSegments`, `src/game/ui.ts`): the difficulty picker on the title
  screen. Three 192 px x 72 px segments 12 px apart (600 px in all). The selected one has a 4 px amber
  outline and a warm label. The others have a 2 px navy edge and a muted label. It fires on pointer
  down and stops the event. Left / Right / A / D / 1 to 3 change it from the keyboard.
- **HUD** (`src/game/hud.ts`):
  - A dawn bar along the top edge fills from night blue to dawn orange.
  - Top left panel (336 x 162): `Fireflies n / goal`. It scales up briefly and turns red when
    the count drops, and turns gold once the goal is met. Below it are `Terrace n of 3` and "Lantern"
    with one pip per owl strike left (3 or 4).
  - Top right: `Dawn m:ss` (red under 30 s) and a 56 px pause button.
  - Objective strip, y 204 to 256: a navy panel with an amber tab and the next step in
    body size ("Catch 6 fireflies to light the ramp lamp", "Bring the light to the ramp lamp (right)",
    "Climb the ramp to terrace 2", "Bring 16 fireflies to the greenhouse").
  - Meters panel (400 x 168): Sprint and Hood meters with labels, then the threat line, then
    the exposure meter (red above 60 %). With a keyboard or controller it sits bottom left (y 884).
    Once touch controls show it moves under the top panels (y 276), so the left thumb on the move
    stick never covers it.
  - Mouse-look hint: "Click the orchard to look with the mouse", centred above the meters panel,
    shown only while a keyboard player has not captured the pointer. The threat line reads, in priority order: owl diving, bat
    chasing, moonlight, hooded in moonlight, or shadow. Every state is given in words as well as colour.
  - Centre messages and teaching tips fade out on a panel at y 344 (y 500 on touch, below the meters).
  - Full-screen flashes for a strike, a theft and a lit lamp.
- **Ground rings** (`Renderer.outline`): catch, theft, lamp and strike pulses, and the red owl
  target marker, are stroked rings on the ground (a soft wide stroke under a thin bright one,
  thicker when near), never filled discs.
- **Controller** (`src/game/pad.ts`, Phaser's gamepad plugin turned on per scene): left stick or
  d-pad moves, right stick looks, A / RT / L3 sprint, X / Y / LB / RB hood, Start or Back pauses.
  Title: d-pad or LB / RB picks difficulty, A or Start plays. Pause: A, B or Start resumes. End
  screen: A or Start plays again, B or Back goes to the title. A button already held when a screen
  opens is ignored until it is released.
- **Touch controls** (`src/game/controls.ts`): they appear after the first touch (or at once when
  the run was started by a tap). Pausing clears every held touch, so nothing sticks after Resume. A floating stick sits
  where the left thumb lands (76 px ring, 70 px travel). The right half of the screen drags to look.
  The sprint button is a 128 px circle whose ring shows stamina. The Hood button is a 112 px circle
  at (458, 968). Its ring shows the hood meter, and it fills deep blue while the hood is shut.
- **Screens**:
  - Title: the name with the tagline "Catch fireflies. Keep to the shadows." under it, the fox and
    its lantern in the clear middle, the difficulty segments with a one-line summary, Play and four
    control-hint lines (keyboard, mouse, phone, controller).
  - Pause: a 0.96-alpha overlay on the frozen run with the difficulty, Resume, Restart run, Title
    screen and a "Reduce motion: On / Off" toggle (also the M key), with a one-line note on what it changes.
  - End screen: a win or lose headline with the difficulty, the score, stats (fireflies, terrace,
    lamps, strikes, bat thefts, golden fireflies), a tip that fits how the run ended, Play again
    and Change difficulty. The title and end screens
  play a slow orbit of the live orchard behind them.

## Spacing and layout

Panels sit 24 px from the canvas edges, with 16 px corner radius and 14 to 16 px padding. Buttons
are 340 px wide on the title and end screens and 420 px in the pause menu, so "Reduce motion: Off"
fits with room to spare. Pause buttons are stacked 96 px apart, from y 520 to 808. The title screen keeps its type in the
top 300 px and its controls in the bottom 430 px: the segments at y 680, their summary at 740,
Play at 820, and hints from 904 to 1030. The backdrop camera looks down 0.3 rad so the fox and its
lantern stand in the clear middle band. End-screen keys: Enter or Space plays again, Esc or T
goes to the title; auto-repeats and keys held from the run are ignored.

## Responsive behaviour

The canvas keeps its 2:3 portrait shape and scales to fit. At 390 x 844 it fills the width and
adds bars above and below. At 1440 x 900 it fills the height with side bars, as the platform's
`Scale.FIT` does. At 390 wide the 28 px small size shows at about 15 CSS px and the 76 px button at
about 41 CSS px. The Play button, title and one-line description are all on the first screen at 320,
390 and 1440 wide. Touch, mouse and keyboard all work at every size. At 844 x 390 (a phone on its side) the canvas
fills the height at a scale of 0.36, with bars at the sides. The HUD panels, the Hood and Sprint
buttons and the pause button all stay inside the canvas, so nothing is cut off at 1280 x 720,
390 x 844 or 844 x 390. This was checked again in screenshots after the revision (headless Chromium, 1280 x 720 and
touch at 390 x 844 and 844 x 390).
