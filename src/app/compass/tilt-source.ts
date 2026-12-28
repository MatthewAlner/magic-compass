import { InjectionToken } from '@angular/core';

import type { SensorProblem } from './compass-reading';
import { toRadians } from './direction';
import { requestOrientationPermission } from './orientation-permission';
import type { SensorSource, StopWatching } from './sensor-source';

/** In radians. */
export interface Tilt {
  /** 0 is flat on its back, and a quarter turn is upright. */
  pitch: number;
  /** Positive when tipped to the right. */
  roll: number;
}

/** Works from which way is up, because the event's own angles jump when the phone is near upright. */
export function tiltFromOrientation(betaDegrees: number, gammaDegrees: number): Tilt {
  const beta = toRadians(betaDegrees);
  const gamma = toRadians(gammaDegrees);
  const upX = -Math.cos(beta) * Math.sin(gamma);
  const upY = Math.sin(beta);
  const upZ = Math.cos(beta) * Math.cos(gamma);
  return { pitch: Math.atan2(upY, Math.hypot(upX, upZ)), roll: -Math.asin(upX) };
}

/** Used in the native apps too, because the compass plugin only reports the heading. */
export class BrowserTiltSource implements SensorSource<Tilt> {
  watch(report: (update: Tilt | SensorProblem) => void): StopWatching {
    let isStopped = false;
    const onOrientation = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (typeof beta === 'number' && typeof gamma === 'number') {
        report(tiltFromOrientation(beta, gamma));
      }
    };

    void requestOrientationPermission().then(isGranted => {
      if (isStopped) {
        return;
      }
      if (isGranted) {
        window.addEventListener('deviceorientation', onOrientation);
      } else {
        report('denied');
      }
    });

    return async () => {
      isStopped = true;
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }
}

export const TILT_SOURCE = new InjectionToken<SensorSource<Tilt>>('TILT_SOURCE', {
  providedIn: 'root',
  factory: () => new BrowserTiltSource(),
});
