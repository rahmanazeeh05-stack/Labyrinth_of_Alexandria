import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameEvent, GameState, Hud, MazeSummary } from '../models/game.models';
import { GameEventService } from './game-event.service';
import { GameService } from './game.service';

describe('GameService', () => {
  let service: GameService;
  let httpMock: HttpTestingController;
  let eventService: GameEventService;

  const sampleState: GameState = {
    gameId: 'g1',
    status: 'IN_PROGRESS',
    level: 'EASY',
    turn: 1,
    width: 10,
    height: 10,
    cells: [['WALL', 'FLOOR']],
    hero: { x: 1, y: 2, lives: 3 },
    enemies: [{ x: 5, y: 5 }],
    gems: [{ x: 2, y: 3 }],
    events: [{ type: 'HeroMoved', turn: 1 }],
    hud: {
      lives: 3,
      x: 1,
      y: 2,
      turn: 1,
      gems: 0,
      level: 'EASY',
      bearingDeg: 90,
    },
    score: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GameService);
    httpMock = TestBed.inject(HttpTestingController);
    eventService = TestBed.inject(GameEventService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('gets the level ids from the server', () => {
    let result: readonly string[] = [];
    service.getLevels().subscribe((l) => (result = l));
    const req = httpMock.expectOne('/api/levels');
    expect(req.request.method).toBe('GET');
    req.flush(['EASY', 'MEDIUM', 'HARD', 'NIGHTMARE']);
    expect(result).toEqual(['EASY', 'MEDIUM', 'HARD', 'NIGHTMARE']);
  });

  it('should fetch available mazes via GET /api/mazes', () => {
    const mazes: MazeSummary[] = [
      { id: 'kom-el-shoqafa', name: 'Kom El-Shoqafa', width: 14, height: 14 },
    ];
    let result: readonly MazeSummary[] = [];

    service.getMazes().subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne('/api/mazes');
    expect(req.request.method).toBe('GET');
    req.flush(mazes);

    expect(result).toEqual(mazes);
  });

  it('should create a game via POST /api/games and emit HUD update', () => {
    const emittedHuds: Hud[] = [];
    eventService.hud$.subscribe((hud) => {
      emittedHuds.push(hud);
    });

    service
      .createGame({ playerName: 'Sara', mazeId: 'kom-el-shoqafa', level: 'EASY', seed: 42 })
      .subscribe();

    const req = httpMock.expectOne('/api/games');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      playerName: 'Sara',
      mazeId: 'kom-el-shoqafa',
      level: 'EASY',
      seed: 42,
    });
    req.flush(sampleState);

    expect(emittedHuds).toEqual([sampleState.hud]);
  });

  it('should send moves via POST /api/games/{id}/moves and emit turn events', () => {
    const receivedEvents: GameEvent[] = [];
    eventService.events$.subscribe((ev) => receivedEvents.push(ev));

    service.move('g1', 'UP').subscribe();

    const req = httpMock.expectOne('/api/games/g1/moves');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ direction: 'UP' });
    req.flush(sampleState);

    expect(receivedEvents).toEqual([{ type: 'HeroMoved', turn: 1 }]);
  });

  it('should restart and delete a game using the contract endpoints', () => {
    service.restart('g1').subscribe();
    const restartReq = httpMock.expectOne('/api/games/g1/restart');
    expect(restartReq.request.method).toBe('POST');
    restartReq.flush(sampleState);

    service.deleteGame('g1').subscribe();
    const deleteReq = httpMock.expectOne('/api/games/g1');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
  });

  it('should map structured ApiError responses to a friendly Error message', () => {
    let errorMessage = '';
    service.move('g1', 'UP').subscribe({
      error: (err: Error) => {
        errorMessage = err.message;
      },
    });

    const req = httpMock.expectOne('/api/games/g1/moves');
    req.flush(
      {
        status: 409,
        error: 'GAME_FINISHED',
        message: 'This game has already ended.',
        timestamp: '2026-12-09T00:00:00Z',
      },
      { status: 409, statusText: 'Conflict' },
    );

    expect(errorMessage).toBe('This game has already ended.');
  });
});
