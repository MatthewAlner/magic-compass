import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { CreditsComponent } from './credits.component';

describe('CreditsComponent', () => {
  let fixture: ComponentFixture<CreditsComponent>;
  let element: HTMLElement;
  let links: HTMLAnchorElement[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(CreditsComponent);
    await fixture.whenStable();
    element = fixture.nativeElement;
    links = [...element.querySelectorAll('a')];
  });

  it('credits the model and says it was changed', () => {
    const text = element.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain(
      '"Fantasy Compass" by Mikołaj Michalak (Nillusion) is licensed under Creative Commons Attribution',
    );
    expect(text).toContain('changed for this app');
    expect(text).toContain('cables and a side knob were removed');
    expect(text).toContain('Poly Haven');
    expect(text).toContain('IM Fell English SC by Igino Marini');
    expect(links.map(link => link.href)).toEqual([
      'https://skfb.ly/oU9Hv',
      'https://creativecommons.org/licenses/by/4.0/',
      'https://polyhaven.com/a/venice_sunset',
      'https://fonts.google.com/specimen/IM+Fell+English+SC',
      'https://openfontlicense.org/',
    ]);
  });

  it('opens links outside the app', () => {
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener');
    }
  });

  it('asks to be closed from the Close button', () => {
    const onClosed = vi.fn();
    fixture.componentInstance.closed.subscribe(onClosed);
    const button = element.querySelector<HTMLElement>('ion-button')!;
    expect(button.textContent!.trim()).toBe('Close');
    button.click();
    expect(onClosed).toHaveBeenCalledOnce();
  });
});
