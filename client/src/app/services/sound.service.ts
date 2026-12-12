import { Injectable } from '@angular/core';
import { Subscription } from 'rxjs';
import { AudioSettingsService } from './audio-settings.service';
import { GameEventService } from './game-event.service';

/**
 * All game sounds, driven only by the backend event stream (another
 * observer on GameEventService.events$; the domain is untouched).
 *
 * Mapping (only files that exist in client/public/sounds):
 *   game start (ENTER click)     -> ambience-dungeon-loop.mp3 (loop, fade-in, ~0.25)
 *   HeroMoved                    -> footsteps-boots.mp3 / footsteps-stone-loop.mp3 (alternating)
 *   GemCollected                 -> item-pickup.mp3
 *   LifeLost cause ENEMY         -> guardian-roar.mp3 + hurt.mp3
 *   LifeLost cause WELL          -> hurt.mp3
 *   TeleportedThroughLoophole    -> (no whoosh file exists: silent)
 *   GameEnded WON                -> victory.mp3, ambience stops
 *   GameEnded LOST               -> game-over.mp3 + guardian-roar.mp3, ambience stops
 *   lantern raise/lower          -> (no click file exists: silent)
 * Unused files: breathing-heavy.mp3, guardian-breathing.mp3,
 * guardian-footstep.mp3, sword-slash.mp3, woman-hurt.mp3.
 *
 * Audio starts only from the ENTER user gesture; every play() rejection is
 * caught. Sounds never gate input or API calls. The mute toggle (HUD)
 * persists in localStorage; default is sound on.
 */
@Injectable({ providedIn: 'root' })
export class SoundService {
  private eventsSubscription: Subscription | null = null;
  private ambience: HTMLAudioElement | null = null;
  private ambienceFade: ReturnType<typeof setInterval> | null = null;
  private readonly oneShots = new Set<HTMLAudioElement>();
  private stepVariant = false;
  private disposed = false;

  muted = false;

  constructor(
    private readonly gameEvents: GameEventService,
    private readonly audioSettings: AudioSettingsService,
  ) {
    try {
      this.muted = localStorage.getItem('labyrinth-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Starts the looping ambience. Call from the ENTER click (a user gesture). */
  startAmbience(): void {
    this.ensureSubscribed();
    if (!this.ambience) {
      this.ambience = new Audio('/sounds/ambience-dungeon-loop.mp3');
      this.ambience.loop = true;
      this.ambience.volume = 0;
      this.ambience.muted = this.muted;
    }
    this.playElement(this.ambience);
    this.fadeAmbienceTo(0.25);
  }

  /** Pauses ambience and every one-shot (New Expedition). */
  stopAll(): void {
    this.stopAmbienceFade();
    if (this.ambience) {
      this.ambience.pause();
      this.ambience.currentTime = 0;
    }
    for (const audio of this.oneShots) {
      audio.pause();
    }
    this.oneShots.clear();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.audioSettings.soundMuted = muted;
    try {
      localStorage.setItem('labyrinth-muted', muted ? '1' : '0');
    } catch {
      // storage unavailable: the in-memory flag still applies this session
    }
    if (this.ambience) {
      this.ambience.muted = muted;
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Unsubscribes from the event stream and stops everything. */
  dispose(): void {
    this.disposed = true;
    this.eventsSubscription?.unsubscribe();
    this.eventsSubscription = null;
    this.stopAll();
    this.ambience = null;
  }

  private ensureSubscribed(): void {
    if (this.eventsSubscription || this.disposed) {
      return;
    }
    this.eventsSubscription = this.gameEvents.events$.subscribe((event) => {
      switch (event.type) {
        case 'HeroMoved':
          this.stepVariant = !this.stepVariant;
          this.playOneShot(
            this.stepVariant ? '/sounds/footsteps-boots.mp3' : '/sounds/footsteps-stone-loop.mp3',
            0.45,
          );
          break;
        case 'GemCollected':
          this.playOneShot('/sounds/item-pickup.mp3', 0.8);
          break;
        case 'LifeLost':
          if (event.cause === 'ENEMY') {
            this.playOneShot('/sounds/guardian-roar.mp3', 0.75);
          }
          this.playOneShot('/sounds/hurt.mp3', 0.9);
          break;
        case 'TeleportedThroughLoophole':
          // No whoosh file exists in public/sounds: silent by design.
          break;
        case 'GameEnded':
          if (event.status === 'WON') {
            this.playOneShot('/sounds/victory.mp3', 0.9);
            this.stopAmbience();
          } else if (event.status === 'LOST') {
            this.playOneShot('/sounds/game-over.mp3', 0.9);
            this.playOneShot('/sounds/guardian-roar.mp3', 0.65);
            this.stopAmbience();
          }
          break;
        default:
          break;
      }
    });
  }

  private playOneShot(src: string, volume: number): void {
    // Either mute switch silences one-shots (ours or main's audio toggles).
    if (this.muted || this.audioSettings.soundMuted || this.disposed) {
      return;
    }
    const audio = new Audio(src);
    audio.volume = volume;
    this.oneShots.add(audio);
    audio.addEventListener('ended', () => this.oneShots.delete(audio), { once: true });
    this.playElement(audio);
  }

  private playElement(audio: HTMLAudioElement): void {
    audio.play().catch(() => {
      // Autoplay policy or missing file: silence is acceptable, never an error.
    });
  }

  private fadeAmbienceTo(target: number): void {
    this.stopAmbienceFade();
    if (!this.ambience) {
      return;
    }
    this.ambienceFade = setInterval(() => {
      if (!this.ambience) {
        this.stopAmbienceFade();
        return;
      }
      const next = Math.min(target, this.ambience.volume + 0.025);
      this.ambience.volume = next;
      if (next >= target) {
        this.stopAmbienceFade();
      }
    }, 100);
  }

  private stopAmbience(): void {
    this.stopAmbienceFade();
    if (this.ambience) {
      this.ambience.pause();
      this.ambience.volume = 0;
    }
  }

  private stopAmbienceFade(): void {
    if (this.ambienceFade !== null) {
      clearInterval(this.ambienceFade);
      this.ambienceFade = null;
    }
  }
}
