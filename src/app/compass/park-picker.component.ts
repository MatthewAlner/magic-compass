import { Component, computed, input, output, signal } from '@angular/core';

import type { ParkSelection } from '../settings/settings.service';

import type { ParkStop } from './park-stops';
import { describeStop } from './park-stops';

/** The medallions, as a radio group for keyboards and screen readers. Sighted touch users only see the medallions. */
@Component({
  selector: 'app-park-picker',
  template: `
    <fieldset class="visually-hidden">
      <legend>Point the compass to</legend>
      @for (option of options(); track option.selection) {
        <label>
          <input
            type="radio"
            name="park"
            [value]="option.selection"
            [checked]="option.selection === selection()"
            (change)="selectionChange.emit(option.selection)"
            (focus)="showFocus($event, option.selection)"
            (blur)="focusedSelection.set(null)"
          />
          {{ option.name }}
        </label>
      }
    </fieldset>
    @if (focusedName(); as name) {
      <p class="focused-name" aria-hidden="true">{{ name }}</p>
    }
  `,
  styles: `
    .focused-name {
      margin: 0 0 0.5rem;
      padding: 0.375rem 1rem;
      border-radius: 1.25rem;
      outline: 3px solid #f0c674;
      background: #1e1612;
      color: #fff;
    }
  `,
})
export class ParkPickerComponent {
  readonly stops = input.required<readonly ParkStop[]>();
  readonly selection = input.required<ParkSelection>();
  readonly selectionChange = output<ParkSelection>();

  protected readonly focusedSelection = signal<ParkSelection | null>(null);
  protected readonly options = computed(() =>
    this.stops().map(stop => ({ selection: stop.selection, name: describeStop(stop) })),
  );
  protected readonly focusedName = computed(
    () => this.options().find(({ selection }) => selection === this.focusedSelection())?.name,
  );

  /** The radio group can't be seen, so its focus has to show somewhere else. */
  protected showFocus(event: FocusEvent, selection: ParkSelection): void {
    if ((event.target as HTMLElement).matches(':focus-visible')) {
      this.focusedSelection.set(selection);
    }
  }
}
