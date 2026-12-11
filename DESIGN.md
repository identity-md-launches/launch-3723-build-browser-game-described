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
2. Ground: 3 m terrace tiles, then each terrace's moon shadows as dark polygons laid over it.
3. Lantern pool: twelve additive rings on the ground under the lantern.
4. Solids: trees, apples, walls, ramps, ramp lamp posts and gates, the water tower, the greenhouse,
   the fox, the owls and the bats, depth-sorted.
5. Glows: additive sprites (a pool of 150) for fireflies, golden fireflies (larger, gold `0xffd040`,
   with a marker glow above them), the lantern, owl and bat eyes (bats glow red while they chase), stolen
   fireflies, ramp lamps (dim grey, pulsing amber when you can afford them, warm gold when lit),
   sparks flying to a lamp, and the greenhouse beacon.
6. Mist: sixteen low, slow puffs near the ground.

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
| headline | 48 | Georgia serif | end-screen headline, score, "Paused" |
| title | 34, weight 600 | system UI sans | button labels, firefly count, dawn clock |
| body | 28 | system UI sans | descriptions, end-screen stats, messages |
| small | 24 | system UI sans | control hints, terrace line, exposure line, Sprint |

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
  - Top left panel (300 x 140): `Fireflies n / goal`. It scales up briefly and turns red when
    the count drops, and turns gold once the goal is met. Below it are `Terrace n of 3` and "Lantern"
    with one pip per owl strike left (3 or 4).
  - Top right: `Dawn m:ss` (red under 30 s) and a 56 px pause button.
  - Objective strip, centred at y 180 to 228: a navy panel with an amber tab and the next step in
    body size ("Catch 6 fireflies to light the ramp lamp", "Bring the light to the ramp lamp (right)",
    "Climb the ramp to terrace 2", "Bring 16 fireflies to the greenhouse").
  - Bottom left panel (360 x 168): Sprint and Hood meters with labels, then the threat line, then
    the exposure meter (red above 60 %). The threat line reads, in priority order: owl diving, bat
    chasing, moonlight, hooded in moonlight, or shadow. Every state is given in words as well as colour.
  - Centre messages and teaching tips fade out on a panel at y 300.
  - Full-screen flashes for a strike, a theft and a lit lamp.
- **Touch controls** (`src/game/controls.ts`): they appear after the first touch. A floating stick sits
  where the left thumb lands (76 px ring, 70 px travel). The right half of the screen drags to look.
  The sprint button is a 128 px circle whose ring shows stamina. The Hood button is a 112 px circle
  at (458, 968). Its ring shows the hood meter, and it fills deep blue while the hood is shut.
- **Screens**:
  - Title: the name, a one-line description, the difficulty segments with a one-line summary,
    Play and the control hints.
  - Pause: an overlay on the frozen run with the difficulty, Resume, Restart run and Title screen.
  - End screen: a win or lose headline with the difficulty, the score, stats (fireflies, terrace,
    lamps, strikes, bat thefts, golden fireflies), a tip that fits how the run ended, Play again
    and Change difficulty. The title and end screens
  play a slow orbit of the live orchard behind them.

## Spacing and layout

Panels sit 24 px from the canvas edges, with 16 px corner radius and 14 to 16 px padding. Buttons
are 340 px wide, stacked 96 px apart in the pause menu. The title screen keeps its type in the
top 330 px and its controls in the bottom 460 px: the segments at y 656, their summary at 718,
Play at 810, and hints from 890 to 1022. The middle is left for the fox and its lantern.

## Responsive behaviour

The canvas keeps its 2:3 portrait shape and scales to fit. At 390 x 844 it fills the width and
adds bars above and below. At 1440 x 900 it fills the height with side bars, as the platform's
`Scale.FIT` does. At 390 wide the 24 px small size shows at about 13 CSS px and the 76 px button at
about 41 CSS px. The Play button, title and one-line description are all on the first screen at 320,
390 and 1440 wide. Touch, mouse and keyboard all work at every size.
