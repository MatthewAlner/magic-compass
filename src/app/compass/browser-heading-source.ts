import type { Heading, SensorProblem } from './compass-reading';
import { requestOrientationPermission } from './orientation-permission';
import type { SensorSource, StopWatching } from './sensor-source';

/** The usual event, plus the compass values only iPhone and iPad browsers provide. */
interface CompassOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number | null;
  webkitCompassAccuracy?: number | null;
}

/** Lets the compass be tried in a phone's browser, where the native plugin doesn't work. */
export class BrowserHeadingSource implements SensorSource<Heading> {
  watch(report: (update: Heading | SensorProblem) => void): StopWatching {
    let isStopped = false;
    const eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    const onOrientation = (event: Event) => {
      const heading = readHeading(event as CompassOrientationEvent);
      if (heading) {
        report(heading);
      }
    };

    void requestOrientationPermission().then(isGranted => {
      if (isStopped) {
        return;
      }
      if (isGranted) {
        window.addEventListener(eventName, onOrientation);
      } else {
        report('denied');
      }
    });

    return async () => {
      isStopped = true;
      window.removeEventListener(eventName, onOrientation);
    };
  }
}

function readHeading(event: CompassOrientationEvent): Heading | null {
  if (typeof event.webkitCompassHeading === 'number') {
    const isCalibrated = (event.webkitCompassAccuracy ?? 0) >= 0;
    return isCalibrated ? { degrees: event.webkitCompassHeading, north: 'magnetic' } : null;
  }
  // Alpha counts anticlockwise, and compass headings go clockwise.
  return event.absolute && event.alpha !== null ? { degrees: 360 - event.alpha, north: 'magnetic' } : null;
}
