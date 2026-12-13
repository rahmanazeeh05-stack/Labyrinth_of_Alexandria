import { Component, ElementRef, HostListener, inject, Input } from '@angular/core';
import { AudioSettingsService } from '../../services/audio-settings.service';

/**
 * Separate Music and SFX controls: mute toggles, a soundtrack picker, and volume sliders.
 * Music mute (including dungeon ambient) never silences overlay cues.
 *
 * On the start screen the panel stays collapsed behind a speaker button until the player
 * opens it. Inside the in-game settings menu, pass expandable=false to keep the controls visible.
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

  @Input() expandable = true;

  isOpen = false;
  isTrackListOpen = false;

  get panelVisible(): boolean {
    return !this.expandable || this.isOpen;
  }

  togglePanel(): void {
    this.isOpen = !this.isOpen;
    if (!this.isOpen) {
      this.isTrackListOpen = false;
    }
  }

  toggleTrackList(): void {
    this.isTrackListOpen = !this.isTrackListOpen;
  }

  chooseTrack(id: string): void {
    this.audio.selectTrack(id);
    this.isTrackListOpen = false;
  }

  onMusicVolumeInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.audio.setMusicVolume(value / 100);
  }

  onSfxVolumeInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.audio.setSfxVolume(value / 100);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.isTrackListOpen = false;
      if (this.expandable) {
        this.isOpen = false;
      }
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    this.isTrackListOpen = false;
    if (this.expandable) {
      this.isOpen = false;
    }
  }
}
