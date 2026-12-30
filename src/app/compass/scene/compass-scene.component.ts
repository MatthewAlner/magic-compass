import type { ElementRef } from '@angular/core';
import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

import { BrassButtonComponent } from '../../brass-button/brass-button.component';
import type { ParkSelection } from '../../settings/settings.service';
import type { ParkStop } from '../park-stops';
import type { Tilt } from '../tilt-source';

import type { CompassView } from './compass-view';
import { CREATE_COMPASS_VIEW } from './compass-view';

export type SceneState = 'loading' | 'ready' | 'failed';

interface Drag {
  pointerId: number;
  grip: 'compass' | 'ring';
  startX: number;
  startY: number;
  /** Where the finger was, and when, for working out how fast it lets go. */
  path: { x: number; time: number }[];
}

/** A finger rarely stays perfectly still during a tap. */
const TAP_PIXELS = 10;
const FLICK_MS = 100;

@Component({
  selector: 'app-compass-scene',
  template: `
    <canvas
      #canvas
      aria-hidden="true"
      (pointerdown)="startDrag($event)"
      (pointermove)="continueDrag($event)"
      (pointerup)="endDrag($event)"
      (pointercancel)="endDrag($event, true)"
    ></canvas>
    @if (state() === 'loading') {
      <div class="notice">
        <p>{{ progressText() }}</p>
        <div
          class="track"
          role="progressbar"
          aria-label="Loading the compass"
          aria-valuemin="0"
          aria-valuemax="100"
          [attr.aria-valuenow]="percentLoaded()"
        >
          <div class="bar" [style.width.%]="percentLoaded()"></div>
        </div>
      </div>
    }
    <div role="status">
      @if (state() === 'failed') {
        <div class="notice">
          <p>The compass didn't finish loading.</p>
          <app-brass-button (click)="load()">Try again</app-brass-button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: #2b211c;
      color: #fff;
    }

    canvas {
      display: block;
      width: 100%;
      height: 100%;
      touch-action: none;
    }

    .notice {
      position: absolute;
      top: 50%;
      left: 50%;
      width: min(80%, 20rem);
      transform: translate(-50%, -50%);
      text-align: center;
    }

    .track {
      height: 0.375rem;
      border-radius: 1rem;
      overflow: hidden;
      background: #6b5a4e;
    }

    .bar {
      height: 100%;
      background: #f0c674;
    }
  `,
  imports: [BrassButtonComponent],
})
export class CompassSceneComponent {
  readonly pointerDegrees = input.required<number | null>();
  readonly tilt = input.required<Tilt | null>();
  readonly stops = input.required<readonly ParkStop[]>();
  readonly selection = input.required<ParkSelection>();
  readonly selectionChange = output<ParkSelection>();
  readonly stateChange = output<SceneState>();

  protected readonly state = signal<SceneState>('loading');
  private readonly progress = signal(0);
  protected readonly percentLoaded = computed(() => Math.round(this.progress() * 100));
  protected readonly progressText = computed(() =>
    this.progress() < 1 ? `Loading ${this.percentLoaded()}%` : 'Polishing the brass…',
  );

  private readonly createView = inject(CREATE_COMPASS_VIEW);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly view = signal<CompassView | null>(null);
  private readonly isMotionReduced = this.watchReducedMotion();
  private readonly selectedStop = computed(() =>
    this.stops().findIndex(({ selection }) => selection === this.selection()),
  );
  /** Changes with every attempt and on leaving, so a slow attempt can tell it's been overtaken. */
  private attempt = 0;
  private drag: Drag | null = null;

  constructor() {
    afterNextRender(() => void this.load());
    effect(() => this.view()?.setPointer(this.pointerDegrees()));
    effect(() => this.view()?.setTilt(this.tilt()));
    // Stops first: the view needs to know how many there are before it goes to one.
    effect(() => this.view()?.setStops(this.stops()));
    effect(() => this.view()?.goToStop(this.selectedStop()));
    effect(() => this.view()?.setReducedMotion(this.isMotionReduced()));
    inject(DestroyRef).onDestroy(() => this.abandonAttempt());
  }

