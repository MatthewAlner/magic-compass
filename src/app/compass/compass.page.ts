import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, IonModal } from '@ionic/angular';
import { informationCircleOutline } from 'ionicons/icons';

import { CreditsComponent } from '../credits/credits.component';

import { describeProblem, describeTarget, describeTurn } from './compass-text';
import { CompassService } from './compass.service';
import type { SceneState } from './scene/compass-scene.component';
import { CompassSceneComponent } from './scene/compass-scene.component';

@Component({
  selector: 'app-compass',
  template: `
    <ion-content [scrollY]="false">
      <h1 class="ion-hide-visually">Magic Compass</h1>
      <app-compass-scene
        [pointerDegrees]="compass.reading().pointerDegrees"
        [tilt]="compass.tilt()"
        (stateChange)="sceneState.set($event)"
      />

      <ion-button class="credits" fill="clear" shape="round" aria-label="Credits" (click)="isCreditsOpen.set(true)">
        <ion-icon slot="icon-only" aria-hidden="true" [icon]="creditsIcon" />
      </ion-button>

      <div class="messages">
        @if (targetText(); as text) {
          <p class="target">{{ text }}</p>
        }
        @if (turnText(); as text) {
          <p>{{ text }}</p>
        }
        <div role="status">
          @if (problemText(); as text) {
            <p>{{ text }}</p>
          }
        </div>
        @if (startText(); as text) {
          <ion-button (click)="compass.start()">{{ text }}</ion-button>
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
  imports: [CompassSceneComponent, CreditsComponent, IonButton, IonContent, IonIcon, IonModal],
})
export class CompassPage {
  protected readonly compass = inject(CompassService);
  protected readonly isCreditsOpen = signal(false);
  protected readonly creditsIcon = informationCircleOutline;
  protected readonly sceneState = signal<SceneState>('loading');

  protected readonly targetText = computed(() => describeTarget(this.compass.reading()));
  protected readonly turnText = computed(() => describeTurn(this.compass.reading().pointerDegrees));
  protected readonly problemText = computed(() => describeProblem(this.compass.reading().status));
  /** Waits for the scene to load or fail. The words are still useful without it. */
  protected readonly startText = computed(() => {
    if (this.sceneState() === 'loading' || !this.compass.canStart()) {
      return null;
    }
    return this.compass.reading().status === 'idle' ? 'Open the compass' : 'Try again';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.compass.stop());
  }
}
