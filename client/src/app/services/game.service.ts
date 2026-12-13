import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, tap, throwError } from 'rxjs';
import {
  ApiError,
  CreateGameRequest,
  Direction,
  GameState,
  Level,
  MazeSummary,
  MoveRequest,
} from '../models/game.models';
import { GameEventService } from './game-event.service';
import { MOCK_GAME_SNAPSHOT } from './mock-game.snapshot';

/** Dev-only (?perf=1): trace server lives vs HUD lives per response. */
const PERF = new URLSearchParams(window.location.search).get('perf') === '1';

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly http = inject(HttpClient);
  private readonly eventService = inject(GameEventService);
  private readonly apiBase = '/api';

  getMazes(): Observable<readonly MazeSummary[]> {
    return this.http
      .get<readonly MazeSummary[]>(`${this.apiBase}/mazes`)
      .pipe(catchError((err: unknown) => this.handleError(err)));
  }

  getLevels(): Observable<readonly Level[]> {
    return this.http
      .get<readonly Level[]>(`${this.apiBase}/levels`)
      .pipe(catchError((err: unknown) => this.handleError(err)));
  }

  getOfflineSnapshot(): Observable<GameState> {
    return of(MOCK_GAME_SNAPSHOT).pipe(
      tap((state) => this.eventService.emitTurnUpdate(state.hud, state.events)),
    );
  }

  createGame(request: CreateGameRequest): Observable<GameState> {
    return this.http
      .post<GameState>(`${this.apiBase}/games`, request)
      .pipe(
        tap((state) => this.eventService.emitTurnUpdate(state.hud, state.events)),
        catchError((err: unknown) => this.handleError(err)),
      );
  }

  move(gameId: string, direction: Direction): Observable<GameState> {
    const body: MoveRequest = { direction };
    return this.http
      .post<GameState>(`${this.apiBase}/games/${encodeURIComponent(gameId)}/moves`, body)
      .pipe(
        tap((state) => {
          if (PERF) {
            const lost = state.events.filter((e) => e.type === 'LifeLost');
            console.info(`[lives] server hud.lives=${state.hud.lives} lifeLost=${JSON.stringify(lost)}`);
          }
          this.eventService.emitTurnUpdate(state.hud, state.events);
        }),
        catchError((err: unknown) => this.handleError(err)),
      );
  }

  restart(gameId: string): Observable<GameState> {
    return this.http
      .post<GameState>(`${this.apiBase}/games/${encodeURIComponent(gameId)}/restart`, {})
      .pipe(
        tap((state) => this.eventService.emitTurnUpdate(state.hud, state.events)),
        catchError((err: unknown) => this.handleError(err)),
      );
  }

  deleteGame(gameId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.apiBase}/games/${encodeURIComponent(gameId)}`)
      .pipe(catchError((err: unknown) => this.handleError(err)));
  }

  private handleError(error: unknown): Observable<never> {
    let friendly = 'Unable to reach the Labyrinth server. Please verify it is running.';
    let code: string | undefined;
    if (error instanceof HttpErrorResponse) {
      const apiErr = error.error as Partial<ApiError> | null;
      code = typeof apiErr?.error === 'string' ? apiErr.error : undefined;
      if (apiErr && typeof apiErr.message === 'string' && apiErr.message.trim().length > 0) {
        friendly = apiErr.message;
      } else if (error.status === 0) {
        friendly = 'Cannot connect to the Labyrinth server (connection refused).';
      } else {
        friendly = `Server error (${error.status}): ${error.statusText || 'Request failed'}`;
      }
    }
    // The server's error code (for example ILLEGAL_MOVE) travels with the message.
    return throwError(() => Object.assign(new Error(friendly), { code }));
  }
}
