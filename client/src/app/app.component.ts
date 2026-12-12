import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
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
} from './models/game.models';
import { GameService } from './services/game.service';
import { SoundService } from './services/sound.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GameMenuComponent, HudComponent, MazeBoardComponent, StartScreenComponent, EndScreenComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  private readonly gameService = inject(GameService);
  private readonly soundService = inject(SoundService);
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

  onStartRequested(request: CreateGameRequest): void {
    // Inside the ENTER click gesture, so autoplay policies allow the ambience.
    this.soundService.startAmbience();
    this.lastRequest = request;
    this.isStarting = true;
    this.isOfflinePreview = false;
    this.errorMessage = null;

    this.gameService
      .createGame(request)
      .pipe(
        finalize(() => {
          this.isStarting = false;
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

  onSnapshotRequested(): void {
    this.errorMessage = null;
    this.isOfflinePreview = true;
    this.gameService
      .getOfflineSnapshot()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        this.gameState = state;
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
          this.gameState = state;
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
        },
      });
  }

  /** Settings > Retry: the same game from the beginning. */
  onRetryRequested(): void {
    if (this.isOfflinePreview) {
      this.onSnapshotRequested();
      return;
    }
    this.onRestartRequested();
  }

  /** Settings > New Expedition: a fresh game with the same maze and difficulty (a new seed unless one was typed). */
  onNewExpeditionRequested(): void {
    const request = this.lastRequest;
    if (!request || this.isOfflinePreview || !this.gameState || this.isEndingAction) {
      this.onNewGameRequested();
      return;
    }
    const fresh: CreateGameRequest = {
      playerName: request.playerName,
      mazeId: request.mazeId,
      level: request.level,
    };
    const oldId = this.gameState.gameId;
    this.isEndingAction = true;
    this.gameService
      .deleteGame(oldId)
      .pipe(
        finalize(() => {
          this.isEndingAction = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.onStartRequested(fresh),
        error: () => this.onStartRequested(fresh), // the old session may already be gone
      });
  }

  /** Settings > Main Menu: back to the start screen. */
  onNewGameRequested(): void {
    const activeId = this.gameState?.gameId;
    if (!activeId || this.isOfflinePreview) {
      this.soundService.stopAll();
      this.gameState = null;
      this.isOfflinePreview = false;
      this.darkMode = false;
      this.errorMessage = null;
      return;
    }

    this.isEndingAction = true;
    this.gameService
      .deleteGame(activeId)
      .pipe(
        finalize(() => {
          this.soundService.stopAll();
          this.isEndingAction = false;
          this.gameState = null;
          this.darkMode = false;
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
