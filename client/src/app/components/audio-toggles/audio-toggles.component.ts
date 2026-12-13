import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { AudioSettingsService } from '../../services/audio-settings.service';

/**
 * Round icon buttons for sound effects and music, plus a small arrow next to the music button
 * that opens the list of soundtracks. For now they only change their own look: nothing plays.
 */
@Component({
  selector: 'app-audio-toggles',
  standalone: true,
  templateUrl: './audio-toggles.component.html',
  styleUrl: './audio-toggles.component.scss',
})
export class AudioTogglesComponent {
  readonly audio = inject(AudioSettingsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  isTrackListOpen = false;

  toggleTrackList(): void {
    this.isTrackListOpen = !this.isTrackListOpen;
  }

  chooseTrack(id: string): void {
    this.audio.selectTrack(id);
    this.isTrackListOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isTrackListOpen && !this.host.nativeElement.contains(event.target as Node)) {
      this.isTrackListOpen = false;
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    this.isTrackListOpen = false;
  }
}
