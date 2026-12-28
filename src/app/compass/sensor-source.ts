import type { SensorProblem } from './compass-reading';

export type StopWatching = () => Promise<void>;

export interface SensorSource<Value> {
  /**
   * Returns the stop function straight away, so a caller can stop even while a permission prompt is open. Nothing is
   * reported after stopping.
   */
  watch(report: (update: Value | SensorProblem) => void): StopWatching;
}
