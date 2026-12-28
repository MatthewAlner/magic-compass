import { InjectionToken } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CapgoCompass } from '@capgo/capacitor-compass';

import { BrowserHeadingSource } from './browser-heading-source';
import type { Heading } from './compass-reading';
import { NativeHeadingSource } from './native-heading-source';
import type { SensorSource } from './sensor-source';

export const HEADING_SOURCE = new InjectionToken<SensorSource<Heading>>('HEADING_SOURCE', {
  providedIn: 'root',
  factory: () =>
    Capacitor.isNativePlatform()
      ? new NativeHeadingSource(CapgoCompass, Capacitor.getPlatform())
      : new BrowserHeadingSource(),
});
