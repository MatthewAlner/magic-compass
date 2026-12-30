import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ParkSelection } from '../settings/settings.service';
import { SettingsService } from '../settings/settings.service';

import type { CompassReading, CompassStatus } from './compass-reading';
import { createCompassReading } from './compass-reading';
import { CompassPage } from './compass.page';
import { CompassService } from './compass.service';
import { CREATE_COMPASS_VIEW } from './scene/compass-view';
import { FakeCompassView } from './scene/fake-compass-view';
import type { Tilt } from './tilt-source';

describe('CompassPage', () => {
  const idleReading = createCompassReading({
    isStarted: false,
    location: 'waiting',
    heading: 'waiting',
    selection: 'nearest',
  });
  const readyReading: CompassReading = {
    ...idleReading,
    status: 'ready',
    target: { id: 'paris', name: 'Paris', distanceKm: 358, bearingDegrees: 144 },
    pointerDegrees: 54,
  };
  const reading = signal<CompassReading>(idleReading);
  const canStart = signal(true);
  const tilt = signal<Tilt | null>(null);
  const start = vi.fn();
  const selectPark = vi.fn<(selection: ParkSelection) => Promise<void>>();
  const stop = vi.fn();
  let view: FakeCompassView;
  let fixture: ComponentFixture<CompassPage>;
  let page: HTMLElement;

  async function show(newReading: CompassReading, isStartable: boolean) {
    reading.set(newReading);
    canStart.set(isStartable);
    await settle();
  }

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function finishLoading() {
    view.finishLoading();
    await settle();
  }

  function findButton(name: string) {
    return [...page.querySelectorAll<HTMLElement>('ion-button')].find(button => button.textContent!.trim() === name);
  }

  function findStatusTexts() {
    return [...page.querySelectorAll('[role="status"]')].map(element => element.textContent!.trim());
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    selectPark.mockResolvedValue();
    tilt.set(null);
    view = new FakeCompassView();
    TestBed.configureTestingModule({
      providers: [
        { provide: CompassService, useValue: { reading, canStart, tilt, start, stop } },
        { provide: SettingsService, useValue: { selectPark } },
        { provide: CREATE_COMPASS_VIEW, useValue: async () => view },
      ],
    });
    fixture = TestBed.createComponent(CompassPage);
    page = fixture.nativeElement;
    await show(idleReading, true);
  });

  it('offers to open the compass once it has loaded', async () => {
    expect(findButton('Open the compass')).toBeUndefined();
    await finishLoading();
    expect(findButton('Open the compass')).toBeDefined();
  });

  it('covers the compass until it is opened', async () => {
    const findInert = () => [...page.querySelectorAll('[inert]')].map(element => element.localName);
    expect(page.querySelector('.cover')).toBeNull();
    await finishLoading();
    expect(page.querySelector('.cover')).not.toBeNull();
    expect(findInert()).toEqual(['app-compass-scene', 'app-park-picker']);
    await show({ ...idleReading, status: 'waiting' }, false);
    expect(page.querySelector('.cover')).toBeNull();
    expect(findInert()).toEqual([]);
  });

  it('starts within the tap, because iPhones only allow motion access then', async () => {
    await finishLoading();
    findButton('Open the compass')!.click();
    expect(start).toHaveBeenCalledOnce();
  });

  it.each<[CompassStatus, string, boolean]>([
    ['waiting', 'Finding your way…', false],
    ['location-denied', 'Magic Compass needs your location to find the way. Allow it in settings.', true],
    ['location-unavailable', "Your location isn't available right now.", true],
    ['heading-denied', "Magic Compass needs motion access to know which way you're facing.", true],
    ['heading-unavailable', "This device doesn't seem to have a compass.", true],
  ])('explains %s', async (status, text, isStartable) => {
    await finishLoading();
    await show({ ...idleReading, status }, isStartable);
    expect(findStatusTexts()).toContain(text);
    expect(findButton('Try again') !== undefined).toBe(isStartable);
    findButton('Try again')?.click();
    expect(start).toHaveBeenCalledTimes(isStartable ? 1 : 0);
  });

  it('shows the park and the way to turn, without announcing every change', async () => {
    await finishLoading();
    await show(readyReading, false);
    expect(page.textContent).toContain('Paris, 358 km');
    expect(page.textContent).toContain('54° to your right');
    expect(findStatusTexts().join('')).toBe('');
    expect(page.querySelector('.directions.visually-hidden')).not.toBeNull();
    expect(view.setPointer).toHaveBeenLastCalledWith(54);
  });

  it('saves a park picked with the ring, once', async () => {
    await finishLoading();
    view.settleOnStop(4);
    expect(selectPark.mock.calls).toEqual([['tokyo']]);
  });

  it('saves a park picked with the radio group, once', async () => {
    await finishLoading();
    page.querySelectorAll<HTMLElement>('input[type="radio"]')[4].click();
    expect(selectPark.mock.calls).toEqual([['tokyo']]);
  });

  it('says when a choice could not be saved, until the next one is', async () => {
    const warning = "Your choice won't be remembered next time.";
    await finishLoading();
    selectPark.mockRejectedValueOnce(new Error('Storage is full'));
    view.settleOnStop(4);
    await settle();
    expect(findStatusTexts()).toContain(warning);
    view.settleOnStop(5);
    await settle();
    expect(findStatusTexts()).not.toContain(warning);
  });

  it('leaves the medallions alone when only the heading changes', async () => {
    const location = { latitude: 51.5074, longitude: -0.1278, accuracyMetres: 12 };
    await show({ ...readyReading, location }, false);
    view.setStops.mockClear();
    await show({ ...readyReading, location, pointerDegrees: 60 }, false);
    expect(view.setPointer).toHaveBeenLastCalledWith(60);
    expect(view.setStops).not.toHaveBeenCalled();
  });

  it('leans the compass with the phone', async () => {
    tilt.set({ pitch: 1, roll: 0 });
    await settle();
    expect(view.setTilt).toHaveBeenLastCalledWith({ pitch: 1, roll: 0 });
  });

  it('still works when the compass cannot be drawn', async () => {
    view.failLoading(new Error('No WebGL'));
    await settle();
    findButton('Open the compass')!.click();
    expect(start).toHaveBeenCalledOnce();
    await show(readyReading, false);
    expect(page.querySelector('.directions:not(.visually-hidden)')!.textContent).toContain('Paris, 358 km');
  });

  it('opens the credits, and opens them again after they were swiped away', async () => {
    const creditsButton = page.querySelector<HTMLElement>('ion-button.credits')!;
    const modal = page.querySelector<HTMLIonModalElement>('ion-modal')!;
    expect(modal.isOpen).toBe(false);

    creditsButton.click();
    await fixture.whenStable();
    expect(modal.isOpen).toBe(true);

    modal.dispatchEvent(new CustomEvent('didDismiss'));
    await fixture.whenStable();
    expect(modal.isOpen).toBe(false);

    creditsButton.click();
    await fixture.whenStable();
    expect(modal.isOpen).toBe(true);
  });

  it('stops the compass when leaving the page', () => {
    fixture.destroy();
    expect(stop).toHaveBeenCalledOnce();
  });
});
