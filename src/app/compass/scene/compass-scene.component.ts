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
import { IonButton } from '@ionic/angular';

import type { CompassView } from './compass-view';
import { CREATE_COMPASS_VIEW } from './compass-view';

export type SceneState = 'loading' | 'ready' | 'failed';

@Component({
  selector: 'app-compass-scene',
  template: `
    <canvas #canvas aria-hidden="true"></canvas>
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
          <ion-button (click)="load()">Try again</ion-button>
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
  imports: [IonButton],
})
export class CompassSceneComponent {
  readonly pointerDegrees = input.required<number | null>();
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
  /** Changes with every attempt and on leaving, so a slow attempt can tell it's been overtaken. */
  private attempt = 0;

  constructor() {
    afterNextRender(() => void this.load());
    effect(() => this.view()?.setPointer(this.pointerDegrees()));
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

  private abandonAttempt(): number {
    this.view()?.destroy();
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
