import { Injectable } from '@angular/core';

export interface MusicTrack {
  readonly id: string;
  readonly name: string;
  /** Path of the file, relative to the site root (the files live in client/public). */
  readonly file: string;
}

/** The soundtracks the player can choose from. The first one (Dexter) is the default. */
export const MUSIC_TRACKS: readonly MusicTrack[] = [
  { id: 'dexter', name: 'Dexter', file: 'music/Dexter - Main Title.mp3' },
  { id: 'ancient-egypt', name: 'Ancient Egypt', file: 'music/ancient egypt.mp3' },
  { id: 'ambient', name: 'Dungeon Ambient', file: 'sounds/ambience-dungeon-loop.mp3' },
];

const SFX = {
  guardianBreathing: 'sounds/guardian-breathing.mp3',
  footstepsBoots: 'sounds/footsteps-boots.mp3',
  swordSlash: 'sounds/sword-slash.mp3',
  womanHurt: 'sounds/woman-hurt.mp3',
  itemPickup: 'sounds/item-pickup.mp3',
  victory: 'sounds/victory.mp3',
  gameOver: 'sounds/game-over.mp3',
} as const;

/** Pause after the slash clip ends so the hurt cry reads as a reaction. */
const HIT_HURT_GAP_MS = 140;
/** The pit cry holds its volume for a moment, then fades away completely by the end. */
const FALL_FADE_START_MS = 250;
const FALL_FADE_END_MS = 1250;
/**
 * Keep the boots loop rolling across a tiny gap (a 90-degree turn, a server
 * round-trip) so a turn-then-step does not restart the clip. A real stop
 * lasts longer than this, so the loop ends.
 */
const FOOTSTEP_STOP_GRACE_MS = 120;

/** Moderate default so the catacomb score is present without overpowering the UI. */
export const DEFAULT_MUSIC_VOLUME = 0.32;
export const DEFAULT_SFX_VOLUME = 0.72;
/** Guardian breathing sits a little under one-shots on the same effects slider. */
const BREATHING_VOLUME_RATIO = 0.72;
/** Walking boots are a quiet background layer, well under pickups and hits. */
const FOOTSTEP_VOLUME_RATIO = 0.3;

/**
 * Owns the background music and overlay effects. Music and effects use separate
 * audio elements, so a cue never pauses or replaces the soundtrack.
 *
 * Music mute (including dungeon ambient, which is a soundtrack) never silences
 * effects. The SFX mute and slider only control overlay cues.
 *
 * The music starts on its own. If the browser blocks autoplay, it starts at the very first
 * click, key press or tap (the only things browsers accept as permission), then keeps going.
 */
@Injectable({ providedIn: 'root' })
export class AudioSettingsService {
  readonly tracks: readonly MusicTrack[] = MUSIC_TRACKS;
  soundMuted = false;
  musicMuted = false;
  selectedTrackId = MUSIC_TRACKS[0].id;
  musicVolume = DEFAULT_MUSIC_VOLUME;
  sfxVolume = DEFAULT_SFX_VOLUME;

  private music = this.createPlayer(true);
  private unlocked = false;
  /** Ignores a late play() from a track that the player already replaced. */
  private playToken = 0;
  /** True while a maze is being played; the dungeon ambience replaces the menu music then. */
  private inGame = false;
  /** Track the player had selected before the game switched to the dungeon ambience. */
  private trackBeforeGame: string | null = null;
  private guardianNear = false;
  /** True while the hero is translating forward/back (not merely turning). */
  private heroWalking = false;
  private footstepStopTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly breathing = this.createPlayer(true);
  private readonly footsteps = this.createPlayer(true);
  private readonly pendingSfx = new Set<HTMLAudioElement>();
  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  private readonly fadeTimers = new Set<ReturnType<typeof setInterval>>();

  constructor() {
    this.breathing.src = encodeURI(SFX.guardianBreathing);
    this.footsteps.src = encodeURI(SFX.footstepsBoots);
    this.applySfxVolumes();
    this.loadTrack(this.selectedTrack.file);

    // Try to start the music straight away. Browsers that block autoplay refuse this, so the
    // first click, key press or tap starts it as a fallback.
    this.tryAutoplay();
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const unlock = (): void => {
      events.forEach((name) => document.removeEventListener(name, unlock));
      this.unlocked = true;
      this.syncMusic();
      this.syncBreathing();
      this.syncFootsteps();
    };
    events.forEach((name) => document.addEventListener(name, unlock, { passive: true }));
  }

