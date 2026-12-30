import { JsonPipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/angular';
import { informationCircleOutline } from 'ionicons/icons';

import { CreditsComponent } from '../credits/credits.component';

import { CompassService } from './compass.service';

@Component({
  selector: 'app-compass',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Magic Compass</ion-title>
        <ion-buttons slot="end">
          <ion-button aria-label="Credits" (click)="isCreditsOpen.set(true)">
            <ion-icon slot="icon-only" aria-hidden="true" [icon]="creditsIcon" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      @if (compass.canStart()) {
        <ion-button (click)="compass.start()">
          {{ compass.reading().status === 'idle' ? 'Start' : 'Try again' }}
        </ion-button>
      }
      <pre>{{ compass.reading() | json }}</pre>
    </ion-content>

    <ion-modal aria-label="Credits" [isOpen]="isCreditsOpen()" (didDismiss)="isCreditsOpen.set(false)">
      <ng-template>
        <app-credits (closed)="isCreditsOpen.set(false)" />
      </ng-template>
    </ion-modal>
  `,
  imports: [
    CreditsComponent,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
    JsonPipe,
  ],
})
export class CompassPage {
  protected readonly compass = inject(CompassService);
  protected readonly isCreditsOpen = signal(false);
  protected readonly creditsIcon = informationCircleOutline;

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.compass.stop());
  }
}
