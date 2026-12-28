import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let service: SettingsService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(SettingsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('points to the nearest park when nothing is saved', async () => {
    await service.load();
    expect(service.parkSelection()).toBe('nearest');
  });

  it('restores a saved park', async () => {
    await Preferences.set({ key: 'parkSelection', value: 'paris' });
    await service.load();
    expect(service.parkSelection()).toBe('paris');
  });

  it('falls back to nearest when the saved park is unknown', async () => {
    await Preferences.set({ key: 'parkSelection', value: 'atlantis' });
    await service.load();
    expect(service.parkSelection()).toBe('nearest');
  });

  it('falls back to nearest when reading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('read failed');
    });
    await expect(service.load()).resolves.toBeUndefined();
    expect(service.parkSelection()).toBe('nearest');
  });

  it('applies and saves the selected park', async () => {
    await service.selectPark('tokyo');
    expect(service.parkSelection()).toBe('tokyo');
    expect(await Preferences.get({ key: 'parkSelection' })).toEqual({ value: 'tokyo' });
  });

  it('remembers switching back to nearest', async () => {
    await service.selectPark('tokyo');
    await service.selectPark('nearest');
    await service.load();
    expect(service.parkSelection()).toBe('nearest');
  });

  it('keeps the new choice and reports the error when saving fails', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('save failed');
    });
    await expect(service.selectPark('tokyo')).rejects.toThrow('save failed');
    expect(service.parkSelection()).toBe('tokyo');
  });
});
