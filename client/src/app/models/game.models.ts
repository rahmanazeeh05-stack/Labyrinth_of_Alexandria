export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type Level = string;

export type CellType = 'WALL' | 'FLOOR' | 'ENTRANCE' | 'EXIT' | 'WELL' | 'LOOPHOLE';

export type GameStatus = 'IN_PROGRESS' | 'WON' | 'LOST';

export type EventType =
  | 'HeroMoved'
  | 'LifeLost'
  | 'GemSpawned'
  | 'GemCollected'
  | 'TeleportedThroughLoophole'
  | 'EnemyMoved'
  | 'GameEnded';

export interface MazeSummary {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export interface CreateGameRequest {
  readonly playerName: string;
  readonly mazeId: string;
  readonly level: Level;
  readonly seed?: number;
}

export interface MoveRequest {
  readonly direction: Direction;
}

export interface Position {
  readonly x: number;
  readonly y: number;
}

export interface Hero extends Position {
  readonly lives: number;
}

export type LifeLossCause = 'WELL' | 'ENEMY';

export interface GameEvent {
  readonly type: EventType;
  readonly turn: number;
  /** LifeLost only: what cost the life. Null/absent on other events. */
  readonly cause?: LifeLossCause | null;
  /** LifeLost by an enemy only: index of the catching enemy in enemy order. */
  readonly enemyIndex?: number | null;
  /** GameEnded only: how the game finished. */
  readonly status?: GameStatus | null;
}

export interface Hud {
  readonly lives: number;
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly gems: number;
  readonly level: Level;
  readonly bearingDeg: number;
}

export interface Score {
  readonly gemsCollected: number;
  readonly turnsTaken: number;
  readonly livesRemaining: number;
  readonly elapsedSeconds: number;
}

export interface GameState {
  readonly gameId: string;
  readonly status: GameStatus;
  readonly level: Level;
  readonly turn: number;
  readonly width: number;
  readonly height: number;
  readonly cells: readonly (readonly CellType[])[];
  readonly hero: Hero;
  readonly enemies: readonly Position[];
  readonly gems: readonly Position[];
  readonly events: readonly GameEvent[];
  readonly hud: Hud;
  readonly score: Score | null;
}

export interface ApiError {
  readonly status: number;
  readonly error: string;
  readonly message: string;
  readonly timestamp: string;
}
