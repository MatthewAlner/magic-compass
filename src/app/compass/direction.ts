export interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance, using the haversine formula. */
export function distanceInKm(from: Coordinates, to: Coordinates): number {
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const halfLatitudeChange = (toLatitude - fromLatitude) / 2;
  const halfLongitudeChange = toRadians(to.longitude - from.longitude) / 2;
  const haversine =
    Math.sin(halfLatitudeChange) ** 2 +
    Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(halfLongitudeChange) ** 2;
  // Rounding can push the value just past 1 for places on opposite sides of the world.
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

/** The direction to set off in along the shortest route, clockwise from true north. */
export function bearingInDegrees(from: Coordinates, to: Coordinates): number {
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const longitudeChange = toRadians(to.longitude - from.longitude);
  const eastward = Math.sin(longitudeChange) * Math.cos(toLatitude);
  const northward =
    Math.cos(fromLatitude) * Math.sin(toLatitude) -
    Math.sin(fromLatitude) * Math.cos(toLatitude) * Math.cos(longitudeChange);
  return wrapDegrees((Math.atan2(eastward, northward) * 180) / Math.PI);
}

/** Rounds to a whole number from 0 to 359. */
export function toWholeDegrees(degrees: number): number {
  return wrapDegrees(Math.round(degrees));
}

function wrapDegrees(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}
