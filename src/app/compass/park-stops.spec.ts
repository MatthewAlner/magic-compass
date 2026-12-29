import { PARKS } from '../parks/parks';

import { createParkStops } from './park-stops';

const LONDON = { latitude: 51.5074, longitude: -0.1278 };

describe('createParkStops', () => {
  it('lists Nearest, then every park in order', () => {
    expect(createParkStops(LONDON).map(({ selection }) => selection)).toEqual([
      'nearest',
      ...PARKS.map(park => park.id),
    ]);
  });

  it('names the park it found as the nearest', () => {
    expect(createParkStops(LONDON)[0]).toEqual({
      selection: 'nearest',
      title: 'Nearest',
      distance: '358 km',
      nearestName: 'Paris',
    });
  });

  it('gives the distance to each park', () => {
    expect(createParkStops(LONDON).find(({ selection }) => selection === 'tokyo')).toEqual({
      selection: 'tokyo',
      title: 'Tokyo',
      distance: '9,571 km',
      nearestName: null,
    });
  });

  it('leaves the distances out without a location', () => {
    for (const { distance, nearestName } of createParkStops(null)) {
      expect(distance).toBeNull();
      expect(nearestName).toBeNull();
    }
  });
});
