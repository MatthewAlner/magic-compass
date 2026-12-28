import type { CompassInputs, DeviceLocation, Heading } from './compass-reading';
import { createCompassReading } from './compass-reading';

const LONDON: DeviceLocation = { latitude: 51.5074, longitude: -0.1278, accuracyMetres: 12 };
const HONOLULU: DeviceLocation = { latitude: 21.3069, longitude: -157.8583, accuracyMetres: 12 };
const FACING_EAST: Heading = { degrees: 90, north: 'true' };

function readingWith(inputs: Partial<CompassInputs>) {
  return createCompassReading({
    isStarted: true,
    location: LONDON,
    heading: FACING_EAST,
    selection: 'nearest',
    ...inputs,
  });
}

describe('createCompassReading', () => {
  it('describes where to turn for the nearest park', () => {
    expect(readingWith({})).toEqual({
      status: 'ready',
      location: { latitude: 51.5074, longitude: -0.1278, accuracyMetres: 12 },
      heading: { degrees: 90, north: 'true' },
      selection: 'nearest',
      target: { id: 'paris', name: 'Paris', distanceKm: 358, bearingDegrees: 144 },
      pointerDegrees: 54,
    });
  });

  it('finds the nearest park from the middle of the Pacific', () => {
    expect(readingWith({ location: HONOLULU }).target?.id).toBe('anaheim');
  });

  it('points to the chosen park even when another is nearer', () => {
    expect(readingWith({ selection: 'tokyo' }).target).toEqual({
      id: 'tokyo',
      name: 'Tokyo',
      distanceKm: 9571,
      bearingDegrees: 32,
    });
  });

  it('wraps the pointer when facing past the park', () => {
    expect(readingWith({ heading: { degrees: 200, north: 'true' } }).pointerDegrees).toBe(304);
  });

  it('never prints 360 degrees', () => {
    const reading = readingWith({ heading: { degrees: 359.7, north: 'magnetic' } });
    expect(reading.heading).toEqual({ degrees: 0, north: 'magnetic' });
  });

  it('still gives the distance when there is no heading', () => {
    const reading = readingWith({ heading: 'unavailable' });
    expect(reading.target?.distanceKm).toBe(358);
    expect(reading.heading).toBeNull();
    expect(reading.pointerDegrees).toBeNull();
  });

  it('has no target or pointer without a location', () => {
    const reading = readingWith({ location: 'waiting' });
    expect(reading.location).toBeNull();
    expect(reading.target).toBeNull();
    expect(reading.pointerDegrees).toBeNull();
  });

  it.each<[string, Partial<CompassInputs>, string]>([
    ['not started', { isStarted: false, location: 'waiting', heading: 'waiting' }, 'idle'],
    ['waiting for location', { location: 'waiting' }, 'waiting'],
    ['waiting for heading', { heading: 'waiting' }, 'waiting'],
    ['location refused', { location: 'denied' }, 'location-denied'],
    ['location missing', { location: 'unavailable' }, 'location-unavailable'],
    ['heading refused', { heading: 'denied' }, 'heading-denied'],
    ['heading missing', { heading: 'unavailable' }, 'heading-unavailable'],
    ['a location and heading problem', { location: 'unavailable', heading: 'denied' }, 'location-unavailable'],
    ['a heading problem while waiting', { location: 'waiting', heading: 'denied' }, 'heading-denied'],
  ])('reports the status when %s', (_situation, inputs, expectedStatus) => {
    expect(readingWith(inputs).status).toBe(expectedStatus);
  });
});
