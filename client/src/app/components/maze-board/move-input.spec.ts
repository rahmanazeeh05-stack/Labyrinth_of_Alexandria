import { Direction } from '../../models/game.models';
import { MoveInput, keyToDirection } from './move-input';

describe('MoveInput', () => {
  let sent: Direction[];
  let input: MoveInput;

  beforeEach(() => {
    sent = [];
    input = new MoveInput((d) => sent.push(d));
  });

  it('sends the first press at once', () => {
    input.press('UP');
    expect(sent).toEqual(['UP']);
    expect(input.isBusy).toBeTrue();
  });

  it('keeps one press in the queue while busy and drops the rest', () => {
    input.press('UP');
    input.press('LEFT');
    input.press('RIGHT');
    expect(sent).toEqual(['UP']);
    input.finish();
    expect(sent).toEqual(['UP', 'RIGHT']);
    input.finish();
    expect(sent).toEqual(['UP', 'RIGHT']);
    expect(input.isBusy).toBeFalse();
  });

  it('accepts a new move after a rejected one', () => {
    input.press('UP');
    input.finish(); // the server said 400, nothing to animate
    input.press('DOWN');
    expect(sent).toEqual(['UP', 'DOWN']);
  });

  it('ignores everything after the game ended', () => {
    input.setEnded(true);
    input.press('UP');
    expect(sent).toEqual([]);
  });

  it('drops the queued move when the game ends', () => {
    input.press('UP');
    input.press('LEFT');
    input.setEnded(true);
    input.finish();
    expect(sent).toEqual(['UP']);
  });

  it('can be reset for a new game', () => {
    input.press('UP');
    input.setEnded(true);
    input.reset();
    input.press('DOWN');
    expect(sent).toEqual(['UP', 'DOWN']);
  });
});

describe('keyToDirection', () => {
  it('maps arrows and WASD, in both cases', () => {
    expect(keyToDirection('ArrowUp')).toBe('UP');
    expect(keyToDirection('ArrowRight')).toBe('RIGHT');
    expect(keyToDirection('w')).toBe('UP');
    expect(keyToDirection('A')).toBe('LEFT');
    expect(keyToDirection('s')).toBe('DOWN');
    expect(keyToDirection('D')).toBe('RIGHT');
  });

  it('gives null for other keys', () => {
    expect(keyToDirection('x')).toBeNull();
    expect(keyToDirection('Enter')).toBeNull();
  });
});
