export interface Spring {
  value: number;
  speed: number;
}

export interface SpringFeel {
  stiffness: number;
  damping: number;
}

/** Light enough to swing past the park and settle, like a real needle. */
export const NEEDLE_FEEL: SpringFeel = { stiffness: 38, damping: 4.5 };

/** Drawing stops in the background, so the first step back could otherwise cover minutes and fling the needle. */
const MAX_STEP_SECONDS = 0.05;

export function stepSpring(spring: Spring, target: number, feel: SpringFeel, seconds: number): Spring {
  const stepSeconds = Math.min(seconds, MAX_STEP_SECONDS);
  const pull = (target - spring.value) * feel.stiffness - spring.speed * feel.damping;
  // Moving at the new speed rather than the old one keeps the spring from gaining energy.
  const speed = spring.speed + pull * stepSeconds;
  return { value: spring.value + speed * stepSeconds, speed };
}

/** Works in radians, and always takes the short way round. */
export function stepAngleSpring(spring: Spring, target: number, feel: SpringFeel, seconds: number): Spring {
  const difference = target - spring.value;
  const shortestDifference = Math.atan2(Math.sin(difference), Math.cos(difference));
  return stepSpring(spring, spring.value + shortestDifference, feel, seconds);
}

/** The same strength, but it settles without swinging past. */
export function withoutWobble(feel: SpringFeel): SpringFeel {
  return { ...feel, damping: 2 * Math.sqrt(feel.stiffness) };
}
