import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, finalize, of, switchMap } from 'rxjs';
import { GameMenuComponent } from './components/game-menu/game-menu.component';
import { EndScreenComponent } from './components/end-screen/end-screen.component';
import { HudComponent } from './components/hud/hud.component';
import { MazeBoardComponent } from './components/maze-board/maze-board.component';
import { StartScreenComponent } from './components/start-screen/start-screen.component';
import {
  CreateGameRequest,
  Direction,
  GameState,
  Level,
  MazeSummary,
  Position,
} from './models/game.models';
import { GameService } from './services/game.service';
import { AudioSettingsService } from './services/audio-settings.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GameMenuComponent, HudComponent, MazeBoardComponent, StartScreenComponent, EndScreenComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  private readonly gameService = inject(GameService);
  private readonly audio = inject(AudioSettingsService);
  private readonly destroyRef = inject(DestroyRef);

  mazes: readonly MazeSummary[] = [];
  levels: readonly Level[] = [];
  isLoadingMazes = false;
  isStarting = false;
  isMoving = false;
  isEndingAction = false;
  isOfflinePreview = false;
  /** The settings of the last game that was started, so New Expedition can start a fresh one with them. */
  private lastRequest: CreateGameRequest | null = null;

  gameState: GameState | null = null;
  errorMessage: string | null = null;
  /** Client rendering option from the start screen; never sent to the backend. */
  darkMode = false;

  /** Where the guardians stood when the current game began (turn 0), so New Expedition can avoid them. */
  private initialGuardians: readonly Position[] = [];

  onDarkModeChange(enabled: boolean): void {
    this.darkMode = enabled;
    this.audio.setDarkMode(enabled);
  }

  /** The in-game button: flips dark mode (and its ambient track) without touching the game. */
  toggleDarkMode(): void {
    this.onDarkModeChange(!this.darkMode);
  }

  ngOnInit(): void {
    this.loadMazes();
    this.loadLevels();
  }

  loadMazes(): void {
    this.isLoadingMazes = true;
    this.errorMessage = null;

    this.gameService
      .getMazes()
      .pipe(
        finalize(() => {
          this.isLoadingMazes = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (mazes) => {
          this.mazes = mazes;
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  loadLevels(): void {
    this.gameService
      .getLevels()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (levels) => {
          this.levels = levels;
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  onStartRequested(request: CreateGameRequest, avoidGuardians: readonly Position[] | null = null): void {
    this.lastRequest = request;
    this.isStarting = true;
    this.isOfflinePreview = false;
    this.errorMessage = null;

    this.createDistinctGame(request, avoidGuardians, 8)
      .pipe(
        finalize(() => {
          this.isStarting = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (state) => {
          this.initialGuardians = state.enemies;
          this.setGameState(state);
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  /**
   * Creates a game. When avoid is given and the guardians start on exactly those cells, the
   * game is thrown away and a new one is made (a new random seed each time), so a New
   * Expedition never opens with the guardians where they stood at the start of the last game.
   */
  private createDistinctGame(
    request: CreateGameRequest,
    avoid: readonly Position[] | null,
    attemptsLeft: number,
  ): Observable<GameState> {
    return this.gameService.createGame(request).pipe(
      switchMap((state) => {
        if (!avoid || attemptsLeft <= 0 || !AppComponent.sameSpots(state.enemies, avoid)) {
          return of(state);
        }
        return this.gameService.deleteGame(state.gameId).pipe(
          catchError(() => of(undefined)),
          switchMap(() => this.createDistinctGame(request, avoid, attemptsLeft - 1)),
        );
      }),
    );
  }

  private static sameSpots(a: readonly Position[], b: readonly Position[]): boolean {
    return a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y);
  }

  private setGameState(state: GameState): void {
    this.gameState = state;
  }

  onSnapshotRequested(): void {
    this.errorMessage = null;
    this.isOfflinePreview = true;
    this.gameService
      .getOfflineSnapshot()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        this.setGameState(state);
      });
  }

  onMoveRequested(direction: Direction): void {
    if (!this.gameState || this.isMoving || this.gameState.status !== 'IN_PROGRESS') {
      return;
    }
    if (this.isOfflinePreview) {
      this.errorMessage = 'Static snapshot preview: start the Spring Boot server on port 8080 to move.';
      return;
    }

    this.isMoving = true;
    this.errorMessage = null;

    this.gameService
      .move(this.gameState.gameId, direction)
      .pipe(
        finalize(() => {
          this.isMoving = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (state) => {
          this.gameState = state;
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  onRestartRequested(): void {
    if (!this.gameState || this.isEndingAction) {
      return;
    }
    this.isEndingAction = true;
    this.errorMessage = null;

    this.gameService
      .restart(this.gameState.gameId)
      .pipe(
        finalize(() => {
          this.isEndingAction = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (state) => {
          // Same seed on the server: same guardian cells, full hearts, no gems taken, turn 0.
          this.gameState = state;
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  /**
   * End screen primary button. After a win it starts the next map of the loop
   * (catacombs -> hall -> serapeum -> necropolis -> back to the first); after a loss
   * it retries the same map exactly as before.
   */
  onEndScreenPrimaryRequested(): void {
    if (this.gameState?.status !== 'WON') {
      this.onRestartRequested();
      return;
    }
    const request = this.lastRequest;
    if (!request || this.isOfflinePreview || this.mazes.length === 0 || this.isEndingAction || this.isStarting) {
      this.onRestartRequested();
      return;
    }
    const currentIndex = this.mazes.findIndex((m) => m.id === request.mazeId);
    const next = this.mazes[(currentIndex + 1) % this.mazes.length];
    const nextRequest: CreateGameRequest = {
      playerName: request.playerName,
      mazeId: next.id,
      level: request.level,
    };
    const oldId = this.gameState.gameId;
    this.isMoving = false;
    this.isEndingAction = true;
    this.errorMessage = null;
    this.gameService
      .deleteGame(oldId)
      .pipe(
        finalize(() => {
          this.isEndingAction = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.onStartRequested(nextRequest),
        error: () => this.onStartRequested(nextRequest), // the old session may already be gone
      });
  }

  /**
   * Settings > Retry: the same game from the beginning. The server rebuilds the session with
   * the same maze, level and seed, so the guardians start on the same cells as the first time,
   * the hero has full hearts, no gem is taken and the turn counter is 0.
   */
  onRetryRequested(): void {
    if (this.isOfflinePreview) {
      this.onSnapshotRequested();
      return;
    }
    this.onRestartRequested();
  }

  /**
   * Settings > New Expedition: a fresh game with the same maze and difficulty and a new random
   * seed (a typed seed is not reused), so the guardians start on different cells than before.
   */
  onNewExpeditionRequested(): void {
    if (this.isEndingAction || this.isStarting) {
      return;
    }
    const request = this.lastRequest;
    if (!request || this.isOfflinePreview || !this.gameState) {
      this.onNewGameRequested();
      return;
    }
    const fresh: CreateGameRequest = {
      playerName: request.playerName,
      mazeId: request.mazeId,
      level: request.level,
    };
    const oldId = this.gameState.gameId;
    this.isMoving = false;
    this.isEndingAction = true;
    this.errorMessage = null;
    this.gameService
      .deleteGame(oldId)
      .pipe(
        finalize(() => {
          this.isEndingAction = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.onStartRequested(fresh, this.initialGuardians),
        error: () => this.onStartRequested(fresh, this.initialGuardians), // the old session may already be gone
      });
  }

  /** Settings > Main Menu: back to the start screen. */
  onNewGameRequested(): void {
    const activeId = this.gameState?.gameId;
    if (!activeId || this.isOfflinePreview) {
      this.gameState = null;
      this.isOfflinePreview = false;
      this.onDarkModeChange(false);
      this.errorMessage = null;
      return;
    }

    this.isEndingAction = true;
    this.gameService
      .deleteGame(activeId)
      .pipe(
        finalize(() => {
          this.isEndingAction = false;
          this.gameState = null;
          this.onDarkModeChange(false);
          this.errorMessage = null;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        error: () => {
          // Returning to start screen even if session already expired
        },
      });
  }

  dismissError(): void {
    this.errorMessage = null;
  }
}
