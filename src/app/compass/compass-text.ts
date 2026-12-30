import type { CompassReading, CompassStatus } from './compass-reading';

/** Within this, turning any further wouldn't feel like a correction. */
const STRAIGHT_AHEAD_DEGREES = 5;

const PROBLEMS: Record<CompassStatus, string | null> = {
  idle: null,
  waiting: 'Finding your way…',
  ready: null,
  'location-denied': 'Magic Compass needs your location to find the way. Allow it in settings.',
  'location-unavailable': "Your location isn't available right now.",
  'heading-denied': "Magic Compass needs motion access to know which way you're facing.",
  'heading-unavailable': "This device doesn't seem to have a compass.",
};

export function describeProblem(status: CompassStatus): string | null {
  return PROBLEMS[status];
}

export function describeTarget({ target }: CompassReading): string | null {
  return target && `${target.name}, ${formatDistance(target.distanceKm)}`;
}

export function describeTurn(pointerDegrees: number | null): string | null {
  if (pointerDegrees === null) {
    return null;
  }
  if (pointerDegrees === 180) {
    return 'behind you';
  }
  const isRight = pointerDegrees < 180;
  const turnDegrees = isRight ? pointerDegrees : 360 - pointerDegrees;
  if (turnDegrees <= STRAIGHT_AHEAD_DEGREES) {
    return 'straight ahead';
  }
  return `${turnDegrees}° to your ${isRight ? 'right' : 'left'}`;
}

export function formatDistance(distanceKm: number): string {
  return `${distanceKm.toLocaleString('en-GB')} km`;
}
