import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, ReplaySubject, Subject } from 'rxjs';
import { GameEvent, Hud } from '../models/game.models';

/**
 * Event bus feeding the HUD strictly from server turn responses (no polling).
 */
@Injectable({ providedIn: 'root' })
export class GameEventService {
  private readonly eventsSubject = new Subject<GameEvent>();
  private readonly hudSubject = new ReplaySubject<Hud>(1);

  private readonly headingSubject = new BehaviorSubject<number>(0);

  readonly events$: Observable<GameEvent> = this.eventsSubject.asObservable();
  readonly hud$: Observable<Hud> = this.hudSubject.asObservable();

  /**
   * The way the explorer is looking, in compass degrees: 0 = north (up on the map), 90 = east,
   * clockwise. The board sends it every frame so the HUD compass can turn with the view.
   */
  readonly heading$: Observable<number> = this.headingSubject.asObservable();

  emitHeading(headingDeg: number): void {
    this.headingSubject.next(headingDeg);
  }

  emitTurnUpdate(hud: Hud, events: readonly GameEvent[]): void {
    this.hudSubject.next(hud);
    for (const event of events) {
      this.eventsSubject.next(event);
    }
  }
}
