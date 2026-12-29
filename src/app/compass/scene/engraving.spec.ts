import { createParkStops } from '../park-stops';

import { findChangedStops } from './engraving';

describe('findChangedStops', () => {
  const before = createParkStops({ latitude: 51.5074, longitude: -0.1278 });
  const tokyo = before.findIndex(({ selection }) => selection === 'tokyo');

  it('finds nothing when the stops read the same', () => {
    expect(
      findChangedStops(
        before,
        before.map(stop => ({ ...stop })),
      ),
    ).toEqual([]);
  });

  it('finds the one whose distance changed', () => {
    const after = before.map((stop, i) => (i === tokyo ? { ...stop, distance: '9,570 km' } : stop));
    expect(findChangedStops(before, after)).toEqual([tokyo]);
  });

  it('finds Nearest when the nearest park changed', () => {
    const after = before.map((stop, i) => (i === 0 ? { ...stop, nearestName: 'Orlando' } : stop));
    expect(findChangedStops(before, after)).toEqual([0]);
  });

  it('finds them all the first time', () => {
    expect(findChangedStops([], before)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
