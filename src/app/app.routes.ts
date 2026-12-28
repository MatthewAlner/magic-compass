import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./compass/compass.page').then(m => m.CompassPage),
  },
];
