import { SimpleChange } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StartScreenComponent } from './start-screen.component';

describe('StartScreenComponent levels', () => {
  function create(): StartScreenComponent {
    const fixture = TestBed.createComponent(StartScreenComponent);
    return fixture.componentInstance;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StartScreenComponent] }).compileComponents();
  });

  it('selects the first level it receives', () => {
    const c = create();
    c.levels = ['EASY', 'MEDIUM', 'HARD', 'NIGHTMARE'];
    c.ngOnChanges({ levels: new SimpleChange([], c.levels, true) });
    expect(c.selectedLevel).toBe('EASY');
  });

  it('keeps the chosen level when the list changes and still has it', () => {
    const c = create();
    c.levels = ['EASY', 'HARD'];
    c.selectedLevel = 'HARD';
    c.ngOnChanges({ levels: new SimpleChange([], c.levels, false) });
    expect(c.selectedLevel).toBe('HARD');
  });

  it('cannot start before the levels arrive', () => {
    const c = create();
    c.selectedMazeId = 'hall';
    expect(c.canSubmit).toBeFalse();
    c.levels = ['EASY'];
    c.ngOnChanges({ levels: new SimpleChange([], c.levels, true) });
    expect(c.canSubmit).toBeTrue();
  });

  it('sends the level the player picked, also a new one', () => {
    const c = create();
    c.selectedMazeId = 'hall';
    c.levels = ['EASY', 'NIGHTMARE'];
    c.selectedLevel = 'NIGHTMARE';
    let sent = '';
    c.startRequested.subscribe((r) => (sent = r.level));
    c.submit();
    expect(sent).toBe('NIGHTMARE');
  });
});
