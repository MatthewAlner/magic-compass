import { InjectionToken } from '@angular/core';

/** What draws the compass. The rest of the app only knows this, so 3D code loads late and tests can go without it. */
export interface CompassView {
  /** Reports 0 to 1. Rejects if a file fails or the device can't draw 3D. */
  load(reportProgress: (fraction: number) => void): Promise<void>;
  /** Null leaves the needle where it is. */
  setPointer(degrees: number | null): void;
  setReducedMotion(isReduced: boolean): void;
  destroy(): void;
}

export type CreateCompassView = (canvas: HTMLCanvasElement) => Promise<CompassView>;

export const CREATE_COMPASS_VIEW = new InjectionToken<CreateCompassView>('CREATE_COMPASS_VIEW', {
  providedIn: 'root',
  factory: () => async canvas => (await import('./three-compass-view')).createThreeCompassView(canvas),
});
