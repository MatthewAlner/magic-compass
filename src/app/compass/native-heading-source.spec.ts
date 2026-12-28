import type { HeadingChangeEvent } from '@capgo/capacitor-compass';

import type { Heading, SensorProblem } from './compass-reading';
import type { NativeCompass } from './native-heading-source';
import { NativeHeadingSource } from './native-heading-source';

describe('NativeHeadingSource', () => {
  let updates: (Heading | SensorProblem)[];
  let calls: string[];
  let sendHeading: (event: HeadingChangeEvent) => void;
  let startListening: () => Promise<void>;

  const compass = {
    addListener: async (_eventName: string, listener: (event: HeadingChangeEvent) => void) => {
      calls.push('addListener');
      sendHeading = listener;
      return { remove: async () => void calls.push('removeListener') };
    },
    startListening: () => startListening(),
    stopListening: async () => void calls.push('stopListening'),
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
  });

  it.each([
    ['ios', 'true'],
    ['android', 'magnetic'],
  ])('reports headings on %s from %s north', async (platform, north) => {
    await startWatching(platform);
    sendHeading({ value: 90 });
    expect(updates).toEqual([{ degrees: 90, north }]);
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
});
