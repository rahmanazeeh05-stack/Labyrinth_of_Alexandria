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

describe('StartScreenComponent form', () => {
  const mazes = [
    { id: 'hall', name: 'Hall of Mirrors', width: 10, height: 9 },
    { id: 'kom-catacombs', name: 'Catacombs of Kom El-Shoqafa', width: 12, height: 9 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StartScreenComponent] }).compileComponents();
  });

  // unit tests

  it('picks the Kom maze first when the list arrives', () => {
    const c = TestBed.createComponent(StartScreenComponent).componentInstance;
    c.mazes = mazes;
    c.ngOnChanges({ mazes: new SimpleChange([], mazes, true) });
    expect(c.selectedMazeId).toBe('kom-catacombs');
  });

  it('trims the name and turns the seed into a number', () => {
    const c = TestBed.createComponent(StartScreenComponent).componentInstance;
    c.playerName = '  Sara ';
    c.seedInput = ' 42 ';
    c.selectedMazeId = 'hall';
    c.levels = ['EASY'];
    c.selectedLevel = 'EASY';
    let sent: { playerName: string; seed?: number } | null = null;
    c.startRequested.subscribe((r) => (sent = r));
    c.submit();
    expect(sent).toEqual(jasmine.objectContaining({ playerName: 'Sara', seed: 42 }));
  });

  it('leaves the seed out when it is empty or not a number', () => {
    const c = TestBed.createComponent(StartScreenComponent).componentInstance;
    c.selectedMazeId = 'hall';
    c.levels = ['EASY'];
    c.selectedLevel = 'EASY';
    const sent: object[] = [];
    c.startRequested.subscribe((r) => sent.push(r));
    c.seedInput = '';
    c.submit();
    c.seedInput = 'abc';
    c.submit();
    expect(sent.every((r) => !('seed' in r))).toBeTrue();
  });

  // higher level test with the real template

  it('shows the video and lets the player start a game with the buttons', () => {
    const fixture = TestBed.createComponent(StartScreenComponent);
    const c = fixture.componentInstance;
    c.mazes = mazes;
    c.levels = ['EASY', 'HARD'];
    c.ngOnChanges({
      mazes: new SimpleChange([], mazes, true),
      levels: new SimpleChange([], c.levels, true),
    });
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('video')).not.toBeNull();
    expect(root.querySelectorAll('.map').length).toBe(2);

    let sent: { mazeId: string; level: string } | null = null;
    c.startRequested.subscribe((r) => (sent = r));
    (root.querySelectorAll('.map')[0] as HTMLButtonElement).click();
    (root.querySelectorAll('.diff button')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    (root.querySelector('.enter') as HTMLButtonElement).click();

    expect(sent).toEqual(jasmine.objectContaining({ mazeId: 'hall', level: 'HARD' }));
  });
});
