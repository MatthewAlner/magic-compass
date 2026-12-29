import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ParkSelection } from '../settings/settings.service';

import { ParkPickerComponent } from './park-picker.component';
import { createParkStops } from './park-stops';

describe('ParkPickerComponent', () => {
  let fixture: ComponentFixture<ParkPickerComponent>;
  let element: HTMLElement;
  let radios: HTMLInputElement[];
  let choices: ParkSelection[];

  beforeEach(async () => {
    choices = [];
    fixture = TestBed.createComponent(ParkPickerComponent);
    fixture.componentRef.setInput('stops', createParkStops({ latitude: 51.5074, longitude: -0.1278 }));
    fixture.componentRef.setInput('selection', 'nearest');
    fixture.componentInstance.selectionChange.subscribe(selection => choices.push(selection));
    await fixture.whenStable();
    element = fixture.nativeElement;
    radios = [...element.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  });

  function findVisibleName() {
    return element.querySelector('.focused-name')?.textContent!.trim() ?? null;
  }

  it('is a named group with a radio for every stop', () => {
    expect(element.querySelector('fieldset legend')!.textContent!.trim()).toBe('Point the compass to');
    const names = radios.map(radio => radio.labels![0].textContent!.trim());
    expect(names).toHaveLength(7);
    expect(names[0]).toBe('Nearest, Paris, 358 km');
    expect(names[4]).toBe('Tokyo, 9,571 km');
  });

  it('checks the current selection, and follows it', async () => {
    expect(radios.map(({ checked }) => checked).indexOf(true)).toBe(0);
    fixture.componentRef.setInput('selection', 'tokyo');
    await fixture.whenStable();
    expect(radios.map(({ checked }) => checked).indexOf(true)).toBe(4);
  });

  it('emits a choice once', () => {
    radios[4].click();
    expect(choices).toEqual(['tokyo']);
  });

  it('shows the focused option while used from the keyboard', async () => {
    expect(findVisibleName()).toBeNull();
    vi.spyOn(radios[4], 'matches').mockImplementation(selector => selector === ':focus-visible');
    radios[4].dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    expect(findVisibleName()).toBe('Tokyo, 9,571 km');
    radios[4].dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
    expect(findVisibleName()).toBeNull();
  });
});
