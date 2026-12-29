import { InjectionToken } from '@angular/core';

import type { ParkStop } from '../park-stops';
import type { Tilt } from '../tilt-source';

/** What draws the compass. The rest of the app only knows this, so 3D code loads late and tests can go without it. */
export interface CompassView {
  /** Reports 0 to 1. Rejects if a file fails or the device can't draw 3D. */
  load(reportProgress: (fraction: number) => void): Promise<void>;
  /** Null leaves the needle where it is. */
  setPointer(degrees: number | null): void;
  /** Null when the phone can't say. The compass then only leans with the thumb. */
  setTilt(tilt: Tilt | null): void;
  /** Takes canvas pixels. Returns false when the point is off the compass. */
  pressCompass(x: number, y: number): boolean;
  /** Movement since the press, as a fraction of the screen's width. */
  dragCompass(right: number, down: number): void;
  releaseCompass(): void;
  setStops(stops: readonly ParkStop[]): void;
  /** Turns the ring the short way round, or straight there before loading has finished. */
  goToStop(index: number): void;
  /** Hears about the stop the ring comes to rest on, but not the ones it passes. */
  onStopSettled(listener: (index: number) => void): void;
  /** Hears each time another medallion reaches the bottom. */
  onStopPassed(listener: () => void): void;
  pressRing(): void;
  /** Movement since the press, as a fraction of the screen's width. */
  dragRing(right: number): void;
  releaseRing(screenWidthsPerSecond: number): void;
  /** Takes canvas pixels. Returns null when the point is on no medallion. */
  findStop(x: number, y: number): number | null;
  setReducedMotion(isReduced: boolean): void;
  destroy(): void;
}

export type CreateCompassView = (canvas: HTMLCanvasElement) => Promise<CompassView>;

export const CREATE_COMPASS_VIEW = new InjectionToken<CreateCompassView>('CREATE_COMPASS_VIEW', {
  providedIn: 'root',
  factory: () => async canvas => (await import('./three-compass-view')).createThreeCompassView(canvas),
});
