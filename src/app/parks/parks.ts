interface ParkDetails {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

// Each position is the destination's castle, from OpenStreetMap.
export const PARKS = [
  { id: 'anaheim', name: 'Anaheim', latitude: 33.812808, longitude: -117.918947 },
  { id: 'orlando', name: 'Orlando', latitude: 28.419502, longitude: -81.581186 },
  { id: 'paris', name: 'Paris', latitude: 48.873181, longitude: 2.776016 },
  { id: 'tokyo', name: 'Tokyo', latitude: 35.632078, longitude: 139.880836 },
  { id: 'hong-kong', name: 'Hong Kong', latitude: 22.312634, longitude: 114.041088 },
  { id: 'shanghai', name: 'Shanghai', latitude: 31.145746, longitude: 121.655319 },
] as const satisfies readonly ParkDetails[];

export type Park = (typeof PARKS)[number];
export type ParkId = Park['id'];
