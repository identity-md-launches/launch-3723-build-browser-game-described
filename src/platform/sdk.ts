// PROTECTED FILE. The only channel between a game and the page that hosts it.
//
// A game runs in a sandboxed iframe on its own origin with no network access.
// It can tell the host four things (ready, gameplay started, game over, state
// snapshot) and nothing else. It never sees a wallet, an address or a token.

export type GameSnapshot = {
  scene: 'title' | 'play' | 'gameover';
  score: number;
  tick: number;
  playerX: number;
  playerY: number;
};

type Outbound =
  | { type: 'ready' }
  | { type: 'gameplayStart' }
  | { type: 'gameOver'; score: number };

const NS = 'arcade-sdk';
const VERSION = 1;

let snapshot: GameSnapshot = { scene: 'title', score: 0, tick: 0, playerX: 0, playerY: 0 };
let readySent = false;

function send(message: Outbound): void {
  // The sandbox gives this frame an opaque origin, so the host identifies it by
  // window reference, not by origin. Nothing secret is ever sent.
  if (window.parent !== window) {
    window.parent.postMessage({ ns: NS, v: VERSION, ...message }, '*');
  }
}

export const platform = {
  /** Call once, when the title screen is interactive. */
  ready(): void {
    if (readySent) return;
    readySent = true;
    send({ type: 'ready' });
  },
  /** Call each time a run begins. */
  gameplayStart(): void {
    send({ type: 'gameplayStart' });
  },
  /** Call once per run, when the player loses. Score must be a finite number. */
  gameOver(score: number): void {
    send({ type: 'gameOver', score: Number.isFinite(score) ? Math.floor(score) : 0 });
  },
  /** Call every frame with the current state. Read by the platform's tests. */
  report(next: GameSnapshot): void {
    snapshot = next;
  },
};

// Read-only state hook used by the platform's automated play test.
Object.defineProperty(window, '__gameState', {
  value: () => ({ ...snapshot }),
  writable: false,
  configurable: false,
});
