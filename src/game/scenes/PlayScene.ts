import Phaser from 'phaser';
import { platform } from '../../platform/sdk';

type Faller = { shape: Phaser.GameObjects.Shape; kind: 'rock' | 'star'; speed: number };

const PLAYER_SPEED = 520; // pixels per second
const PLAYER_SIZE = 64;

export class PlayScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private scoreText!: Phaser.GameObjects.Text;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private fallers: Faller[] = [];
  private score = 0;
  private tick = 0;
  private elapsed = 0;
  private spawnTimer = 0;
  private aimedTimer = 0;
  private ended = false;

  constructor() {
    super('play');
  }

  create(): void {
    const { width, height } = this.scale;
    this.fallers = [];
    this.score = 0;
    this.tick = 0;
    this.elapsed = 0;
    this.spawnTimer = 0;
    this.aimedTimer = 0;
    this.ended = false;

    this.player = this.add.rectangle(width / 2, height - 140, PLAYER_SIZE, PLAYER_SIZE, 0x8ecae6);
    this.scoreText = this.add.text(24, 24, 'Score 0', { fontFamily: 'monospace', fontSize: '36px', color: '#ffffff' });

    this.cursors = this.input.keyboard?.createCursorKeys();
    this.keyA = this.input.keyboard?.addKey('A');
    this.keyD = this.input.keyboard?.addKey('D');

    platform.gameplayStart();
  }

  update(_time: number, deltaMs: number): void {
    if (this.ended) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const { width, height } = this.scale;
    this.tick += 1;
    this.elapsed += dt;

    // Input: arrow keys, A/D, or hold a side of the screen.
    let direction = 0;
    if (this.cursors?.left.isDown || this.keyA?.isDown) direction -= 1;
    if (this.cursors?.right.isDown || this.keyD?.isDown) direction += 1;
    const pointer = this.input.activePointer;
    if (pointer.isDown) direction = pointer.x < width / 2 ? -1 : 1;
    this.player.x = Phaser.Math.Clamp(this.player.x + direction * PLAYER_SPEED * dt, PLAYER_SIZE / 2, width - PLAYER_SIZE / 2);

    // Spawning: random stars and rocks, and a rock aimed at the player every
    // few seconds so that standing still always loses.
    const difficulty = 1 + this.elapsed / 20;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.7 / difficulty;
      const kind = Math.random() < 0.45 ? 'star' : 'rock';
      this.spawn(kind, Phaser.Math.Between(40, width - 40), difficulty);
    }
    this.aimedTimer += dt;
    if (this.aimedTimer >= 3) {
      this.aimedTimer = 0;
      this.spawn('rock', this.player.x, difficulty);
    }

    // Movement and collisions.
    for (let i = this.fallers.length - 1; i >= 0; i -= 1) {
      const faller = this.fallers[i];
      faller.shape.y += faller.speed * dt;
      const hit =
        Math.abs(faller.shape.x - this.player.x) < PLAYER_SIZE / 2 + 22 &&
        Math.abs(faller.shape.y - this.player.y) < PLAYER_SIZE / 2 + 22;
      if (hit && faller.kind === 'star') {
        this.score += 1;
        this.scoreText.setText(`Score ${this.score}`);
        faller.shape.destroy();
        this.fallers.splice(i, 1);
      } else if (hit) {
        this.end();
        return;
      } else if (faller.shape.y > height + 60) {
        faller.shape.destroy();
        this.fallers.splice(i, 1);
      }
    }

    platform.report({ scene: 'play', score: this.score, tick: this.tick, playerX: this.player.x, playerY: this.player.y });
  }

  private spawn(kind: 'rock' | 'star', x: number, difficulty: number): void {
    const shape =
      kind === 'star'
        ? this.add.star(x, -40, 5, 12, 26, 0xffd166)
        : this.add.circle(x, -40, 24, 0xef476f);
    this.fallers.push({ shape, kind, speed: (kind === 'star' ? 300 : 380) * difficulty });
  }

  private end(): void {
    this.ended = true;
    platform.report({ scene: 'gameover', score: this.score, tick: this.tick, playerX: this.player.x, playerY: this.player.y });
    platform.gameOver(this.score);
    this.scene.start('gameover', { score: this.score });
  }
}
