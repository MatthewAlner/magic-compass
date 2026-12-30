import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { faceEast, LONDON, openCompass, SENSOR_PERMISSIONS } from './compass';

/** Keeps facing east until the text shows, because the compass only listens once it has started. */
async function expectTextWhenFacingEast(page: Page, text: string) {
  await expect(async () => {
    await faceEast(page);
    await expect(page.getByText(text)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15_000 });
}

test.describe('with location allowed', () => {
  test.use({ geolocation: LONDON, permissions: SENSOR_PERMISSIONS });

  test('points to the nearest park', async ({ page }) => {
    await openCompass(page);
    await expectTextWhenFacingEast(page, '54° to your right');
    await expect(page.getByText('Paris, 358 km')).toBeVisible();
  });

  test('remembers the park saved before the app opened', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('CapacitorStorage.parkSelection', 'tokyo'));
    await openCompass(page);
    await expect(page.getByText('Tokyo, 9,571 km')).toBeVisible();
  });

  test('still gives directions when the model fails to load', async ({ page }) => {
    await page.route('**/compass.glb', route => route.abort());
    await page.goto('/');
    await expect(page.getByText("The compass didn't finish loading.")).toBeVisible();
    await page.getByRole('button', { name: 'Open the compass' }).click();
    await expect(page.getByText('Paris, 358 km')).toBeVisible();

    await page.unroute('**/compass.glb');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await expect(page.getByRole('progressbar')).toBeHidden({ timeout: 20_000 });
    await expect(page.getByText("The compass didn't finish loading.")).toBeHidden();
  });
});

test('says when location is refused', async ({ page }) => {
  await openCompass(page);
  await expect(page.getByText('Magic Compass needs your location to find the way.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
