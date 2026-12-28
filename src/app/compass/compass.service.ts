import { Service, computed, inject, signal } from '@angular/core';

import { SettingsService } from '../settings/settings.service';

import type { DeviceLocation, Heading, SensorProblem, SensorState } from './compass-reading';
import { createCompassReading } from './compass-reading';
import { HEADING_SOURCE } from './heading-source';
import { LOCATION_SOURCE } from './location-source';
import type { StopWatching } from './sensor-source';
import type { Tilt } from './tilt-source';
import { TILT_SOURCE } from './tilt-source';

const HEADING_TIMEOUT_MS = 5000;

@Service()
export class CompassService {
  private readonly settings = inject(SettingsService);
  private readonly locationSource = inject(LOCATION_SOURCE);
  private readonly headingSource = inject(HEADING_SOURCE);
  private readonly tiltSource = inject(TILT_SOURCE);

  private readonly isStarted = signal(false);
  private readonly location = signal<SensorState<DeviceLocation>>('waiting');
  private readonly heading = signal<SensorState<Heading>>('waiting');

  private readonly currentTilt = signal<Tilt | null>(null);
  /** Only for show, so it's null rather than a problem when the phone can't say. */
  readonly tilt = this.currentTilt.asReadonly();

  /** Changes with every start and stop, so a start that had to wait can tell it's been overtaken. */
  private session = 0;
  private activeWatches: StopWatching[] = [];
  private stopping: Promise<unknown> | null = null;
  private headingTimeout: ReturnType<typeof setTimeout> | undefined;

  readonly reading = computed(() =>
    createCompassReading({
      isStarted: this.isStarted(),
      location: this.location(),
      heading: this.heading(),
      selection: this.settings.parkSelection(),
    }),
  );
  readonly canStart = computed(() => !['waiting', 'ready'].includes(this.reading().status));

  /** Call this directly from a tap: iPhone browsers won't share the heading otherwise. */
  async start(): Promise<void> {
    if (!this.canStart()) {
      return;
    }
    const session = this.reset(true);
    // Skipping the wait when there's nothing to stop keeps the first start within the tap.
    if (this.stopping) {
      await this.stopping;
      if (session !== this.session) {
        return;
      }
    }
    this.activeWatches = [
      this.headingSource.watch(update => this.heading.set(update)),
      this.tiltSource.watch(update => this.currentTilt.set(typeof update === 'object' ? update : null)),
      this.locationSource.watch(update => this.updateLocation(update)),
    ];
  }

  async stop(): Promise<void> {
    this.reset(false);
    await this.stopping;
  }

  private reset(isStarted: boolean): number {
    clearTimeout(this.headingTimeout);
    this.headingTimeout = undefined;
    this.stopActiveWatches();
    this.isStarted.set(isStarted);
    this.location.set('waiting');
    this.heading.set('waiting');
    this.currentTilt.set(null);
    return ++this.session;
  }

  private stopActiveWatches(): void {
    if (this.activeWatches.length === 0) {
      return;
    }
    const stopping = Promise.allSettled(this.activeWatches.map(stopWatching => stopWatching())).then(() => {
      if (this.stopping === stopping) {
        this.stopping = null;
      }
    });
    this.stopping = stopping;
    this.activeWatches = [];
  }

  private updateLocation(update: DeviceLocation | SensorProblem): void {
    // A distant park's direction barely changes, so the last position beats none.
    const hasPosition = typeof this.location() === 'object';
    if (typeof update === 'string' && hasPosition) {
      return;
    }
    this.location.set(update);
    if (typeof update === 'object' && !hasPosition) {
      this.giveUpOnSilentCompass();
    }
  }

  /** Devices without a compass often say nothing. By the first location, any permission prompts are out of the way. */
  private giveUpOnSilentCompass(): void {
    this.headingTimeout = setTimeout(() => {
      if (this.heading() === 'waiting') {
        this.heading.set('unavailable');
      }
    }, HEADING_TIMEOUT_MS);
  }
}
