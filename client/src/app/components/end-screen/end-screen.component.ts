import { Component, EventEmitter, Input, Output } from '@angular/core';
import { GameStatus, Score } from '../../models/game.models';

@Component({
  selector: 'app-end-screen',
  standalone: true,
  templateUrl: './end-screen.component.html',
  styleUrl: './end-screen.component.scss',
})
export class EndScreenComponent {
  @Input({ required: true }) status!: Exclude<GameStatus, 'IN_PROGRESS'>;
  @Input() score: Score | null = null;
  @Input() isBusy = false;

  @Output() readonly restartRequested = new EventEmitter<void>();
  @Output() readonly newGameRequested = new EventEmitter<void>();

  get isVictory(): boolean {
    return this.status === 'WON';
  }
}
