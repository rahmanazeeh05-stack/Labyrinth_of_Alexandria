import { CellType, GameState } from '../models/game.models';

const W: CellType = 'WALL';
const F: CellType = 'FLOOR';
const N: CellType = 'ENTRANCE';
const X: CellType = 'EXIT';
const O: CellType = 'WELL';
const L: CellType = 'LOOPHOLE';

export const MOCK_GAME_SNAPSHOT: GameState = {
  gameId: 'offline-snapshot',
  status: 'IN_PROGRESS',
  level: 'HARD',
  turn: 0,
  width: 14,
  height: 14,
  cells: [
    [W, W, W, W, W, W, W, W, W, W, W, W, W, W],
    [W, N, F, F, F, F, W, F, F, F, F, L, F, W],
    [W, F, W, F, W, F, W, F, W, W, W, W, F, W],
    [W, F, F, F, F, F, F, F, F, F, O, W, F, W],
    [W, F, W, F, W, F, W, W, W, F, F, W, F, W],
    [W, F, F, F, F, F, W, F, F, F, F, F, F, W],
    [W, W, W, F, W, W, W, F, W, F, W, W, F, W],
    [W, L, F, F, F, F, F, F, F, F, F, W, F, W],
    [W, F, W, W, W, F, W, W, W, F, F, F, F, W],
    [W, F, F, O, F, F, F, F, F, F, W, F, W, W],
    [W, W, F, W, W, W, W, F, W, F, F, F, F, W],
    [W, F, F, F, F, F, F, F, F, F, W, F, X, W],
    [W, F, W, F, W, F, W, F, F, F, F, F, F, W],
    [W, W, W, W, W, W, W, W, W, W, W, W, W, W],
  ],
  hero: { x: 1, y: 1, lives: 3 },
  enemies: [{ x: 3, y: 1 }, { x: 9, y: 5 }],
  gems: [{ x: 1, y: 2 }, { x: 8, y: 11 }],
  events: [],
  hud: {
    lives: 3,
    x: 1,
    y: 1,
    turn: 0,
    gems: 0,
    level: 'HARD',
    bearingDeg: 135,
  },
  score: null,
};
