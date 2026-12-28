import type { CompassReading, CompassStatus, CompassTarget } from './compass-reading';
import { createCompassReading } from './compass-reading';
import { describeProblem, describeTarget, describeTurn } from './compass-text';

describe('describeProblem', () => {
  it.each<[CompassStatus, string | null]>([
    ['idle', null],
    ['waiting', 'Finding your way…'],
    ['ready', null],
    ['location-denied', 'Magic Compass needs your location to find the way. Allow it in settings.'],
    ['location-unavailable', "Your location isn't available right now."],
    ['heading-denied', "Magic Compass needs motion access to know which way you're facing."],
    ['heading-unavailable', "This device doesn't seem to have a compass."],
  ])('%s', (status, text) => {
    expect(describeProblem(status)).toBe(text);
  });
});

describe('describeTarget', () => {
  function createReading(target: CompassTarget | null): CompassReading {
    const idleReading = createCompassReading({
      isStarted: false,
      location: 'waiting',
      heading: 'waiting',
      selection: 'nearest',
    });
    return { ...idleReading, target };
  }

  it('gives the park and the distance', () => {
    const reading = createReading({ id: 'paris', name: 'Paris', distanceKm: 358, bearingDegrees: 144 });
    expect(describeTarget(reading)).toBe('Paris, 358 km');
  });

  it('separates thousands', () => {
    const reading = createReading({ id: 'tokyo', name: 'Tokyo', distanceKm: 9571, bearingDegrees: 30 });
    expect(describeTarget(reading)).toBe('Tokyo, 9,571 km');
  });

  it('is empty without a target', () => {
    expect(describeTarget(createReading(null))).toBeNull();
  });
});

describe('describeTurn', () => {
  it.each<[number | null, string | null]>([
    [54, '54° to your right'],
    [306, '54° to your left'],
    [180, 'behind you'],
    [0, 'straight ahead'],
    [5, 'straight ahead'],
    [355, 'straight ahead'],
    [6, '6° to your right'],
    [354, '6° to your left'],
    [null, null],
  ])('%s', (pointerDegrees, text) => {
    expect(describeTurn(pointerDegrees)).toBe(text);
  });
});
