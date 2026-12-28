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
    const button = page.querySelector<HTMLElement>('ion-button')!;
    expect(button.textContent!.trim()).toBe('Start');
    button.click();
    expect(start).toHaveBeenCalledOnce();
  });

  it('offers to try again after a problem', async () => {
    await show('location-denied', true);
    expect(page.querySelector('ion-button')!.textContent!.trim()).toBe('Try again');
  });

  it('hides the button while running', async () => {
    await show('ready', false);
    expect(page.querySelector('ion-button')).toBeNull();
  });

  it('stops the compass when leaving the page', () => {
    fixture.destroy();
    expect(stop).toHaveBeenCalledOnce();
  });
});
