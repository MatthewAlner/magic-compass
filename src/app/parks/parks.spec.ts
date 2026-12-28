import { PARKS } from './parks';

describe('PARKS', () => {
  it('lists each destination by place name', () => {
    expect(PARKS.map(park => park.name)).toEqual(['Anaheim', 'Orlando', 'Paris', 'Tokyo', 'Hong Kong', 'Shanghai']);
  });

  it('has a unique id for every park', () => {
    expect(new Set(PARKS.map(park => park.id)).size).toBe(PARKS.length);
  });

  it.each([
    ['anaheim', 'north', 'west'],
    ['orlando', 'north', 'west'],
    ['paris', 'north', 'east'],
    ['tokyo', 'north', 'east'],
    ['hong-kong', 'north', 'east'],
    ['shanghai', 'north', 'east'],
  ])('puts %s in the right part of the world', (parkId, latitudeSide, longitudeSide) => {
    const park = PARKS.find(candidate => candidate.id === parkId)!;
    expect(park.latitude > 0 ? 'north' : 'south').toBe(latitudeSide);
    expect(park.longitude > 0 ? 'east' : 'west').toBe(longitudeSide);
    expect(Math.abs(park.latitude)).toBeLessThan(50);
  });
});
