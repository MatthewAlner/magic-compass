import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ParkSelection } from '../../settings/settings.service';
import { createParkStops } from '../park-stops';

import type { SceneState } from './compass-scene.component';
import { CompassSceneComponent } from './compass-scene.component';
import { CREATE_COMPASS_VIEW } from './compass-view';
import { FakeCompassView } from './fake-compass-view';

const STOPS = createParkStops({ latitude: 51.5074, longitude: -0.1278 });
const TOKYO = STOPS.findIndex(({ selection }) => selection === 'tokyo');

describe('CompassSceneComponent', () => {
  let views: FakeCompassView[];
  let createView: ReturnType<typeof vi.fn>;
  let states: SceneState[];
  let selections: ParkSelection[];
  let reducedMotion: EventTarget & { matches: boolean };
  let fixture: ComponentFixture<CompassSceneComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    views = [];
    states = [];
    selections = [];
    createView = vi.fn(async () => {
      const view = new FakeCompassView();
      views.push(view);
      return view;
    });
    reducedMotion = Object.assign(new EventTarget(), { matches: false });
    vi.spyOn(window, 'matchMedia').mockImplementation(query => {
      expect(query).toBe('(prefers-reduced-motion: reduce)');
      return reducedMotion as unknown as MediaQueryList;
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({ providers: [{ provide: CREATE_COMPASS_VIEW, useValue: createView }] });
  });

  afterEach(() => vi.restoreAllMocks());

  async function show() {
    fixture = TestBed.createComponent(CompassSceneComponent);
    fixture.componentInstance.stateChange.subscribe(state => states.push(state));
    fixture.componentInstance.selectionChange.subscribe(selection => selections.push(selection));
    fixture.componentRef.setInput('stops', STOPS);
    fixture.componentRef.setInput('selection', 'nearest');
    fixture.componentRef.setInput('pointerDegrees', null);
    fixture.componentRef.setInput('tilt', null);
    element = fixture.nativeElement;
    await settle();
  }

  /** Lets promises finish, then the resulting changes draw. */
  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  function findProgressBar() {
    return element.querySelector('[role="progressbar"]');
  }

  function findTryAgainButton() {
    return element.querySelector<HTMLElement>('ion-button');
  }

  it('hides the canvas from screen readers', async () => {
    await show();
    expect(element.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows how much has loaded', async () => {
    await show();
    views[0].reportProgress(0.4);
    await settle();
    expect(findProgressBar()!.getAttribute('aria-valuenow')).toBe('40');
    expect(element.textContent).toContain('Loading 40%');
  });

  it('says what is happening between the download and the first picture', async () => {
    await show();
    views[0].reportProgress(1);
    await settle();
    expect(element.textContent).toContain('Polishing the brass…');
  });

  it('removes the bar once loaded', async () => {
    await show();
    views[0].finishLoading();
    await settle();
    expect(states.at(-1)).toBe('ready');
    expect(findProgressBar()).toBeNull();
  });

  it('offers to try again after a failure', async () => {
    await show();
    views[0].failLoading(new Error('No signal'));
    await settle();
    expect(states.at(-1)).toBe('failed');
    expect(element.textContent).toContain("The compass didn't finish loading.");

    findTryAgainButton()!.click();
    await settle();
    expect(views[0].destroy).toHaveBeenCalledOnce();
    expect(findProgressBar()!.getAttribute('aria-valuenow')).toBe('0');

    views[1].finishLoading();
    await settle();
    expect(states.at(-1)).toBe('ready');
    expect(findTryAgainButton()).toBeNull();
  });

  it('offers to try again when the device cannot draw 3D', async () => {
    createView.mockRejectedValueOnce(new Error('No WebGL'));
    await show();
    expect(states.at(-1)).toBe('failed');
    findTryAgainButton()!.click();
    await settle();
    expect(views[0].load).toHaveBeenCalledOnce();
  });

  it('ignores progress reported after a failure', async () => {
    await show();
    views[0].failLoading(new Error('No signal'));
    await settle();
    views[0].reportProgress(0.9);
    await settle();
    expect(element.textContent).toContain("The compass didn't finish loading.");
    expect(findProgressBar()).toBeNull();

    findTryAgainButton()!.click();
    await settle();
    views[0].reportProgress(0.9);
    await settle();
    expect(findProgressBar()!.getAttribute('aria-valuenow')).toBe('0');
  });

  it('passes the pointer on', async () => {
    await show();
    fixture.componentRef.setInput('pointerDegrees', 54);
    await settle();
    expect(views[0].setPointer).toHaveBeenLastCalledWith(54);
    fixture.componentRef.setInput('pointerDegrees', 60);
    await settle();
    expect(views[0].setPointer).toHaveBeenLastCalledWith(60);
  });

  it('passes the reduced motion setting on', async () => {
    reducedMotion.matches = true;
    await show();
    expect(views[0].setReducedMotion).toHaveBeenLastCalledWith(true);

    reducedMotion.matches = false;
    reducedMotion.dispatchEvent(new Event('change'));
    await settle();
    expect(views[0].setReducedMotion).toHaveBeenLastCalledWith(false);
  });

  it('passes the tilt on', async () => {
    await show();
    fixture.componentRef.setInput('tilt', { pitch: 1, roll: 0.5 });
    await settle();
    expect(views[0].setTilt).toHaveBeenLastCalledWith({ pitch: 1, roll: 0.5 });
  });

  describe('dragging', () => {
    let canvas: HTMLCanvasElement;

    beforeEach(async () => {
      await show();
      views[0].finishLoading();
      await settle();
      canvas = element.querySelector('canvas')!;
      // jsdom has no layout and no pointer capture.
      Object.defineProperty(canvas, 'clientWidth', { value: 400 });
      canvas.setPointerCapture = vi.fn();
    });

    function send(type: string, pointerId: number, x: number, y: number) {
      const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true });
      canvas.dispatchEvent(Object.assign(event, { pointerId }));
    }

    it.each(['pointerup', 'pointercancel'])('leans the compass until %s', endEvent => {
      send('pointerdown', 1, 100, 200);
      expect(views[0].pressCompass).toHaveBeenCalledWith(100, 200);
      expect(canvas.setPointerCapture).toHaveBeenCalledWith(1);
      send('pointermove', 1, 140, 180);
      expect(views[0].dragCompass).toHaveBeenLastCalledWith(0.1, -0.05);
      send(endEvent, 1, 140, 180);
      expect(views[0].releaseCompass).toHaveBeenCalledOnce();
      send('pointermove', 1, 300, 300);
      expect(views[0].dragCompass).toHaveBeenCalledOnce();
    });

    it('ignores a second finger', () => {
      send('pointerdown', 1, 100, 200);
      send('pointerdown', 2, 150, 200);
      expect(views[0].pressCompass).toHaveBeenCalledOnce();
      send('pointermove', 2, 300, 300);
      expect(views[0].dragCompass).not.toHaveBeenCalled();
      send('pointerup', 2, 300, 300);
      expect(views[0].releaseCompass).not.toHaveBeenCalled();
      send('pointermove', 1, 140, 200);
      expect(views[0].dragCompass).toHaveBeenCalledOnce();
    });

    it('leaves the ring alone when it starts on the compass', () => {
      send('pointerdown', 1, 100, 200);
      send('pointermove', 1, 140, 180);
      send('pointerup', 1, 140, 180);
      expect(views[0].pressRing).not.toHaveBeenCalled();
      expect(views[0].releaseRing).not.toHaveBeenCalled();
    });

    describe('off the compass', () => {
      beforeEach(() => {
        views[0].pressCompass.mockReturnValue(false);
        views[0].goToStop.mockClear();
      });

      it('turns the ring', () => {
        send('pointerdown', 1, 300, 600);
        expect(views[0].pressRing).toHaveBeenCalledOnce();
        send('pointermove', 1, 200, 610);
        expect(views[0].dragRing).toHaveBeenLastCalledWith(-0.25);
        send('pointerup', 1, 200, 610);
        expect(views[0].releaseRing).toHaveBeenCalledOnce();
        expect(views[0].releaseRing.mock.lastCall![0]).toBeLessThanOrEqual(0);
        expect(views[0].releaseCompass).not.toHaveBeenCalled();
        expect(views[0].goToStop).not.toHaveBeenCalled();
      });

      it('forgets the flick when the finger stopped before letting go', () => {
        vi.spyOn(performance, 'now').mockReturnValue(1000);
        send('pointerdown', 1, 300, 600);
        send('pointermove', 1, 200, 600);
        vi.spyOn(performance, 'now').mockReturnValue(1500);
        send('pointerup', 1, 200, 600);
        expect(views[0].releaseRing).toHaveBeenCalledWith(0);
      });

      it('goes to a tapped medallion', () => {
        views[0].findStop.mockReturnValue(TOKYO);
        send('pointerdown', 1, 300, 600);
        send('pointermove', 1, 303, 602);
        send('pointerup', 1, 303, 602);
        expect(views[0].findStop).toHaveBeenCalledWith(303, 602);
        expect(views[0].goToStop).toHaveBeenCalledWith(TOKYO);
      });

      it('does not treat a swipe that ends on a medallion as a tap', () => {
        views[0].findStop.mockReturnValue(TOKYO);
        send('pointerdown', 1, 300, 600);
        send('pointermove', 1, 200, 600);
        send('pointerup', 1, 200, 600);
        expect(views[0].goToStop).not.toHaveBeenCalled();
      });
    });
  });

  it('passes the stops on, and goes to the selected one', async () => {
    await show();
    expect(views[0].setStops).toHaveBeenLastCalledWith(STOPS);
    expect(views[0].goToStop).toHaveBeenLastCalledWith(0);
    fixture.componentRef.setInput('selection', 'tokyo');
    await settle();
    expect(views[0].goToStop).toHaveBeenLastCalledWith(TOKYO);
  });

  it('does not move the ring when only the distances change', async () => {
    await show();
    views[0].goToStop.mockClear();
    fixture.componentRef.setInput('stops', createParkStops({ latitude: 52, longitude: 0 }));
    await settle();
    expect(views[0].goToStop).not.toHaveBeenCalled();
  });

  it('emits the stop the ring settles on, unless it is already selected', async () => {
    await show();
    views[0].settleOnStop(TOKYO);
    expect(selections).toEqual(['tokyo']);
    fixture.componentRef.setInput('selection', 'tokyo');
    await settle();
    views[0].settleOnStop(TOKYO);
    expect(selections).toEqual(['tokyo']);
  });

  it('cleans up when destroyed before the view exists', async () => {
    const view = new FakeCompassView();
    let provideView!: (view: FakeCompassView) => void;
    createView.mockReturnValueOnce(new Promise(resolve => (provideView = resolve)));
    await show();
    const statesBefore = [...states];

    fixture.destroy();
    provideView(view);
    await new Promise(resolve => setTimeout(resolve));
    expect(view.destroy).toHaveBeenCalledOnce();
    expect(view.load).not.toHaveBeenCalled();
    expect(states).toEqual(statesBefore);
  });

  it('cleans up when destroyed while files are loading', async () => {
    await show();
    const statesBefore = [...states];
    fixture.destroy();
    expect(views[0].destroy).toHaveBeenCalledOnce();
    views[0].failLoading(new Error('Aborted'));
    await new Promise(resolve => setTimeout(resolve));
    expect(states).toEqual(statesBefore);
  });
});
