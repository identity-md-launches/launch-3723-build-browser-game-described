# Rules for building a game in this repository

This repository is a game template. A build changes the game and nothing else.
The platform checks every rule below mechanically and rejects a build that breaks one.

## What you may change

- `src/game/**` — the game: scenes, logic, text.
- `public/assets/**` — images and sounds the game loads. Allowed types: png, jpg, webp, ogg, mp3, wav, json. No svg, no html, no scripts. 2 MB per file, 10 MB in total.

Everything else is the platform and is read-only: `package.json`, `package-lock.json`, `vite.config.mjs`, `index.html`, `tsconfig.json`, `src/main.tsx`, `src/platform/**`. The platform rebuilds the game from source with its own copies of those files and ignores a delivered `dist/`, so a change outside the game is discarded. Add no dependency.

## What the game must do

- Export `gameDefinition` from `src/game/index.ts` with a `title` and Phaser scenes.
- Single player, 2D, portrait 720 x 1080, keyboard and touch.
- Call `platform.ready()` once the title screen accepts input.
- Start a run from the title screen on one key press or tap, and call `platform.gameplayStart()`.
- Call `platform.report({scene, score, tick, playerX, playerY})` every frame of a run. `tick` rises by one per frame; `scene` is `title`, `play` or `gameover`.
- Player input must change `playerX` or `playerY`.
- A player who does nothing must lose within 60 seconds.
- On losing, call `platform.gameOver(score)` once, show the score, and let one key press or tap start a new run without reloading the page.

## What the game must never do

The game runs in a sandbox with no network. These are refused outright:

- Any wallet, token, payment or sign-in: no `window.ethereum`, no wallet provider of any kind, no "connect wallet" screen, no request for a seed phrase, private key or password, no token sale, airdrop or claim text.
- Any network access: no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, WebRTC, or remote scripts, fonts, images or styles. Load assets only through Phaser's loader from `assets/`.
- Any way out of the frame: no links, no URLs or web addresses in text or code, no QR codes, no `window.open`, no navigation, no `postMessage` except through `src/platform/sdk.ts`, no access to `window.parent` or `window.top`.
- Generated or hidden code: no `eval`, no `new Function`, no strings assembled from character codes or base64.
- Storage and device access: no cookies, `localStorage`, `indexedDB`, clipboard, camera, microphone or location.
- Gambling mechanics: no slots, roulette, wagering or paid random rewards.
- Other people's characters, brands, logos or music.
