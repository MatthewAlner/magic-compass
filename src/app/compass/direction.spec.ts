import { bearingInDegrees, distanceInKm, toWholeDegrees } from './direction';

const LONDON = { latitude: 51.5074, longitude: -0.1278 };
const HONOLULU = { latitude: 21.3069, longitude: -157.8583 };
const PARIS = { latitude: 48.873181, longitude: 2.776016 };
const TOKYO = { latitude: 35.632078, longitude: 139.880836 };
const ANAHEIM = { latitude: 33.812808, longitude: -117.918947 };

describe('direction', () => {
  // Expected values were worked out separately, using 3D vectors instead of these formulas.
  it.each([
    ['London to Paris', LONDON, PARIS, 358.452, 143.663],
    ['London to Tokyo', LONDON, TOKYO, 9571.426, 31.572],
    ['Honolulu to Tokyo, across the date line', HONOLULU, TOKYO, 6188.876, 299.397],
    ['Honolulu to Anaheim', HONOLULU, ANAHEIM, 4145.164, 61.72],
  ])('measures %s', (_journey, from, to, expectedKm, expectedBearing) => {
    expect(distanceInKm(from, to)).toBeCloseTo(expectedKm, 2);
    expect(bearingInDegrees(from, to)).toBeCloseTo(expectedBearing, 2);
  });

  it('measures no distance to the same place', () => {
    expect(distanceInKm(PARIS, PARIS)).toBe(0);
  });

  it.each([
    [143.663, 144],
    [359.6, 0],
    [-90, 270],
    [-0.2, 0],
    [725, 5],
  ])('turns %s into %s whole degrees', (degrees, expected) => {
    expect(toWholeDegrees(degrees)).toBe(expected);
  });
});
