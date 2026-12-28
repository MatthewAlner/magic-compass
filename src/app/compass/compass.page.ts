import { JsonPipe } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { IonButton, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { CompassService } from './compass.service';

@Component({
  selector: 'app-compass',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Magic Compass</ion-title>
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
  `,
  imports: [IonButton, IonContent, IonHeader, IonTitle, IonToolbar, JsonPipe],
})
export class CompassPage {
  protected readonly compass = inject(CompassService);

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.compass.stop());
  }
}