  protected async load(): Promise<void> {
    const attempt = this.abandonAttempt();
    const isCurrent = () => attempt === this.attempt;
    this.view.set(null);
    this.progress.set(0);
    this.changeState('loading');
    try {
      const view = await this.createView(this.canvas().nativeElement);
      if (!isCurrent()) {
        view.destroy();
        return;
      }
      view.onStopSettled(index => this.selectStop(index));
      view.onStopPassed(() => void ignoreFailure(Haptics.selectionChanged()));
      this.view.set(view);
      await view.load(fraction => {
        if (isCurrent()) {
          this.progress.set(fraction);
        }
      });
      if (isCurrent()) {
        this.changeState('ready');
      }
    } catch (error) {
      if (isCurrent()) {
        console.error('Could not load the compass', error);
        this.changeState('failed');
      }
    }
  }

  /** Starting on the compass leans it, and starting anywhere else turns the ring. */
  protected startDrag({ pointerId, clientX, clientY }: PointerEvent): void {
    const view = this.view();
    if (this.drag || !view || this.state() !== 'ready') {
      return;
    }
    const { x, y } = this.toCanvasPixels(clientX, clientY);
    const grip = view.pressCompass(x, y) ? 'compass' : 'ring';
    if (grip === 'ring') {
      view.pressRing();
      void ignoreFailure(Haptics.selectionStart());
    }
    // Keeps the drag going when the finger slides over a button or off the edge.
    this.canvas().nativeElement.setPointerCapture(pointerId);
    this.drag = { pointerId, grip, startX: clientX, startY: clientY, path: [{ x: clientX, time: performance.now() }] };
  }

  protected continueDrag({ pointerId, clientX, clientY }: PointerEvent): void {
    if (this.drag?.pointerId !== pointerId) {
      return;
    }
    const { clientWidth } = this.canvas().nativeElement;
    const right = (clientX - this.drag.startX) / clientWidth;
    if (this.drag.grip === 'compass') {
      this.view()?.dragCompass(right, (clientY - this.drag.startY) / clientWidth);
      return;
    }
    this.drag.path = [...this.findRecentPath(this.drag), { x: clientX, time: performance.now() }];
    this.view()?.dragRing(right);
  }

  /** Cancelled is when the system interrupts, such as for a call. */
  protected endDrag({ pointerId, clientX, clientY }: PointerEvent, isCancelled = false): void {
    const { drag } = this;
    if (drag?.pointerId !== pointerId) {
      return;
    }
    this.drag = null;
    if (drag.grip === 'compass') {
      this.view()?.releaseCompass();
      void ignoreFailure(Haptics.impact({ style: ImpactStyle.Light }));
      return;
    }
    this.view()?.releaseRing(isCancelled ? 0 : this.findSpeed(drag));
    const isTap = !isCancelled && Math.hypot(clientX - drag.startX, clientY - drag.startY) < TAP_PIXELS;
    if (isTap) {
      const { x, y } = this.toCanvasPixels(clientX, clientY);
      const tappedStop = this.view()?.findStop(x, y) ?? null;
      if (tappedStop !== null) {
        this.view()?.goToStop(tappedStop);
      }
    }
  }

  private selectStop(index: number): void {
    void ignoreFailure(Haptics.selectionEnd());
    const { selection } = this.stops()[index];
    if (selection !== this.selection()) {
      this.selectionChange.emit(selection);
    }
  }

  /** In screen widths a second. A finger that stopped before letting go isn't flicking. */
  private findSpeed(drag: Drag): number {
    const path = this.findRecentPath(drag);
    const seconds = path.length > 1 ? (performance.now() - path[0].time) / 1000 : 0;
    return seconds > 0 ? (path.at(-1)!.x - path[0].x) / this.canvas().nativeElement.clientWidth / seconds : 0;
  }

  private findRecentPath({ path }: Drag): Drag['path'] {
    const oldestTime = performance.now() - FLICK_MS;
    return path.filter(({ time }) => time >= oldestTime);
  }

  private toCanvasPixels(clientX: number, clientY: number): { x: number; y: number } {
    const { left, top } = this.canvas().nativeElement.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  }

  private abandonAttempt(): number {
    this.view()?.destroy();
    this.drag = null;
    return ++this.attempt;
  }

  private changeState(state: SceneState): void {
    this.state.set(state);
    this.stateChange.emit(state);
  }

  private watchReducedMotion() {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isReduced = signal(query.matches);
    const update = () => isReduced.set(query.matches);
    query.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', update));
    return isReduced.asReadonly();
  }
}

/** Not every device can buzz, and it doesn't matter when it can't. */
async function ignoreFailure(haptics: Promise<void>): Promise<void> {
  await haptics.catch(() => undefined);
}
