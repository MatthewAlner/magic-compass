import type { SensorProblem } from './compass-reading';
import type { Tilt } from './tilt-source';
import { BrowserTiltSource, tiltFromOrientation } from './tilt-source';

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

describe('tiltFromOrientation', () => {
  it.each([
    ['flat on a table', 0, 0, 0, 0],
    ['leaning back 45°', 45, 0, 45, 0],
    ['upright', 90, 0, 90, 0],
    ['tipped 30° to the right', 0, 30, 0, 30],
    ['tipped 30° to the left', 0, -30, 0, -30],
  ])('%s', (_pose, beta, gamma, pitch, roll) => {
    const tilt = tiltFromOrientation(beta, gamma);
    expect(toDegrees(tilt.pitch)).toBeCloseTo(pitch);
    expect(toDegrees(tilt.roll)).toBeCloseTo(roll);
  });

  it('barely moves when gamma jumps near upright', () => {
    const before = tiltFromOrientation(89, 89);
    const after = tiltFromOrientation(89, -89);
    expect(toDegrees(Math.abs(before.roll - after.roll))).toBeLessThan(3);
    expect(toDegrees(Math.abs(before.pitch - after.pitch))).toBeLessThan(3);
  });
});

describe('BrowserTiltSource', () => {
  let updates: (Tilt | SensorProblem)[];

  function startWatching() {
    return new BrowserTiltSource().watch(update => updates.push(update));
  }

  function sendOrientation(beta: number | null, gamma: number | null) {
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma }));
  }

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
  }

  beforeEach(() => {
    updates = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports the tilt', async () => {
    const stopWatching = startWatching();
    await settle();
    sendOrientation(45, 10);
    expect(updates).toEqual([tiltFromOrientation(45, 10)]);
    await stopWatching();
  });

  it.each([
    [null, 10],
    [45, null],
  ])('ignores an incomplete reading: %s, %s', async (beta, gamma) => {
    const stopWatching = startWatching();
    await settle();
    sendOrientation(beta, gamma);
    expect(updates).toEqual([]);
    await stopWatching();
  });

  it('asks for permission straight away, while the tap still counts', () => {
    const requestPermission = vi.fn(() => Promise.resolve<PermissionState>('granted'));
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission });
    const stopWatching = startWatching();
    expect(requestPermission).toHaveBeenCalledOnce();
    void stopWatching();
  });

  it('reports denied when refused', async () => {
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission: async () => 'denied' });
    startWatching();
    await settle();
    sendOrientation(45, 10);
    expect(updates).toEqual(['denied']);
  });

  it('never starts when stopped while the permission prompt is open', async () => {
    let answerPrompt!: (answer: PermissionState) => void;
    vi.stubGlobal('DeviceOrientationEvent', {
      requestPermission: () => new Promise(resolve => (answerPrompt = resolve)),
    });
    await startWatching()();
    answerPrompt('granted');
    await settle();
    sendOrientation(45, 10);
    expect(updates).toEqual([]);
  });

  it('goes quiet once stopped', async () => {
    const stopWatching = startWatching();
    await settle();
    await stopWatching();
    sendOrientation(45, 10);
    expect(updates).toEqual([]);
  });
});
