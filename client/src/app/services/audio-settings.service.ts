import { Injectable } from '@angular/core';

/**
 * Remembers whether the player muted the sound effects and the music.
 * Nothing plays yet: when the audio is wired later, read `soundMuted` / `musicMuted` here.
 */
@Injectable({ providedIn: 'root' })
export class AudioSettingsService {
  soundMuted = false;
  musicMuted = false;

  toggleSound(): void {
    this.soundMuted = !this.soundMuted;
  }

  toggleMusic(): void {
    this.musicMuted = !this.musicMuted;
  }
}
