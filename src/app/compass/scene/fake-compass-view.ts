import type { CompassView } from './compass-view';

/** Stands in for the 3D view in unit tests, where there's no WebGL. The test decides how loading goes. */
export class FakeCompassView implements CompassView {
  reportProgress!: (fraction: number) => void;
  finishLoading!: () => void;
  failLoading!: (error: Error) => void;

  settleOnStop!: (index: number) => void;
  passStop!: () => void;

  readonly load = vi.fn(
    (reportProgress: (fraction: number) => void) =>
      new Promise<void>((resolve, reject) => {
        this.reportProgress = reportProgress;
        this.finishLoading = resolve;
        this.failLoading = reject;
      }),
  );
  readonly setPointer = vi.fn<CompassView['setPointer']>();
  readonly setTilt = vi.fn<CompassView['setTilt']>();
  readonly pressCompass = vi.fn<CompassView['pressCompass']>(() => true);
  readonly dragCompass = vi.fn<CompassView['dragCompass']>();
  readonly releaseCompass = vi.fn<CompassView['releaseCompass']>();
  readonly setStops = vi.fn<CompassView['setStops']>();
  readonly goToStop = vi.fn<CompassView['goToStop']>();
  readonly pressRing = vi.fn<CompassView['pressRing']>();
  readonly dragRing = vi.fn<CompassView['dragRing']>();
  readonly releaseRing = vi.fn<CompassView['releaseRing']>();
  readonly findStop = vi.fn<CompassView['findStop']>(() => null);
  readonly setReducedMotion = vi.fn<CompassView['setReducedMotion']>();
  onStopSettled(listener: (index: number) => void): void {
    this.settleOnStop = listener;
  }

  onStopPassed(listener: () => void): void {
    this.passStop = listener;
  }

  readonly destroy = vi.fn<CompassView['destroy']>();
}
