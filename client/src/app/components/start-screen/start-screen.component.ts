import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AudioTogglesComponent } from '../audio-toggles/audio-toggles.component';
import { CreateGameRequest, Level, MazeSummary } from '../../models/game.models';

@Component({
  selector: 'app-start-screen',
  standalone: true,
  imports: [FormsModule, AudioTogglesComponent],
  templateUrl: './start-screen.component.html',
  styleUrl: './start-screen.component.scss',
})
export class StartScreenComponent implements AfterViewInit, OnChanges {
  @Input() mazes: readonly MazeSummary[] = [];
  @Input() levels: readonly Level[] = [];
  @Input() isLoadingMazes = false;
  @Input() isStarting = false;
  @Input() errorMessage: string | null = null;

  @Output() readonly startRequested = new EventEmitter<CreateGameRequest>();
  @Output() readonly retryMazesRequested = new EventEmitter<void>();
  @Output() readonly snapshotRequested = new EventEmitter<void>();
  /** Rendering-only option (lantern-only lighting); never sent to the backend. */
  @Output() readonly darkModeChange = new EventEmitter<boolean>();

  @ViewChild('bgVideo', { static: true }) private readonly bgVideo!: ElementRef<HTMLVideoElement>;

  /** Which tab is open: the form to start a game, or the story and controls. */
  activeTab: 'play' | 'howto' = 'play';
  playerName = '';
  selectedMazeId = '';
  selectedLevel: Level = '';
  seedInput = '';
  /** Dark mode (lantern only). Default OFF; purely a client rendering option. */
  darkMode = false;

  ngAfterViewInit(): void {
    const video = this.bgVideo.nativeElement;
    // Players who asked for less motion get a still frame
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      video.pause();
      return;
    }
    // Some browsers block autoplay, the first frame is fine then
    video.play()?.catch(() => undefined);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['mazes'] && this.mazes.length > 0 && !this.selectedMazeId) {
      const preferred = this.mazes.find((m) => m.id.toLowerCase().includes('kom'));
      this.selectedMazeId = (preferred ?? this.mazes[0]).id;
    }
    if (changes['levels'] && !this.levels.includes(this.selectedLevel)) {
      this.selectedLevel = this.levels.length > 0 ? this.levels[0] : '';
    }
  }

  get canSubmit(): boolean {
    return (
      !this.isStarting &&
      !this.isLoadingMazes &&
      this.selectedMazeId.length > 0 &&
      this.selectedLevel.length > 0
    );
  }

  submit(): void {
    if (!this.canSubmit) {
      return;
    }
    const trimmedSeed = this.seedInput.trim();
    const parsedSeed = trimmedSeed.length > 0 ? Number(trimmedSeed) : undefined;
    const request: CreateGameRequest = {
      playerName: this.playerName.trim() || 'Explorer',
      mazeId: this.selectedMazeId,
      level: this.selectedLevel,
      ...(parsedSeed !== undefined && Number.isFinite(parsedSeed) ? { seed: parsedSeed } : {}),
    };
    this.startRequested.emit(request);
  }
}
