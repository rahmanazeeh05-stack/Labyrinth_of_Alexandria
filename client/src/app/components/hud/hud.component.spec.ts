import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { GameEvent, Hud } from '../../models/game.models';
import { GameEventService } from '../../services/game-event.service';
import { HudComponent } from './hud.component';

describe('HudComponent', () => {
  let fixture: ComponentFixture<HudComponent>;
  let eventService: GameEventService;

  const sampleHud: Hud = {
    lives: 3,
    x: 4,
    y: 7,
    turn: 12,
    gems: 2,
    level: 'HARD',
    bearingDeg: 135,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HudComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HudComponent);
    eventService = TestBed.inject(GameEventService);
    fixture.detectChanges();
  });

  it('should stay hidden until GameEventService emits a HUD update', () => {
    const header = fixture.nativeElement.querySelector('header.hud-corners');
    expect(header).toBeNull();
  });

  it('should display lives, coords, turn, rotated compass, gems, and level from events', () => {
    const events: GameEvent[] = [{ type: 'HeroMoved', turn: 12 }];
    eventService.emitTurnUpdate(sampleHud, events);
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    const lostHearts = root.querySelectorAll('.hearts svg.heart-lost');
    expect(lostHearts.length).toBe(2);
    expect(root.querySelector('.coords-txt')?.textContent?.trim()).toBe('X:4 Y:7');
    expect(root.querySelector('.bearing-txt')?.textContent?.trim()).toBe('135°');
    expect(root.querySelector('.gems-turn')?.textContent).toContain('2 · T12');
    expect(root.querySelector('.level-tag')?.textContent?.trim()).toBe('HARD');

    const needle = root.querySelector('.compass-needle') as SVGGElement | null;
    expect(needle?.style.transform).toBe('rotate(135deg)');
  });

  it('should apply and clear event reaction classes for LifeLost and GemCollected', fakeAsync(() => {
    eventService.emitTurnUpdate(sampleHud, [{ type: 'LifeLost', turn: 12 }]);
    fixture.detectChanges();

    const header: HTMLElement | null = fixture.nativeElement.querySelector('header.hud-corners');
    expect(header?.classList.contains('react-life-lost')).toBeTrue();

    tick(900);
    fixture.detectChanges();
    expect(header?.classList.contains('react-life-lost')).toBeFalse();

    eventService.emitTurnUpdate({ ...sampleHud, lives: 4, gems: 3 }, [
      { type: 'GemCollected', turn: 13 },
    ]);
    fixture.detectChanges();
    expect(header?.classList.contains('react-gem')).toBeTrue();

    tick(900);
  }));
});
