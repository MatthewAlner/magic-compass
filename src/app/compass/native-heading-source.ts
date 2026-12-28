import type { CapgoCompassPlugin } from '@capgo/capacitor-compass';

import type { Heading, SensorProblem } from './compass-reading';
import type { SensorSource, StopWatching } from './sensor-source';

export type NativeCompass = Pick<
  CapgoCompassPlugin,
  'addListener' | 'getCurrentHeading' | 'startListening' | 'stopListening'
>;

export class NativeHeadingSource implements SensorSource<Heading> {
  private readonly isIos: boolean;

  constructor(
    private readonly compass: NativeCompass,
    platform: string,
  ) {
    this.isIos = platform === 'ios';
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
      // Stopping before the plugin has finished starting would leave it listening.
      const listener = await starting;
      try {
        await this.compass.stopListening();
      } finally {
        await listener?.remove();
      }
    };
  }

  private async start(report: (update: Heading | SensorProblem) => void) {
    let hasNewHeading = false;
    try {
      const listener = await this.compass.addListener('headingChange', ({ value }) => {
        if (Number.isFinite(value)) {
          hasNewHeading = true;
          report(this.toHeading(value));
        }
      });
      await this.compass.startListening({ minHeadingChange: 1 }).catch(() => report('unavailable'));
      if (this.isIos) {
        void this.findExistingHeading().then(heading => {
          if (heading && !hasNewHeading) {
            report(heading);
          }
        });
      }
      return listener;
    } catch {
      report('unavailable');
      return null;
    }
  }

  /**
   * On iOS the plugin reads the compass from launch and only sends changes, so a phone lying still would look like it
   * has no compass. Android has no such reading: it makes one up until its sensors report.
   */
  private async findExistingHeading(): Promise<Heading | null> {
    try {
      const { value } = await this.compass.getCurrentHeading();
      return this.toHeading(value);
    } catch {
      return null;
    }
  }

  private toHeading(degrees: number): Heading {
    // The plugin corrects for true north on iOS only.
    return { degrees, north: this.isIos ? 'true' : 'magnetic' };
  }
}
