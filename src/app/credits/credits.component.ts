import { Component, output } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-credits',
  // Ionic's class for filling the modal. Without it, the content is squashed under the header.
  host: { class: 'ion-page' },
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Credits</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="closed.emit()">Close</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <h2>Compass</h2>
      <p>
        "<a href="https://skfb.ly/oU9Hv" target="_blank" rel="noopener">Fantasy Compass</a>" by Mikołaj Michalak
        (Nillusion) is licensed under
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener"
          >Creative Commons Attribution</a
        >.
      </p>
      <p>
        It was changed for this app: one colour version was kept, its cables and a side knob were removed, and its
        textures were shrunk.
      </p>

      <h2>Lighting</h2>
      <p>
        <a href="https://polyhaven.com/a/venice_sunset" target="_blank" rel="noopener">Venice Sunset</a> from Poly
        Haven.
      </p>

      <h2>Lettering</h2>
      <p>
        <a href="https://fonts.google.com/specimen/IM+Fell+English+SC" target="_blank" rel="noopener"
          >IM Fell English SC</a
        >
        by Igino Marini, under the
        <a href="https://openfontlicense.org/" target="_blank" rel="noopener">SIL Open Font License</a>.
      </p>
    </ion-content>
  `,
  imports: [IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar],
})
export class CreditsComponent {
  readonly closed = output();
}
