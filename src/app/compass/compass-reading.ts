import type { Park, ParkId } from '../parks/parks';
import { PARKS } from '../parks/parks';
import type { ParkSelection } from '../settings/settings.service';

import type { Coordinates } from './direction';
import { bearingInDegrees, distanceInKm, toWholeDegrees } from './direction';

export interface DeviceLocation extends Coordinates {
  accuracyMetres: number;
}

export interface Heading {
  degrees: number;
  north: 'true' | 'magnetic';
}

export type SensorProblem = 'denied' | 'unavailable';
export type SensorState<Value> = Value | 'waiting' | SensorProblem;

export type CompassStatus = 'idle' | 'waiting' | 'ready' | `${'location' | 'heading'}-${SensorProblem}`;

export interface CompassInputs {
  isStarted: boolean;
  location: SensorState<DeviceLocation>;
  heading: SensorState<Heading>;
  selection: ParkSelection;
}

export interface CompassTarget {
  id: ParkId;
  name: string;
  distanceKm: number;
  bearingDegrees: number;
}

/** Everything the compass screen needs. Angles are whole degrees, clockwise, from 0 to 359. */
export interface CompassReading {
  status: CompassStatus;
  location: DeviceLocation | null;
  heading: Heading | null;
  selection: ParkSelection;
  target: CompassTarget | null;
  /** How far to turn to face the park: 0 is straight ahead. */
  pointerDegrees: number | null;
}

export function createCompassReading(inputs: CompassInputs): CompassReading {
  const location = valueOrNull(inputs.location);
  const heading = valueOrNull(inputs.heading);
  const park = location && findPark(inputs.selection, location);
  const bearing = location && park && bearingInDegrees(location, park);

  return {
    status: findStatus(inputs),
    location,
    heading: heading && { ...heading, degrees: toWholeDegrees(heading.degrees) },
    selection: inputs.selection,
    target:
      location && park && bearing !== null
        ? {
            id: park.id,
            name: park.name,
            distanceKm: Math.round(distanceInKm(location, park)),
            bearingDegrees: toWholeDegrees(bearing),
          }
        : null,
    pointerDegrees: heading && bearing !== null ? toWholeDegrees(bearing - heading.degrees) : null,
  };
}

function findStatus({ isStarted, location, heading }: CompassInputs): CompassStatus {
  if (!isStarted) {
    return 'idle';
  }
  // Location problems come first: nothing works without a location.
  if (isProblem(location)) {
    return `location-${location}`;
  }
  if (isProblem(heading)) {
    return `heading-${heading}`;
  }
  return location === 'waiting' || heading === 'waiting' ? 'waiting' : 'ready';
}

function findPark(selection: ParkSelection, location: DeviceLocation): Park {
  return PARKS.find(park => park.id === selection) ?? findNearestPark(location);
}

export function findNearestPark(location: Coordinates): Park {
  return PARKS.reduce<Park>(
    (nearest, park) => (distanceInKm(location, park) < distanceInKm(location, nearest) ? park : nearest),
    PARKS[0],
  );
}

function isProblem(state: SensorState<object>): state is SensorProblem {
  return state === 'denied' || state === 'unavailable';
}

function valueOrNull<Value extends object>(state: SensorState<Value>): Value | null {
  return typeof state === 'string' ? null : state;
}
