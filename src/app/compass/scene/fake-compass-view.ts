import type { CompassView } from './compass-view';

/** Stands in for the 3D view in unit tests, where there's no WebGL. The test decides how loading goes. */
export class FakeCompassView implements CompassView {
  reportProgress!: (fraction: number) => void;
  finishLoading!: () => void;
  failLoading!: (error: Error) => void;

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
  readonly setReducedMotion = vi.fn<CompassView['setReducedMotion']>();
  readonly destroy = vi.fn<CompassView['destroy']>();
}
