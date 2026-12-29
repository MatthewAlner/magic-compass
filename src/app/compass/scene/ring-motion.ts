/** How far to swipe, as a fraction of the screen's width, to move on by one stop. */
const SWIPE_PER_STOP = 0.55;
const FLICK_SECONDS = 0.25;
const MAX_FLICK_STOPS = 1.5;
const SETTLE_EASE_PER_SECOND = 8;
const SETTLED_DISTANCE = 0.001;

/** Turns swipes into a position on a ring of stops, which always comes to rest on one of them. */
export class RingMotion {
  isMotionReduced = false;

  private currentPosition: number;
  private target: number;
  /** The last stop reported. Null once told to go elsewhere, so that being caught and put back is reported too. */
  private reportedStop: number | null;
  private pressedPosition = 0;
  private isMoving = false;

  constructor(
    private readonly stopCount: number,
    startIndex: number,
  ) {
    this.currentPosition = startIndex;
    this.target = startIndex;
    this.reportedStop = startIndex;
  }

  /** In stops. Whole numbers are settled, and it can run past either end while moving. */
  get position(): number {
    return this.currentPosition;
  }

  press(): void {
    this.isMoving = false;
    this.pressedPosition = this.currentPosition;
  }

  /** Movement since the press, as a fraction of the screen's width. */
  drag(right: number): void {
    this.currentPosition = this.pressedPosition - right / SWIPE_PER_STOP;
  }

  release(screenWidthsPerSecond: number): void {
    const flick = (-screenWidthsPerSecond / SWIPE_PER_STOP) * FLICK_SECONDS;
    const limitedFlick = Math.max(-MAX_FLICK_STOPS, Math.min(MAX_FLICK_STOPS, flick));
    this.moveTo(Math.round(this.currentPosition + limitedFlick));
  }

  /** Goes the short way round. */
  goTo(index: number): void {
    const halfway = this.stopCount / 2;
    const difference = this.wrap(index - this.currentPosition + halfway) - halfway;
    this.reportedStop = null;
    this.moveTo(Math.round(this.currentPosition + difference));
  }

  /** Returns the stop it has just settled on, once, or null. */
  step(seconds: number): number | null {
    if (!this.isMoving) {
      return null;
    }
    const ease = this.isMotionReduced ? 1 : 1 - Math.exp(-SETTLE_EASE_PER_SECOND * seconds);
    this.currentPosition += (this.target - this.currentPosition) * ease;
    if (Math.abs(this.target - this.currentPosition) > SETTLED_DISTANCE) {
      return null;
    }
    this.isMoving = false;
    this.currentPosition = this.wrap(this.target);
    if (this.currentPosition === this.reportedStop) {
      return null;
    }
    this.reportedStop = this.currentPosition;
    return this.reportedStop;
  }

  private moveTo(target: number): void {
    this.target = target;
    this.isMoving = true;
  }

  private wrap(position: number): number {
    return ((position % this.stopCount) + this.stopCount) % this.stopCount;
  }
}
