import { TestBed } from '@angular/core/testing';

import { SettingsService } from '../settings/settings.service';

import type { DeviceLocation, Heading, SensorProblem } from './compass-reading';
import { CompassService } from './compass.service';
import { HEADING_SOURCE } from './heading-source';
import { LOCATION_SOURCE } from './location-source';
import type { SensorSource } from './sensor-source';
import type { Tilt } from './tilt-source';
import { TILT_SOURCE } from './tilt-source';

const LONDON: DeviceLocation = { latitude: 51.5074, longitude: -0.1278, accuracyMetres: 12 };
const FACING_EAST: Heading = { degrees: 90, north: 'true' };

class FakeSource<Value> implements SensorSource<Value> {
  watchCount = 0;
  runningCount = 0;
  send!: (update: Value | SensorProblem) => void;
  finishStopping: Promise<void> = Promise.resolve();

  watch(report: (update: Value | SensorProblem) => void) {
    this.watchCount++;
    this.runningCount++;
    this.send = report;
    return async () => {
      await this.finishStopping;
      this.runningCount--;
    };
  }
}

describe('CompassService', () => {
  let locationSource: FakeSource<DeviceLocation>;
  let headingSource: FakeSource<Heading>;
  let tiltSource: FakeSource<Tilt>;
  let service: CompassService;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    locationSource = new FakeSource();
    headingSource = new FakeSource();
    tiltSource = new FakeSource();
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCATION_SOURCE, useValue: locationSource },
        { provide: HEADING_SOURCE, useValue: headingSource },
        { provide: TILT_SOURCE, useValue: tiltSource },
      ],
    });
    service = TestBed.inject(CompassService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does nothing until started', () => {
    expect(service.reading().status).toBe('idle');
    expect(service.canStart()).toBe(true);
    expect(headingSource.watchCount).toBe(0);
  });

  it('starts every sensor straight away, while the tap still counts', () => {
    void service.start();
    expect(locationSource.watchCount).toBe(1);
    expect(headingSource.watchCount).toBe(1);
    expect(tiltSource.watchCount).toBe(1);
    expect(service.reading().status).toBe('waiting');
    expect(service.canStart()).toBe(false);
  });

  it('gives a full reading once both sensors report', async () => {
    await service.start();
    locationSource.send(LONDON);
    headingSource.send(FACING_EAST);
    expect(service.reading()).toMatchObject({ status: 'ready', target: { id: 'paris' }, pointerDegrees: 54 });
  });

  it('follows a change of park', async () => {
    await service.start();
    locationSource.send(LONDON);
    headingSource.send(FACING_EAST);
    await TestBed.inject(SettingsService).selectPark('tokyo');
    expect(service.reading()).toMatchObject({ selection: 'tokyo', target: { id: 'tokyo' } });
  });

  it('gives up on a silent compass 5 seconds after the first location, but still accepts a late heading', async () => {
    await service.start();
    locationSource.send(LONDON);
    vi.advanceTimersByTime(3000);
    locationSource.send(LONDON);
    vi.advanceTimersByTime(1999);
    expect(service.reading().status).toBe('waiting');
    vi.advanceTimersByTime(1);
    expect(service.reading().status).toBe('heading-unavailable');
    headingSource.send(FACING_EAST);
    expect(service.reading().status).toBe('ready');
  });

  it('does not give up on the compass while still waiting for a location', async () => {
    await service.start();
    vi.advanceTimersByTime(60_000);
    expect(service.reading().status).toBe('waiting');
  });

  it('keeps the last position when location is lost later', async () => {
    await service.start();
    locationSource.send(LONDON);
    headingSource.send(FACING_EAST);
    locationSource.send('unavailable');
    expect(service.reading()).toMatchObject({ status: 'ready', location: LONDON });
  });

  it('recovers when a location arrives after a problem', async () => {
    await service.start();
    headingSource.send(FACING_EAST);
    locationSource.send('unavailable');
    expect(service.reading().status).toBe('location-unavailable');
    locationSource.send(LONDON);
    expect(service.reading().status).toBe('ready');
  });

  it('ignores a second start while running', async () => {
    await service.start();
    await service.start();
    expect(locationSource.watchCount).toBe(1);
  });

  it('stops the old sensors before trying again after a refusal', async () => {
    await service.start();
    locationSource.send('denied');
    let finishStopping!: () => void;
    headingSource.finishStopping = new Promise(resolve => (finishStopping = resolve));

    const retrying = service.start();
    expect(service.reading().status).toBe('waiting');
    expect(headingSource.watchCount).toBe(1);

    finishStopping();
    await retrying;
    expect([headingSource.watchCount, headingSource.runningCount]).toEqual([2, 1]);
    expect([locationSource.watchCount, locationSource.runningCount]).toEqual([2, 1]);
  });

  it('stays stopped when stopped in the middle of trying again', async () => {
    await service.start();
    locationSource.send('denied');
    const retrying = service.start();
    await service.stop();
    await retrying;
    expect(service.reading().status).toBe('idle');
    expect([headingSource.runningCount, locationSource.runningCount]).toEqual([0, 0]);
  });

  it('starts only once when stopped and started again in the middle of trying again', async () => {
    await service.start();
    locationSource.send('denied');
    const retrying = service.start();
    const stopping = service.stop();
    const restarting = service.start();
    await Promise.all([retrying, stopping, restarting]);
    expect([headingSource.runningCount, locationSource.runningCount]).toEqual([1, 1]);
  });

  it('passes the tilt on until stopped', async () => {
    expect(service.tilt()).toBeNull();
    await service.start();
    tiltSource.send({ pitch: 1, roll: 0.5 });
    expect(service.tilt()).toEqual({ pitch: 1, roll: 0.5 });
    await service.stop();
    expect(service.tilt()).toBeNull();
    expect(tiltSource.runningCount).toBe(0);
  });

  it.each<SensorProblem>(['denied', 'unavailable'])('works without tilt when it is %s', async problem => {
    await service.start();
    locationSource.send(LONDON);
    headingSource.send(FACING_EAST);
    tiltSource.send(problem);
    expect(service.tilt()).toBeNull();
    expect(service.reading().status).toBe('ready');
  });

  it('returns to idle and stops both sensors', async () => {
    await service.start();
    locationSource.send(LONDON);
    await service.stop();
    vi.advanceTimersByTime(60_000);
    expect(service.reading()).toMatchObject({ status: 'idle', location: null, heading: null });
    expect([headingSource.runningCount, locationSource.runningCount]).toEqual([0, 0]);
  });
});
