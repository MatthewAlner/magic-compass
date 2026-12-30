import { Component } from '@angular/core';
import { IonButton } from '@ionic/angular';

/** Matches the medallions, for buttons that sit on the compass scene. */
@Component({
  selector: 'app-brass-button',
  template: `<ion-button shape="round"><ng-content /></ion-button>`,
  styles: `
    :host {
      display: inline-block;
    }

    ion-button {
      --background: linear-gradient(#e6c683, #b98d4b);
      --background-activated: #b98d4b;
      --background-activated-opacity: 1;
      --background-focused: #f0c674;
      --background-focused-opacity: 1;
      --background-hover: #fff;
      --background-hover-opacity: 0.15;
      --color: #2b1a08;
      --color-activated: #2b1a08;
      --color-focused: #2b1a08;
      --color-hover: #2b1a08;
      --border-color: #7d5a28;
      --border-style: solid;
      --border-width: 1px;
      --box-shadow: inset 0 1px 0 rgb(255 255 255 / 50%), 0 3px 10px rgb(0 0 0 / 50%);
      --padding-start: 1.75rem;
      --padding-end: 1.75rem;
      min-height: 3rem;
      font-family: 'IM Fell English SC', serif;
      font-size: 1.25rem;
      letter-spacing: 0.02em;
      text-transform: none;
    }
  `,
  imports: [IonButton],
})
export class BrassButtonComponent {}
