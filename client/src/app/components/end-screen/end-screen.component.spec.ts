import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EndScreenComponent } from './end-screen.component';

describe('EndScreenComponent', () => {
  let fixture: ComponentFixture<EndScreenComponent>;
  let component: EndScreenComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EndScreenComponent] }).compileComponents();
    fixture = TestBed.createComponent(EndScreenComponent);
    component = fixture.componentInstance;
  });

  it('renders the four score values sent by the server', () => {
    component.status = 'WON';
    component.score = { gemsCollected: 2, turnsTaken: 41, livesRemaining: 1, elapsedSeconds: 87 };
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('2');
    expect(text).toContain('41');
    expect(text).toContain('1 / 5');
    expect(text).toContain('87s');
    expect(component.isVictory).toBeTrue();
  });

  it('shows the defeat title and no score cartouches when score is null', () => {
    component.status = 'LOST';
    component.score = null;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Failed');
    expect(el.textContent).toContain('You Perished in the Tomb');
    expect(el.querySelector('.cartouches')).toBeNull();
  });

  it('uses the victory chamber labels and gold primary action', () => {
    component.status = 'WON';
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Victory');
    expect(el.textContent).toContain('Next Chamber');
    expect(el.textContent).toContain('Main Menu');
    expect(el.querySelector('.lost')).toBeNull();
  });

  it('emits restartRequested when the restart button is clicked', () => {
    component.status = 'LOST';
    fixture.detectChanges();
    let emitted = false;
    component.restartRequested.subscribe(() => (emitted = true));

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn-cta')!.click();
    expect(emitted).toBeTrue();
  });

  it('emits newGameRequested when Main Menu is clicked', () => {
    component.status = 'WON';
    fixture.detectChanges();
    let emitted = false;
    component.newGameRequested.subscribe(() => (emitted = true));

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn-ghost')!.click();
    expect(emitted).toBeTrue();
  });
});