  /** Music is on by default: start it now if the browser allows it. */
  private tryAutoplay(): void {
    const player = this.music;
    const token = this.playToken;
    void player.play()?.then(
      () => {
        if (token === this.playToken) {
          this.unlocked = true;
        }
      },
      () => undefined,
    );
  }

  get selectedTrack(): MusicTrack {
    return this.tracks.find((t) => t.id === this.selectedTrackId) ?? this.tracks[0];
  }

  get musicVolumePercent(): number {
    return Math.round(this.musicVolume * 100);
  }

  get sfxVolumePercent(): number {
    return Math.round(this.sfxVolume * 100);
  }

  toggleSound(): void {
    this.soundMuted = !this.soundMuted;
    if (this.soundMuted) {
      this.stopEffects();
    } else {
      this.syncBreathing();
      this.syncFootsteps();
    }
  }

  toggleMusic(): void {
    this.musicMuted = !this.musicMuted;
    this.syncMusic();
  }

  setMusicVolume(value: number): void {
    const clamped = Math.min(1, Math.max(0, value));
    this.musicVolume = clamped;
    this.music.volume = clamped;
  }

  setSfxVolume(value: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, value));
    this.applySfxVolumes();
  }

  selectTrack(id: string): void {
    if (id === this.selectedTrackId || !this.tracks.some((t) => t.id === id)) {
      return;
    }
    this.selectedTrackId = id;
    this.loadTrack(this.selectedTrack.file);
    this.syncMusic();
  }

  /**
   * The start screen plays the track the player picked (Dexter by default). Once a maze is
   * entered the dungeon ambience takes over to give the feeling that the game has begun;
   * back on the menu the earlier track returns. Dark mode does not touch the music.
   */
  setInGame(inGame: boolean): void {
    if (this.inGame === inGame) {
      return;
    }
    this.inGame = inGame;
    if (inGame) {
      this.trackBeforeGame = this.selectedTrackId;
      this.selectTrack('ambient');
      return;
    }
    const previous = this.trackBeforeGame ?? MUSIC_TRACKS[0].id;
    this.trackBeforeGame = null;
    this.selectTrack(previous);
  }

  /** Loop the breathing cue while a guardian is close; stop it when they are not. */
  setGuardianNear(near: boolean): void {
    if (this.guardianNear === near) {
      return;
    }
    this.guardianNear = near;
    this.syncBreathing();
  }

  /**
   * Boots loop while the hero walks forward or back. Turning alone does not
   * start it. A stop that lasts longer than FOOTSTEP_STOP_GRACE_MS ends it;
   * a turn that is followed immediately by another step keeps the same clip
   * playing so the loop does not hitch. Music is never paused here.
   */
  setHeroWalking(walking: boolean, immediate = false): void {
    if (walking) {
      this.heroWalking = true;
      this.clearFootstepStopTimer();
      this.syncFootsteps();
      return;
    }
    if (!this.heroWalking && this.footstepStopTimer === null && this.footsteps.paused) {
      return;
    }
    this.heroWalking = false;
    if (immediate) {
      this.clearFootstepStopTimer();
      this.syncFootsteps();
      return;
    }
    if (this.footstepStopTimer !== null) {
      return;
    }
    this.footstepStopTimer = setTimeout(() => {
      this.footstepStopTimer = null;
      this.syncFootsteps();
    }, FOOTSTEP_STOP_GRACE_MS);
  }

  playHit(): void {
    if (!this.effectsEnabled) {
      return;
    }
    const slash = this.playOneShot(SFX.swordSlash);
    if (!slash) {
      return;
    }
    let hurtQueued = false;
    const queueHurt = (): void => {
      if (hurtQueued) {
        return;
      }
      hurtQueued = true;
      this.queueTimeout(() => this.playOneShot(SFX.womanHurt), HIT_HURT_GAP_MS);
    };
    slash.addEventListener('ended', queueHurt);
    slash.addEventListener('error', queueHurt);
    this.queueTimeout(queueHurt, 1200);
  }

  /**
   * The hero drops into a pit: only her hurt cry plays (no sword slash), and it fades out
   * while she falls so it sounds like she keeps falling far below.
   */
  playFall(): void {
    const cry = this.playOneShot(SFX.womanHurt);
    if (!cry) {
      return;
    }
    const startVolume = cry.volume;
    const startedAt = performance.now();
    const fadeStartMs = FALL_FADE_START_MS;
    const fadeEndMs = FALL_FADE_END_MS;
    const timer = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      if (elapsed >= fadeEndMs || cry.ended) {
        clearInterval(timer);
        this.fadeTimers.delete(timer);
        cry.volume = 0;
        cry.pause();
        return;
      }
      if (elapsed > fadeStartMs) {
        const left = 1 - (elapsed - fadeStartMs) / (fadeEndMs - fadeStartMs);
        cry.volume = Math.max(0, startVolume * left * left);
      }
    }, 30);
    this.fadeTimers.add(timer);
  }

  playGemPickup(): void {
    this.playOneShot(SFX.itemPickup);
  }

  playVictory(): void {
    this.playOneShot(SFX.victory);
  }

  playGameOver(): void {
    this.playOneShot(SFX.gameOver);
  }

  private get effectsEnabled(): boolean {
    return this.unlocked && !this.soundMuted;
  }

  private get breathingVolume(): number {
    return this.sfxVolume * BREATHING_VOLUME_RATIO;
  }

  private get footstepVolume(): number {
    return this.sfxVolume * FOOTSTEP_VOLUME_RATIO;
  }

  private createPlayer(loop: boolean): HTMLAudioElement {
    const player = new Audio();
    player.loop = loop;
    player.preload = 'auto';
    player.volume = this.musicVolume;
    return player;
  }

  /** Stops the current file completely, then points the player at the next one. */
  private loadTrack(file: string): void {
    this.playToken += 1;
    this.music.pause();
    this.music.removeAttribute('src');
    this.music.load();

    const next = this.createPlayer(true);
    next.src = encodeURI(file);
    this.music = next;
  }

  /** Plays or pauses the music so that it matches the mute button and the autoplay rule. */
  private syncMusic(): void {
    const token = this.playToken;
    if (this.musicMuted || !this.unlocked) {
      this.music.pause();
      return;
    }
    const player = this.music;
    void player.play()?.catch(() => undefined).then(() => {
      if (token !== this.playToken) {
        player.pause();
        player.removeAttribute('src');
        player.load();
      }
    });
  }

  private syncBreathing(): void {
    if (!this.guardianNear || !this.effectsEnabled) {
      this.breathing.pause();
      return;
    }
    if (this.breathing.paused) {
      this.breathing.currentTime = 0;
      this.breathing.loop = true;
      this.breathing.volume = this.breathingVolume;
      void this.breathing.play()?.catch(() => undefined);
    }
  }

  private syncFootsteps(): void {
    const keepThroughGrace = this.footstepStopTimer !== null;
    const shouldPlay = this.effectsEnabled && (this.heroWalking || keepThroughGrace);
    this.footsteps.loop = true;
    this.footsteps.volume = this.footstepVolume;
    if (!shouldPlay) {
      this.footsteps.pause();
      this.footsteps.currentTime = 0;
      return;
    }
    if (this.footsteps.paused) {
      void this.footsteps.play()?.catch(() => undefined);
    }
  }

  private clearFootstepStopTimer(): void {
    if (this.footstepStopTimer === null) {
      return;
    }
    clearTimeout(this.footstepStopTimer);
    this.footstepStopTimer = null;
  }

  /** One-shot overlay. Never loops, never touches the music element. */
  private playOneShot(file: string): HTMLAudioElement | null {
    if (!this.effectsEnabled) {
      return null;
    }
    const sfx = new Audio(encodeURI(file));
    sfx.loop = false;
    sfx.volume = this.sfxVolume;
    this.pendingSfx.add(sfx);
    const release = (): void => {
      this.pendingSfx.delete(sfx);
    };
    sfx.addEventListener('ended', release);
    sfx.addEventListener('error', release);
    void sfx.play()?.catch(release);
    return sfx;
  }

  private queueTimeout(action: () => void, delayMs: number): void {
    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      action();
    }, delayMs);
    this.pendingTimers.add(timer);
  }

  private stopEffects(): void {
    this.clearFootstepStopTimer();
    this.breathing.pause();
    this.breathing.currentTime = 0;
    this.footsteps.pause();
    this.footsteps.currentTime = 0;
    this.pendingTimers.forEach((timer) => clearTimeout(timer));
    this.pendingTimers.clear();
    this.fadeTimers.forEach((timer) => clearInterval(timer));
    this.fadeTimers.clear();
    this.pendingSfx.forEach((sfx) => {
      sfx.pause();
      sfx.loop = false;
      sfx.removeAttribute('src');
    });
    this.pendingSfx.clear();
  }

  private applySfxVolumes(): void {
    this.breathing.volume = this.breathingVolume;
    this.footsteps.volume = this.footstepVolume;
    this.pendingSfx.forEach((sfx) => {
      sfx.volume = this.sfxVolume;
    });
  }
}
