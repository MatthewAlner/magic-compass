import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, IonModal } from '@ionic/angular';
import { informationCircleOutline } from 'ionicons/icons';

import { BrassButtonComponent } from '../brass-button/brass-button.component';
import { CreditsComponent } from '../credits/credits.component';
import type { ParkSelection } from '../settings/settings.service';
import { SettingsService } from '../settings/settings.service';

import { describeProblem, describeTarget, describeTurn } from './compass-text';
import { CompassService } from './compass.service';
import { ParkPickerComponent } from './park-picker.component';
import { createParkStops } from './park-stops';
import type { SceneState } from './scene/compass-scene.component';
import { CompassSceneComponent } from './scene/compass-scene.component';

@Component({
  selector: 'app-compass',
  template: `
    <ion-content [scrollY]="false">
      <h1 class="visually-hidden">Magic Compass</h1>
      <app-compass-scene
        [attr.inert]="isCovered() ? '' : null"
        [pointerDegrees]="compass.reading().pointerDegrees"
        [tilt]="compass.tilt()"
        [stops]="stops()"
        [selection]="compass.reading().selection"
        (selectionChange)="choosePark($event)"
        (stateChange)="sceneState.set($event)"
      />

      @if (isCovered()) {
        <div class="cover">
          <app-brass-button (click)="compass.start()">Open the compass</app-brass-button>
        </div>
      }

      <ion-button class="credits" fill="clear" shape="round" aria-label="Credits" (click)="isCreditsOpen.set(true)">
        <ion-icon slot="icon-only" aria-hidden="true" [icon]="creditsIcon" />
      </ion-button>

      <div class="messages">
        <app-park-picker
          [attr.inert]="isCovered() ? '' : null"
          [stops]="stops()"
          [selection]="compass.reading().selection"
          (selectionChange)="choosePark($event)"
        />
        <div class="directions" [class.visually-hidden]="sceneState() !== 'failed'">
          @if (targetText(); as text) {
            <p class="target">{{ text }}</p>
          }
          @if (turnText(); as text) {
            <p>{{ text }}</p>
          }
        </div>
        <div role="status">
          @if (hasSaveFailed()) {
            <p>Your choice won't be remembered next time.</p>
          }
        </div>
        <div role="status">
          @if (problemText(); as text) {
            <p>{{ text }}</p>
          }
        </div>
        @if (startText(); as text) {
          <app-brass-button (click)="compass.start()">{{ text }}</app-brass-button>
        }
      </div>
    </ion-content>

    <ion-modal aria-label="Credits" [isOpen]="isCreditsOpen()" (didDismiss)="isCreditsOpen.set(false)">
      <ng-template>
        <app-credits (closed)="isCreditsOpen.set(false)" />
      </ng-template>
    </ion-modal>
  `,
  styles: `
    .cover {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgb(30 22 18 / 70%);
    }

    .credits {
      position: absolute;
      top: calc(var(--ion-safe-area-top, 0px) + 0.5rem);
      right: calc(var(--ion-safe-area-right, 0px) + 0.5rem);
      --background: rgb(30 22 18 / 85%);
      --color: #fff;
    }

    .messages {
      position: absolute;
      bottom: calc(var(--ion-safe-area-bottom, 0px) + 1.5rem);
      left: 50%;
      width: max-content;
      max-width: calc(100% - 2rem);
      transform: translateX(-50%);
      text-align: center;
      /* Lets swipes between the messages reach the ring. */
      pointer-events: none;

      app-brass-button {
        pointer-events: auto;
      }

      p {
        margin: 0 0 0.5rem;
        padding: 0.375rem 1rem;
        border-radius: 1.25rem;
        background: rgb(30 22 18 / 85%);
        color: #fff;
      }

      .target {
        font-size: 1.25rem;
        font-weight: 600;
      }
    }
  `,
  imports: [
    BrassButtonComponent,
    CompassSceneComponent,
    CreditsComponent,
    IonButton,
    IonContent,
    IonIcon,
    IonModal,
    ParkPickerComponent,
  ],
})
export class CompassPage {
  protected readonly compass = inject(CompassService);
  private readonly settings = inject(SettingsService);
  protected readonly isCreditsOpen = signal(false);
  protected readonly creditsIcon = informationCircleOutline;
  protected readonly sceneState = signal<SceneState>('loading');
  protected readonly hasSaveFailed = signal(false);

  /** On its own, because the reading changes with every turn of the phone and the location rarely does. */
  private readonly location = computed(() => this.compass.reading().location);
  protected readonly stops = computed(() => createParkStops(this.location()));
  protected readonly targetText = computed(() => describeTarget(this.compass.reading()));
  protected readonly turnText = computed(() => describeTurn(this.compass.reading().pointerDegrees));
  protected readonly problemText = computed(() => describeProblem(this.compass.reading().status));
  /** Nothing can be used until the opening tap. Without a scene there's nothing to cover, only words. */
  protected readonly isCovered = computed(
    () => this.sceneState() === 'ready' && this.compass.reading().status === 'idle',
  );
  /** Waits for the scene to load or fail. The words are still useful without it. */
  protected readonly startText = computed(() => {
    if (this.sceneState() === 'loading' || this.isCovered() || !this.compass.canStart()) {
      return null;
    }
    return this.compass.reading().status === 'idle' ? 'Open the compass' : 'Try again';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.compass.stop());
  }

  protected async choosePark(selection: ParkSelection): Promise<void> {
    this.hasSaveFailed.set(false);
    try {
      await this.settings.selectPark(selection);
    } catch (error) {
      console.error('Could not save the park selection', error);
      this.hasSaveFailed.set(true);
    }
  }
}
