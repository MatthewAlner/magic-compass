import type { Lean } from './compass-lean';
import { CompassLean, liftToClear } from './compass-lean';

const FRAME_SECONDS = 1 / 60;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

describe('CompassLean', () => {
  let lean: CompassLean;

  beforeEach(() => {
    lean = new CompassLean();
  });

  function hold(pitchDegrees: number, rollDegrees = 0) {
    lean.setPhoneTilt({ pitch: toRadians(pitchDegrees), roll: toRadians(rollDegrees) });
  }

  function run(seconds: number): Lean[] {
    return Array.from({ length: Math.round(seconds / FRAME_SECONDS) }, () => lean.step(FRAME_SECONDS));
  }

  function settle(): Lean {
    return run(8).at(-1)!;
  }

  function expectCentred({ x, y }: Lean) {
    expect(x).toBeCloseTo(0, 3);
    expect(y).toBeCloseTo(0, 3);
  }

  it('is centred when the phone leans back 45° and level', () => {
    hold(45);
    expectCentred(settle());
  });

  it('is centred without a tilt reading', () => {
    expectCentred(settle());
  });

  it('leans the top towards you when the top of the phone tips up', () => {
    hold(65);
    const { x, y } = settle();
    expect(x).toBeGreaterThan(0.1);
    expect(y).toBeCloseTo(0, 3);
  });

  it('leans sideways with the phone', () => {
    hold(45, 20);
    expect(settle().y).toBeGreaterThan(0.1);
  });

  it('gives the same lean for the same pose, however it got there', () => {
    hold(65, 10);
    const first = settle();
    hold(-80, -70);
    settle();
    hold(65, 10);
    const second = settle();
    expect(second.x).toBeCloseTo(first.x, 4);
    expect(second.y).toBeCloseTo(first.y, 4);
  });

  it('follows the thumb', () => {
    lean.press();
    lean.drag(0.1, 0);
    expect(lean.step(FRAME_SECONDS).y).toBeGreaterThan(0.1);
    lean.drag(0, 0.1);
    expect(lean.step(FRAME_SECONDS).x).toBeGreaterThan(0.1);
  });

  it('limits how far the thumb and the phone can lean it', () => {
    lean.press();
    lean.drag(5, 5);
    const byThumb = lean.step(FRAME_SECONDS);
    expect(Math.hypot(byThumb.x, byThumb.y)).toBeLessThanOrEqual(0.6);

    hold(90, 90);
    const byBoth = settle();
    expect(Math.hypot(byBoth.x, byBoth.y)).toBeLessThanOrEqual(0.75 + 1e-9);
  });

  it('does not jump when let go, or when caught again on its way back', () => {
    hold(70, 20);
    settle();
    lean.press();
    lean.drag(0.2, -0.1);
    const held = lean.step(FRAME_SECONDS);
    lean.release();
    const released = lean.step(0.0001);
    expect(Math.hypot(released.x - held.x, released.y - held.y)).toBeLessThan(0.01);

    const returning = run(0.05).at(-1)!;
    lean.press();
    const caught = lean.step(0.0001);
    expect(Math.hypot(caught.x - returning.x, caught.y - returning.y)).toBeLessThan(0.01);
  });

  it('swings past the centre when let go, then settles there in the pose it was let go in', () => {
    hold(70);
    settle();
    lean.press();
    lean.drag(0, 0.2);
    lean.step(FRAME_SECONDS);
    lean.release();
    expect(Math.min(...run(2).map(({ x }) => x))).toBeLessThan(-0.01);
    expectCentred(settle());
  });

  it('leans the same way as before from the new neutral pose', () => {
    hold(45);
    settle();
    hold(65);
    const before = settle();

    hold(20);
    lean.press();
    lean.release();
    expectCentred(settle());
    hold(40);
    expect(settle().x).toBeCloseTo(before.x, 4);
  });

  it('keeps the 45° neutral when let go before any tilt reading', () => {
    lean.press();
    lean.release();
    hold(45);
    expectCentred(settle());
  });

  it('ignores the phone and does not wobble with reduced motion', () => {
    lean.isMotionReduced = true;
    hold(80, 40);
    expectCentred(settle());
    lean.press();
    lean.drag(0, 0.2);
    lean.step(FRAME_SECONDS);
    lean.release();
    expect(Math.min(...run(4).map(({ x }) => x))).toBeGreaterThan(-0.001);
    expectCentred(settle());
  });
});

describe('liftToClear', () => {
  const outline = [
    { x: 7, y: 0, z: -1 },
    { x: -7, y: 0, z: -1 },
    { x: 0, y: 7, z: -1 },
    { x: 0, y: -7, z: -1 },
  ];

  it('is 0 when nothing dips below the floor', () => {
    expect(liftToClear(outline, { x: 0, y: 0 }, -1)).toBe(0);
    expect(liftToClear(outline, { x: 0.01, y: 0 }, -2)).toBe(0);
  });

  it('is exactly the shortfall otherwise', () => {
    const angle = 0.4;
    const lowest = -7 * Math.sin(angle) - Math.cos(angle);
    expect(liftToClear(outline, { x: angle, y: 0 }, -2)).toBeCloseTo(-2 - lowest);
    expect(liftToClear(outline, { x: 0, y: -angle }, -2)).toBeCloseTo(-2 - lowest);
  });
});
