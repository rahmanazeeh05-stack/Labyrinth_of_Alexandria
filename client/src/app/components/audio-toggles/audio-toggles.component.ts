import { Component, inject } from '@angular/core';
import { AudioSettingsService } from '../../services/audio-settings.service';

/** Two round icon buttons: sound effects and music. For now they only switch their own look. */
@Component({
  selector: 'app-audio-toggles',
  standalone: true,
  templateUrl: './audio-toggles.component.html',
  styleUrl: './audio-toggles.component.scss',
})
export class AudioTogglesComponent {
  readonly audio = inject(AudioSettingsService);
}
