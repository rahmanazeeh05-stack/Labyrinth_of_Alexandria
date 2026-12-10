import { Component, DestroyRef, OnDestroy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventType, GameEvent, Hud } from '../../models/game.models';
import { GameEventService } from '../../services/game-event.service';

const MAX_LIVES = 5;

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
  templateUrl: './hud.component.html',
  styleUrl: './hud.component.scss',
})
export class HudComponent implements OnDestroy {
  private readonly eventService = inject(GameEventService);
  private readonly destroyRef = inject(DestroyRef);

  readonly heartSlots: readonly number[] = Array.from({ length: MAX_LIVES }, (_, i) => i);
  hud: Hud | null = null;
  lastEvent: GameEvent | null = null;
  activeReaction: EventType | null = null;

  private reactionTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.eventService.hud$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((hud) => {
        this.hud = hud;
        if (hud.turn === 0) {
          this.lastEvent = null; // fresh game or restart: forget the previous game's last event
        }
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

  get compassStyle(): string {
    const deg = this.hud?.bearingDeg ?? 0;
    return `rotate(${deg}deg)`;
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
