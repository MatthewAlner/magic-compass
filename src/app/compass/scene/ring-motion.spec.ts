import { RingMotion } from './ring-motion';

const FRAME_SECONDS = 1 / 60;

describe('RingMotion', () => {
  let ring: RingMotion;

  beforeEach(() => {
    ring = new RingMotion(7, 0);
  });

  /** Runs for 5 seconds, and returns every stop reported on the way. */
  function settle(): number[] {
    const reported: number[] = [];
    for (let i = 0; i < 300; i++) {
      const stop = ring.step(FRAME_SECONDS);
      if (stop !== null) {
        reported.push(stop);
      }
    }
    return reported;
  }

  it('starts settled on the given stop, without reporting it', () => {
    ring = new RingMotion(7, 3);
    expect(ring.position).toBe(3);
    expect(settle()).toEqual([]);
  });

  it('moves on one stop when swiped left', () => {
    ring.press();
    ring.drag(-0.55);
    expect(ring.position).toBeCloseTo(1);
    ring.release(0);
    expect(settle()).toEqual([1]);
    expect(ring.position).toBe(1);
  });

  it('goes from the first stop to the last when swiped right', () => {
    ring.press();
    ring.drag(0.55);
    ring.release(0);
    expect(settle()).toEqual([6]);
  });

  it('reports only the stop a fast flick settles on', () => {
    ring.press();
    ring.drag(-0.9);
    ring.release(-6);
    expect(settle()).toEqual([3]);
  });

  it('reports nothing while it is held', () => {
    ring.press();
    ring.drag(-0.55);
    expect(settle()).toEqual([]);
  });

  it('returns after a short drag, and reports nothing', () => {
    ring.press();
    ring.drag(-0.1);
    ring.release(0);
    expect(settle()).toEqual([]);
    expect(ring.position).toBe(0);
  });

  it('goes the short way round to a stop', () => {
    ring.goTo(6);
    ring.step(FRAME_SECONDS);
    expect(ring.position).toBeLessThan(0);
    expect(ring.position).toBeGreaterThan(-1);
    expect(settle()).toEqual([6]);
  });

  it('can be caught while it is still moving', () => {
    ring.goTo(3);
    for (let i = 0; i < 5; i++) {
      ring.step(FRAME_SECONDS);
    }
    const caughtAt = ring.position;
    ring.press();
    expect(settle()).toEqual([]);
    expect(ring.position).toBe(caughtAt);
  });

  it('reports the old stop when caught and put back on the way to a new one', () => {
    ring.goTo(3);
    ring.step(FRAME_SECONDS);
    ring.press();
    ring.release(0);
    expect(settle()).toEqual([0]);
  });

  it('arrives in one step with reduced motion', () => {
    ring.isMotionReduced = true;
    ring.goTo(2);
    expect(ring.step(FRAME_SECONDS)).toBe(2);
    expect(ring.position).toBe(2);
  });
});
