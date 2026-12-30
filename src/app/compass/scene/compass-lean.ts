import type { Tilt } from '../tilt-source';

import type { Spring, SpringFeel } from './spring';
import { stepSpring, withoutWobble } from './spring';

/** Rotation about each axis, in radians. Positive x brings the top towards you, and positive y turns the dial right. */
export interface Lean {
  x: number;
  y: number;
}

interface Point {
  x: number;
  y: number;
  z: number;
}

/** How people naturally hold a phone, found by trying it. */
const NATURAL_POSE: Tilt = { pitch: Math.PI / 4, roll: 0 };
const PHONE_SHARE = 0.8;
const PHONE_LIMIT = 0.55;
const PHONE_EASE_PER_SECOND = 9;
const THUMB_RADIANS_PER_SCREEN = 2.2;
const THUMB_LIMIT = 0.6;
const TOTAL_LIMIT = 0.75;
const RETURN_FEEL: SpringFeel = { stiffness: 110, damping: 7 };

/** Works out how far the compass leans, from how the phone is held and where the thumb has dragged it. */
export class CompassLean {
  isMotionReduced = false;

  private tilt: Tilt | null = null;
  private neutral = NATURAL_POSE;
  private byPhone: Lean = { x: 0, y: 0 };
  private byThumb: Lean = { x: 0, y: 0 };
  /** What's left over from the last time it was let go. Held still while the thumb is down. */
  private springX: Spring = { value: 0, speed: 0 };
  private springY: Spring = { value: 0, speed: 0 };
  private isPressed = false;

  setPhoneTilt(tilt: Tilt | null): void {
    this.tilt = tilt;
  }

  press(): void {
    this.isPressed = true;
    this.springX = { value: this.springX.value, speed: 0 };
    this.springY = { value: this.springY.value, speed: 0 };
  }

  /** Movement since the press, as a fraction of the screen's width. */
  drag(right: number, down: number): void {
    this.byThumb = limitSmoothly(
      { x: down * THUMB_RADIANS_PER_SCREEN, y: right * THUMB_RADIANS_PER_SCREEN },
      THUMB_LIMIT,
    );
  }

  /** Springs back to the centre, and takes the way the phone is held now as the new neutral. */
  release(): void {
    const { x, y } = this.findTotal();
    this.springX = { value: x, speed: 0 };
    this.springY = { value: y, speed: 0 };
    this.byThumb = { x: 0, y: 0 };
    this.byPhone = { x: 0, y: 0 };
    this.neutral = this.tilt ?? this.neutral;
    this.isPressed = false;
  }

  step(seconds: number): Lean {
    const target = this.findPhoneTarget();
    const ease = 1 - Math.exp(-PHONE_EASE_PER_SECOND * seconds);
    this.byPhone = {
      x: this.byPhone.x + (target.x - this.byPhone.x) * ease,
      y: this.byPhone.y + (target.y - this.byPhone.y) * ease,
    };
    if (!this.isPressed) {
      const feel = this.isMotionReduced ? withoutWobble(RETURN_FEEL) : RETURN_FEEL;
      this.springX = stepSpring(this.springX, 0, feel, seconds);
      this.springY = stepSpring(this.springY, 0, feel, seconds);
    }
    return this.findTotal();
  }

  private findPhoneTarget(): Lean {
    if (!this.tilt || this.isMotionReduced) {
      return { x: 0, y: 0 };
    }
    return limitSmoothly(
      {
        x: (this.tilt.pitch - this.neutral.pitch) * PHONE_SHARE,
        y: (this.tilt.roll - this.neutral.roll) * PHONE_SHARE,
      },
      PHONE_LIMIT,
    );
  }

  private findTotal(): Lean {
    const x = this.byPhone.x + this.byThumb.x + this.springX.value;
    const y = this.byPhone.y + this.byThumb.y + this.springY.value;
    const scale = Math.min(1, TOTAL_LIMIT / Math.max(Math.hypot(x, y), TOTAL_LIMIT));
    return { x: x * scale, y: y * scale };
  }
}

/** How far to raise a leaning compass so that no part of it is below the floor. */
export function liftToClear(outline: readonly Point[], lean: Lean, floor: number): number {
  const sinX = Math.sin(lean.x);
  const cosX = Math.cos(lean.x);
  const sinY = Math.sin(lean.y);
  const cosY = Math.cos(lean.y);
  let lowest = floor;
  for (const { x, y, z } of outline) {
    lowest = Math.min(lowest, y * sinX + (z * cosY - x * sinY) * cosX);
  }
  return floor - lowest;
}

/** Follows small movements exactly, then resists more and more towards the limit. */
function limitSmoothly({ x, y }: Lean, limit: number): Lean {
  const size = Math.hypot(x, y);
  const scale = size === 0 ? 0 : (limit * Math.tanh(size / limit)) / size;
  return { x: x * scale, y: y * scale };
}
