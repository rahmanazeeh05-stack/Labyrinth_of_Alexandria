import { Direction } from '../../models/game.models';

const KEYS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  w: 'UP',
  s: 'DOWN',
  a: 'LEFT',
  d: 'RIGHT',
};

/** Gives the direction for a key (arrows or WASD), or null for any other key. */
export function keyToDirection(key: string): Direction | null {
  return KEYS[key.length === 1 ? key.toLowerCase() : key] ?? null;
}

/**
 * Lets one move run at a time. While a move is busy (request or walk animation) one more
 * press can wait in the queue, the others are dropped. It knows nothing about the game
 * rules: the board tells it when a move is over.
 */
export class MoveInput {
  private busy = false;
  private queued: Direction | null = null;
  private ended = false;

  constructor(private readonly send: (direction: Direction) => void) {}

  get isBusy(): boolean {
    return this.busy;
  }

  get isEnded(): boolean {
    return this.ended;
  }

  /** A key or button was pressed. */
  press(direction: Direction): void {
    if (this.ended) {
      return;
    }
    if (this.busy) {
      this.queued = direction;
      return;
    }
    this.busy = true;
    this.send(direction);
  }

  /** The move is over: answered and animated, or rejected. Sends the waiting move if any. */
  finish(): void {
    this.busy = false;
    const next = this.queued;
    this.queued = null;
    if (next !== null) {
      this.press(next);
    }
  }

  /** Blocks all input once the game is WON or LOST. */
  setEnded(ended: boolean): void {
    this.ended = ended;
    if (ended) {
      this.queued = null;
    }
  }

  /** Forgets everything, for a new game. */
  reset(): void {
    this.busy = false;
    this.queued = null;
    this.ended = false;
  }
}
