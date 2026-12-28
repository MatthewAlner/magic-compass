import { signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { CompassReading, CompassStatus } from './compass-reading';
import { createCompassReading } from './compass-reading';
import { CompassPage } from './compass.page';
import { CompassService } from './compass.service';

describe('CompassPage', () => {
  const idleReading = createCompassReading({
    isStarted: false,
    location: 'waiting',
    heading: 'waiting',
    selection: 'nearest',
  });
  const reading = signal<CompassReading>(idleReading);
  const canStart = signal(true);
  const start = vi.fn();
  const stop = vi.fn();
  let fixture: ComponentFixture<CompassPage>;
  let page: HTMLElement;

  async function show(status: CompassStatus, isStartable: boolean) {
    reading.set({ ...idleReading, status });
    canStart.set(isStartable);
    await fixture.whenStable();
  }

  function findStartButton() {
    return page.querySelector<HTMLElement>('ion-content ion-button');
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: CompassService, useValue: { reading, canStart, start, stop } }],
    });
    fixture = TestBed.createComponent(CompassPage);
    page = fixture.nativeElement;
    await show('idle', true);
  });

  it('prints the reading as JSON', () => {
    expect(JSON.parse(page.querySelector('pre')!.textContent!)).toEqual(idleReading);
  });

  it('starts the compass from the button', () => {
    const button = findStartButton()!;
    expect(button.textContent!.trim()).toBe('Start');
    button.click();
    expect(start).toHaveBeenCalledOnce();
  });

  it('offers to try again after a problem', async () => {
    await show('location-denied', true);
    expect(findStartButton()!.textContent!.trim()).toBe('Try again');
  });

  it('hides the button while running', async () => {
    await show('ready', false);
    expect(findStartButton()).toBeNull();
  });

  it('opens the credits, and opens them again after they were swiped away', async () => {
    const creditsButton = page.querySelector<HTMLElement>('ion-header ion-button')!;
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
