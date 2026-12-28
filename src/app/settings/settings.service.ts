import { Service, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import type { ParkId } from '../parks/parks';
import { PARKS } from '../parks/parks';

export type ParkSelection = 'nearest' | ParkId;

const PARK_SELECTION_KEY = 'parkSelection';

@Service()
export class SettingsService {
  private readonly currentParkSelection = signal<ParkSelection>('nearest');
  readonly parkSelection = this.currentParkSelection.asReadonly();

  /** Never rejects: it runs during startup, where an error would stop the app from opening. */
  async load(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: PARK_SELECTION_KEY });
      const savedPark = PARKS.find(park => park.id === value);
      this.currentParkSelection.set(savedPark?.id ?? 'nearest');
    } catch (error) {
      console.error('Could not load the saved park selection', error);
    }
  }

  /** Applies the selection straight away, and rejects if it can't be saved for next time. */
  async selectPark(selection: ParkSelection): Promise<void> {
    this.currentParkSelection.set(selection);
    await Preferences.set({ key: PARK_SELECTION_KEY, value: selection });
  }
}
