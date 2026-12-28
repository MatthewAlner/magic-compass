import type { Spring, SpringFeel } from './spring';
import { NEEDLE_FEEL, stepAngleSpring, stepSpring, withoutWobble } from './spring';

const FRAME_SECONDS = 1 / 60;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Ten seconds of movement. */
function run(from: number, target: number, feel: SpringFeel): Spring[] {
  const steps: Spring[] = [];
  let spring: Spring = { value: from, speed: 0 };
  for (let i = 0; i < 600; i++) {
    spring = stepSpring(spring, target, feel, FRAME_SECONDS);
    steps.push(spring);
  }
  return steps;
}

function findHighest(steps: Spring[]): number {
  return Math.max(...steps.map(({ value }) => value));
}

describe('stepSpring', () => {
  it('settles on the target', () => {
    expect(run(0, 1, NEEDLE_FEEL).at(-1)!.value).toBeCloseTo(1, 3);
  });

  it('swings past the target first', () => {
    expect(findHighest(run(0, 1, NEEDLE_FEEL))).toBeGreaterThan(1.05);
  });

  it('does not swing past without wobble', () => {
    const steps = run(0, 1, withoutWobble(NEEDLE_FEEL));
    expect(findHighest(steps)).toBeLessThan(1.01);
    expect(steps.at(-1)!.value).toBeCloseTo(1, 3);
  });

  it('treats a long pause as one short step', () => {
    const start: Spring = { value: 0, speed: 0 };
    expect(stepSpring(start, 1, NEEDLE_FEEL, 300)).toEqual(stepSpring(start, 1, NEEDLE_FEEL, 0.05));
  });
});

describe('stepAngleSpring', () => {
  it.each([
    ['clockwise', 350, 10, 1],
    ['anticlockwise', 10, 350, -1],
    ['after several whole turns', 350 + 720, 10, 1],
  ])('crosses north the short way: %s', (_case, from, target, direction) => {
    const start: Spring = { value: toRadians(from), speed: 0 };
    const { speed } = stepAngleSpring(start, toRadians(target), NEEDLE_FEEL, FRAME_SECONDS);
    expect(Math.sign(speed)).toBe(direction);
    expect(Math.abs(speed)).toBeCloseTo(toRadians(20) * NEEDLE_FEEL.stiffness * FRAME_SECONDS);
  });
});
