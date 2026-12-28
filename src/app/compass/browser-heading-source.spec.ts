import { BrowserHeadingSource } from './browser-heading-source';
import type { Heading, SensorProblem } from './compass-reading';

describe('BrowserHeadingSource', () => {
  let updates: (Heading | SensorProblem)[];

  function startWatching() {
    return new BrowserHeadingSource().watch(update => updates.push(update));
  }

  function sendOrientation(values: object, eventName = 'deviceorientation') {
    window.dispatchEvent(Object.assign(new Event(eventName), values));
  }

  function stubPermission(requestPermission: () => Promise<PermissionState>) {
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission });
  }

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
  }

  beforeEach(() => {
    updates = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, 'ondeviceorientationabsolute');
  });

  it('reads the iPhone compass heading', async () => {
    const stopWatching = startWatching();
    await settle();
    sendOrientation({ alpha: 10, absolute: false, webkitCompassHeading: 90, webkitCompassAccuracy: 15 });
    expect(updates).toEqual([{ degrees: 90, north: 'magnetic' }]);
    await stopWatching();
  });

  it('reads the Android compass heading, which counts anticlockwise', async () => {
    Object.defineProperty(window, 'ondeviceorientationabsolute', { configurable: true, value: null });
    const stopWatching = startWatching();
    await settle();
    sendOrientation({ alpha: 270, absolute: true }, 'deviceorientationabsolute');
    expect(updates).toEqual([{ degrees: 90, north: 'magnetic' }]);
    await stopWatching();
  });

  it.each([
    ['an empty reading from a desktop browser', { alpha: null, absolute: true }],
    ['an angle that is not relative to north', { alpha: 270, absolute: false }],
    ['an uncalibrated iPhone compass', { webkitCompassHeading: 90, webkitCompassAccuracy: -1 }],
  ])('ignores %s', async (_situation, values) => {
    const stopWatching = startWatching();
    await settle();
    sendOrientation(values);
    expect(updates).toEqual([]);
    await stopWatching();
  });

  it('asks for permission straight away, while the tap still counts', () => {
    const requestPermission = vi.fn(() => Promise.resolve<PermissionState>('granted'));
    stubPermission(requestPermission);
    const stopWatching = startWatching();
    expect(requestPermission).toHaveBeenCalledOnce();
    void stopWatching();
  });

  it.each([
    ['refuses', () => Promise.resolve<PermissionState>('denied')],
    ['fails', () => Promise.reject(new Error('no tap'))],
  ])('reports denied when the permission request %s', async (_outcome, requestPermission) => {
    stubPermission(requestPermission);
    startWatching();
    await settle();
    sendOrientation({ webkitCompassHeading: 90, webkitCompassAccuracy: 15 });
    expect(updates).toEqual(['denied']);
  });

  it('never starts when stopped while the permission prompt is open', async () => {
    let answerPrompt!: (answer: PermissionState) => void;
    stubPermission(() => new Promise(resolve => (answerPrompt = resolve)));
    const stopWatching = startWatching();
    await stopWatching();
    answerPrompt('granted');
    await settle();
    sendOrientation({ webkitCompassHeading: 90, webkitCompassAccuracy: 15 });
    expect(updates).toEqual([]);
  });

  it('goes quiet once stopped', async () => {
    const stopWatching = startWatching();
    await settle();
    await stopWatching();
    sendOrientation({ webkitCompassHeading: 90, webkitCompassAccuracy: 15 });
    expect(updates).toEqual([]);
  });
});
