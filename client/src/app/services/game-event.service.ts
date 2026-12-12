import { Injectable } from '@angular/core';
import { Observable, ReplaySubject, Subject } from 'rxjs';
import { GameEvent, Hud } from '../models/game.models';

/**
 * Event bus feeding the HUD strictly from server turn responses (no polling).
 */
@Injectable({ providedIn: 'root' })
export class GameEventService {
  private readonly eventsSubject = new Subject<GameEvent>();
  private readonly hudSubject = new ReplaySubject<Hud>(1);

  readonly events$: Observable<GameEvent> = this.eventsSubject.asObservable();
  readonly hud$: Observable<Hud> = this.hudSubject.asObservable();

  emitTurnUpdate(hud: Hud, events: readonly GameEvent[]): void {
    this.hudSubject.next(hud);
    for (const event of events) {
      this.eventsSubject.next(event);
    }
  }
}
