import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnDestroy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventType, GameEvent, Hud } from '../../models/game.models';
import { GameEventService } from '../../services/game-event.service';

const MAX_LIVES = 5;

/** Dev-only (?perf=1): trace HUD lives per update. */
const PERF = new URLSearchParams(window.location.search).get('perf') === '1';

const EVENT_LABELS: Readonly<Record<EventType, string>> = {
  HeroMoved: 'Stepped forward',
  LifeLost: 'Life lost!',
  GemSpawned: 'A scarab gem glinted nearby',
  GemCollected: 'Scarab gem collected (+1 life)',
  TeleportedThroughLoophole: 'Pulled through a loophole!',
  EnemyMoved: 'Guardians shifted in the dark',
  GameEnded: 'Expedition ended',
};

@Component({
  selector: 'app-hud',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './hud.component.html',
  styleUrl: './hud.component.scss',
})
export class HudComponent implements OnDestroy {
  private readonly eventService = inject(GameEventService);
  private readonly destroyRef = inject(DestroyRef);

  readonly heartSlots: readonly number[] = Array.from({ length: MAX_LIVES }, (_, i) => i);
  hud: Hud | null = null;
  lastEvent: GameEvent | null = null;
  /** The way the explorer looks, compass degrees (0 = north, clockwise). */
  headingDeg = 0;
  activeReaction: EventType | null = null;

  private needleDeg = 0;
  private reactionTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.eventService.hud$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((hud) => {
        this.hud = hud;
        if (PERF) {
          console.info(`[lives] HUD shows lives=${hud.lives}`);
        }
        this.updateNeedle();
        if (hud.turn === 0) {
          this.lastEvent = null; // fresh game or restart: forget the previous game's last event
        }
      });

    this.eventService.heading$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((heading) => {
        this.headingDeg = heading;
        this.updateNeedle();
      });

    this.eventService.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        this.lastEvent = event;
        this.triggerReaction(event.type);
      });
  }

  ngOnDestroy(): void {
    if (this.reactionTimer !== null) {
      clearTimeout(this.reactionTimer);
    }
  }

  /**
   * The needle shows where the exit is compared with where the explorer looks:
   * straight up = the exit is dead ahead, right = to the right, down = behind.
   * The server sends the exit's compass bearing (north = 0); the view's heading is taken off it.
   */
  get relativeBearingDeg(): number {
    const bearing = this.hud?.bearingDeg ?? 0;
    return (((bearing - this.headingDeg) % 360) + 360) % 360;
  }

  get compassStyle(): string {
    return `rotate(${this.needleDeg}deg)`;
  }

  /** Unwraps against the last angle so the needle never spins the long way round at 0 / 360. */
  private updateNeedle(): void {
    const target = this.relativeBearingDeg;
    let diff = target - (((this.needleDeg % 360) + 360) % 360);
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    this.needleDeg += diff;
  }

  /** The exit's compass direction as a letter (N, NE, E ...), shown under the compass. */
  get exitCardinal(): string {
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const bearing = ((this.hud?.bearingDeg ?? 0) % 360 + 360) % 360;
    return names[Math.round(bearing / 45) % 8];
  }

  get eventLabel(): string | null {
    return this.lastEvent ? EVENT_LABELS[this.lastEvent.type] : null;
  }

  private triggerReaction(type: EventType): void {
    if (type !== 'LifeLost' && type !== 'GemCollected' && type !== 'TeleportedThroughLoophole' && type !== 'GameEnded') {
      return;
    }
    this.activeReaction = type;
    if (this.reactionTimer !== null) {
      clearTimeout(this.reactionTimer);
    }
    this.reactionTimer = setTimeout(() => {
      this.activeReaction = null;
    }, 900);
  }
}
