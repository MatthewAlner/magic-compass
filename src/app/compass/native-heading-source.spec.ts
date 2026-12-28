import type { HeadingChangeEvent } from '@capgo/capacitor-compass';

import type { Heading, SensorProblem } from './compass-reading';
import type { NativeCompass } from './native-heading-source';
import { NativeHeadingSource } from './native-heading-source';

describe('NativeHeadingSource', () => {
  let updates: (Heading | SensorProblem)[];
  let calls: string[];
  let sendHeading: (event: HeadingChangeEvent) => void;
  let startListening: () => Promise<void>;
  let getCurrentHeading: () => Promise<{ value: number }>;
  let stopListening: () => Promise<void>;

  const compass = {
    addListener: async (_eventName: string, listener: (event: HeadingChangeEvent) => void) => {
      calls.push('addListener');
      sendHeading = listener;
      return { remove: async () => void calls.push('removeListener') };
    },
    startListening: () => startListening(),
    getCurrentHeading: () => getCurrentHeading(),
    stopListening: () => stopListening(),
  } as unknown as NativeCompass;

  async function startWatching(platform = 'ios') {
    const stopWatching = new NativeHeadingSource(compass, platform).watch(update => updates.push(update));
    await vi.waitFor(() => expect(calls).toContain('startListening'));
    return stopWatching;
  }

  beforeEach(() => {
    updates = [];
    calls = [];
    startListening = async () => void calls.push('startListening');
    getCurrentHeading = () => Promise.reject(new Error('no heading yet'));
    stopListening = async () => void calls.push('stopListening');
  });

  it.each([
    ['ios', 'true'],
    ['android', 'magnetic'],
  ])('reports headings on %s from %s north', async (platform, north) => {
    await startWatching(platform);
    sendHeading({ value: 90 });
    expect(updates).toEqual([{ degrees: 90, north }]);
  });

  it('reports the heading an iPhone already has, as it sends nothing new while lying still', async () => {
    getCurrentHeading = async () => ({ value: 45 });
    await startWatching('ios');
    await vi.waitFor(() => expect(updates).toEqual([{ degrees: 45, north: 'true' }]));
  });

  it('prefers a new heading over the one the iPhone already had', async () => {
    let answer!: (heading: { value: number }) => void;
    getCurrentHeading = () => new Promise(resolve => (answer = resolve));
    await startWatching('ios');
    await vi.waitFor(() => expect(answer).toBeDefined());
    sendHeading({ value: 90 });
    answer({ value: 45 });
    await new Promise(resolve => setTimeout(resolve));
    expect(updates).toEqual([{ degrees: 90, north: 'true' }]);
  });

  it('does not ask Android for its current heading, which is made up until the sensors report', async () => {
    getCurrentHeading = async () => ({ value: 270 });
    await startWatching('android');
    await new Promise(resolve => setTimeout(resolve));
    expect(updates).toEqual([]);
  });

  it('ignores a heading that is not a number', async () => {
    await startWatching();
    sendHeading({ value: NaN });
    expect(updates).toEqual([]);
  });

  it('reports a compass that cannot start as unavailable', async () => {
    startListening = () => Promise.reject(new Error('no compass'));
    new NativeHeadingSource(compass, 'android').watch(update => updates.push(update));
    await vi.waitFor(() => expect(updates).toEqual(['unavailable']));
  });

  it('switches the compass off only after it finished starting', async () => {
    const stopWatching = new NativeHeadingSource(compass, 'ios').watch(update => updates.push(update));
    await stopWatching();
    expect(calls).toEqual(['addListener', 'startListening', 'stopListening', 'removeListener']);
    sendHeading({ value: 90 });
    expect(updates).toEqual([]);
  });

  it('removes its listener even when the compass fails to stop', async () => {
    stopListening = () => Promise.reject(new Error('cannot stop'));
    const stopWatching = await startWatching();
    await expect(stopWatching()).rejects.toThrow('cannot stop');
    expect(calls).toContain('removeListener');
  });
});
