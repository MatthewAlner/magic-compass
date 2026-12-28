import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const LONDON = { latitude: 51.5074, longitude: -0.1278, accuracy: 12 };

async function readCompass(page: Page) {
  return JSON.parse((await page.locator('pre').textContent()) ?? '');
}

/** Sends what an Android phone's browser sends when it faces east. */
async function faceEast(page: Page) {
  await page.evaluate(() =>
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 270, absolute: true })),
  );
}

test.describe('with location allowed', () => {
  test.use({ geolocation: LONDON, permissions: ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer'] });

  test('points to the nearest park', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start' }).click();

    await expect(async () => {
      await faceEast(page);
      expect(await readCompass(page)).toEqual({
        status: 'ready',
        location: { latitude: 51.5074, longitude: -0.1278, accuracyMetres: 12 },
        heading: { degrees: 90, north: 'magnetic' },
        selection: 'nearest',
        target: { id: 'paris', name: 'Paris', distanceKm: 358, bearingDegrees: 144 },
        pointerDegrees: 54,
      });
    }).toPass({ timeout: 10_000 });
  });
});

test('remembers the park saved before the app opened', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('CapacitorStorage.parkSelection', 'tokyo'));
  await page.goto('/');
  await expect.poll(async () => (await readCompass(page)).selection).toBe('tokyo');
});

test('says when location is refused', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(async () => (await readCompass(page)).status).toBe('location-denied');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
