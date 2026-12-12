import { Component, EventEmitter, HostListener, Output } from '@angular/core';
import { AudioTogglesComponent } from '../audio-toggles/audio-toggles.component';

/** The Settings button at the top of the screen and the menu it opens. */
@Component({
  selector: 'app-game-menu',
  standalone: true,
  imports: [AudioTogglesComponent],
  templateUrl: './game-menu.component.html',
  styleUrl: './game-menu.component.scss',
})
export class GameMenuComponent {
  @Output() readonly retryRequested = new EventEmitter<void>();
  @Output() readonly mainMenuRequested = new EventEmitter<void>();
  @Output() readonly newExpeditionRequested = new EventEmitter<void>();

  isOpen = false;

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  @HostListener('window:keydown.escape')
  close(): void {
    this.isOpen = false;
  }

  choose(output: EventEmitter<void>): void {
    this.isOpen = false;
    output.emit();
  }
}
