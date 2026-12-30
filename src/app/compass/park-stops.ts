import { PARKS } from '../parks/parks';
import type { ParkSelection } from '../settings/settings.service';

import { findNearestPark } from './compass-reading';
import { formatDistance } from './compass-text';
import type { Coordinates } from './direction';
import { distanceInKm } from './direction';

/** One choice in the park picker. */
export interface ParkStop {
  selection: ParkSelection;
  title: string;
  distance: string | null;
  /** Which park Nearest has found. Null for the parks themselves. */
  nearestName: string | null;
}

export function createParkStops(location: Coordinates | null): ParkStop[] {
  const nearestPark = location && findNearestPark(location);
  const measure = (park: Coordinates) => location && formatDistance(Math.round(distanceInKm(location, park)));
  return [
    {
      selection: 'nearest',
      title: 'Nearest',
      distance: nearestPark && measure(nearestPark),
      nearestName: nearestPark && nearestPark.name,
    },
    ...PARKS.map(park => ({ selection: park.id, title: park.name, distance: measure(park), nearestName: null })),
  ];
}

export function describeStop({ title, nearestName, distance }: ParkStop): string {
  return [title, nearestName, distance].filter(part => part !== null).join(', ');
}
