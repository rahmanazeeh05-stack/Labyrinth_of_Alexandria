import { Injectable } from '@angular/core';

export interface MusicTrack {
  readonly id: string;
  readonly name: string;
  /** Path of the file, relative to the site root (the files live in client/public/music). */
  readonly file: string;
}

/** The soundtracks the player can choose from. The first one is the default. */
export const MUSIC_TRACKS: readonly MusicTrack[] = [
  { id: 'dexter', name: 'Dexter', file: 'music/Dexter - Main Title.mp3' },
  { id: 'ancient-egypt', name: 'Ancient Egypt', file: 'music/ancient egypt.mp3' },
];

const MUSIC_VOLUME = 0.45;

/**
 * Owns the background music: which soundtrack is chosen, whether it is muted, and the audio
 * element that plays it. The sound effects are not wired yet (soundMuted only keeps its state).
 *
 * Browsers do not allow sound before the player has interacted with the page, so the music
 * starts at the first click or key press, and then keeps going through every screen.
 */
@Injectable({ providedIn: 'root' })
export class AudioSettingsService {
  readonly tracks: readonly MusicTrack[] = MUSIC_TRACKS;
  soundMuted = false;
  musicMuted = false;
  selectedTrackId = MUSIC_TRACKS[0].id;

  private readonly music = new Audio();
  private unlocked = false;

  constructor() {
    this.music.loop = true;
    this.music.volume = MUSIC_VOLUME;
    this.music.preload = 'auto';
    this.music.src = encodeURI(this.selectedTrack.file);

    const unlock = (): void => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
      this.unlocked = true;
      this.syncMusic();
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
  }

  get selectedTrack(): MusicTrack {
    return this.tracks.find((t) => t.id === this.selectedTrackId) ?? this.tracks[0];
  }

  toggleSound(): void {
    this.soundMuted = !this.soundMuted;
  }

  toggleMusic(): void {
    this.musicMuted = !this.musicMuted;
    this.syncMusic();
  }

  selectTrack(id: string): void {
    if (id === this.selectedTrackId || !this.tracks.some((t) => t.id === id)) {
      return;
    }
    this.selectedTrackId = id;
    this.music.src = encodeURI(this.selectedTrack.file);
    this.syncMusic();
  }

  /** Plays or pauses the music so that it matches the mute button and the autoplay rule. */
  private syncMusic(): void {
    if (this.musicMuted || !this.unlocked) {
      this.music.pause();
      return;
    }
    // A missing file or a blocked play() must never break the game
    this.music.play()?.catch(() => undefined);
  }
}
