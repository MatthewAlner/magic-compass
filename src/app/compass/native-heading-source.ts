import type { CapgoCompassPlugin } from '@capgo/capacitor-compass';

import type { Heading, SensorProblem } from './compass-reading';
import type { SensorSource, StopWatching } from './sensor-source';

export type NativeCompass = Pick<CapgoCompassPlugin, 'addListener' | 'startListening' | 'stopListening'>;

export class NativeHeadingSource implements SensorSource<Heading> {
  // The plugin corrects for true north on iOS only.
  private readonly north: Heading['north'];

  constructor(
    private readonly compass: NativeCompass,
    platform: string,
  ) {
    this.north = platform === 'ios' ? 'true' : 'magnetic';
  }

  watch(report: (update: Heading | SensorProblem) => void): StopWatching {
    let isStopped = false;
    const reportUnlessStopped = (update: Heading | SensorProblem) => {
      if (!isStopped) {
        report(update);
      }
    };
    const starting = this.start(reportUnlessStopped);

    return async () => {
      isStopped = true;
      // Stopping before the plugin has finished starting would leave the compass running.
      const listener = await starting;
      await this.compass.stopListening();
      await listener?.remove();
    };
  }

  private async start(report: (update: Heading | SensorProblem) => void) {
    try {
      const listener = await this.compass.addListener('headingChange', ({ value }) => {
        if (Number.isFinite(value)) {
          report({ degrees: value, north: this.north });
        }
      });
      await this.compass.startListening({ minHeadingChange: 1 }).catch(() => report('unavailable'));
      return listener;
    } catch {
      report('unavailable');
      return null;
    }
  }
}
