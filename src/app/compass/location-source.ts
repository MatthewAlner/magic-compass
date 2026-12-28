import { InjectionToken } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';

import type { DeviceLocation, SensorProblem } from './compass-reading';
import type { SensorSource, StopWatching } from './sensor-source';

// 1 is the browser's own code. The others come from the plugin: refused, restricted, and refused to turn location on.
const DENIED_CODES: readonly unknown[] = [1, 'OS-PLUG-GLOC-0003', 'OS-PLUG-GLOC-0008', 'OS-PLUG-GLOC-0009'];

export class DeviceLocationSource implements SensorSource<DeviceLocation> {
  watch(report: (update: DeviceLocation | SensorProblem) => void): StopWatching {
    let isStopped = false;
    const reportUnlessStopped = (update: DeviceLocation | SensorProblem) => {
      if (!isStopped) {
        report(update);
      }
    };

    const starting = Geolocation.watchPosition({ enableHighAccuracy: false }, (position, error) => {
      if (position) {
        const { latitude, longitude, accuracy } = position.coords;
        reportUnlessStopped({ latitude, longitude, accuracyMetres: accuracy });
      } else {
        reportUnlessStopped(toLocationProblem(error));
      }
    }).catch((error: unknown) => {
      reportUnlessStopped(toLocationProblem(error));
      return null;
    });

    return async () => {
      isStopped = true;
      const watchId = await starting;
      if (watchId !== null) {
        await Geolocation.clearWatch({ id: watchId });
      }
    };
  }
}

export function toLocationProblem(error: unknown): SensorProblem {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return DENIED_CODES.includes(code) ? 'denied' : 'unavailable';
}

export const LOCATION_SOURCE = new InjectionToken<SensorSource<DeviceLocation>>('LOCATION_SOURCE', {
  providedIn: 'root',
  factory: () => new DeviceLocationSource(),
});
