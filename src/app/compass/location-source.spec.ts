import type { DeviceLocation, SensorProblem } from './compass-reading';
import { DeviceLocationSource, toLocationProblem } from './location-source';

describe('DeviceLocationSource', () => {
  const watchPosition = vi.fn<Geolocation['watchPosition']>();
  const clearWatch = vi.fn<Geolocation['clearWatch']>();
  let updates: (DeviceLocation | SensorProblem)[];

  function startWatching() {
    return new DeviceLocationSource().watch(update => updates.push(update));
  }

  function sendPosition(latitude: number, longitude: number, accuracy: number) {
    const [onPosition] = watchPosition.mock.lastCall!;
    onPosition({ timestamp: 0, coords: { latitude, longitude, accuracy } } as GeolocationPosition);
  }

  beforeEach(() => {
    updates = [];
    watchPosition.mockReset().mockReturnValue(7);
    clearWatch.mockReset();
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition, clearWatch } });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('reports each position', async () => {
    startWatching();
    await vi.waitFor(() => expect(watchPosition).toHaveBeenCalled());
    sendPosition(51.5, -0.1, 12);
    expect(updates).toEqual([{ latitude: 51.5, longitude: -0.1, accuracyMetres: 12 }]);
  });

  it('reports a refused permission', async () => {
    startWatching();
    await vi.waitFor(() => expect(watchPosition).toHaveBeenCalled());
    watchPosition.mock.lastCall![1]!({ code: 1 } as GeolocationPositionError);
    expect(updates).toEqual(['denied']);
  });

  it('reports a watch that cannot start as unavailable', async () => {
    watchPosition.mockImplementation(() => {
      throw new Error('no location here');
    });
    startWatching();
    await vi.waitFor(() => expect(updates).toEqual(['unavailable']));
  });

  it('clears the watch and goes quiet when stopped, even before it finished starting', async () => {
    const stopWatching = startWatching();
    await stopWatching();
    expect(clearWatch).toHaveBeenCalledWith(7);
    sendPosition(51.5, -0.1, 12);
    expect(updates).toEqual([]);
  });

  it.each([
    [{ code: 1 }, 'denied'],
    [{ code: 'OS-PLUG-GLOC-0003' }, 'denied'],
    [{ code: 'OS-PLUG-GLOC-0008' }, 'denied'],
    [{ code: 'OS-PLUG-GLOC-0009' }, 'denied'],
    [{ code: 3 }, 'unavailable'],
    [{ code: 'OS-PLUG-GLOC-0007' }, 'unavailable'],
    [undefined, 'unavailable'],
  ])('treats error %o as %s', (error, expectedProblem) => {
    expect(toLocationProblem(error)).toBe(expectedProblem);
  });
});
