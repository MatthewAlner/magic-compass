import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { faceEast, LONDON, openCompass, SENSOR_PERMISSIONS, skipModel } from './compass';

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
    await expect(page.locator('.target')).toHaveText('Paris, 358 km');
  });

  test('leans under a thumb and carries on', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await openCompass(page);
    await expectTextWhenFacingEast(page, '54° to your right');

    await page.mouse.move(200, 380);
    await page.mouse.down();
    await page.mouse.move(300, 450, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
    await expect(page.locator('.target')).toHaveText('Paris, 358 km');
    await expect(page.getByText('54° to your right')).toBeVisible();
  });

  test('remembers the park saved before the app opened', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('CapacitorStorage.parkSelection', 'tokyo'));
    await skipModel(page);
    await openCompass(page);
    await expect(page.locator('.target')).toHaveText('Tokyo, 9,571 km');
  });

  test('picks a park with a swipe, and remembers it', async ({ page }) => {
    await openCompass(page);
    await expect(page.locator('.target')).toHaveText('Paris, 358 km');
    await page.mouse.move(330, 600);
    await page.mouse.down();
    await page.mouse.move(100, 600, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('.target')).toContainText('Anaheim', { timeout: 15_000 });

    await openCompass(page);
    await expect(page.getByRole('radio', { name: 'Anaheim' })).toBeChecked();
  });

  test('picks a park with the keyboard', async ({ page }) => {
    await skipModel(page);
    await openCompass(page);
    await page.getByRole('radio', { name: 'Nearest' }).focus();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowDown');
    }
    await expect(page.getByRole('radio', { name: 'Tokyo' })).toBeChecked();
    await expect(page.locator('.target')).toHaveText('Tokyo, 9,571 km');
    await expect(page.locator('.focused-name')).toHaveText('Tokyo, 9,571 km');
  });

  test('still gives directions when the model fails to load', async ({ page }) => {
    await skipModel(page);
    await page.goto('/');
    await expect(page.getByText("The compass didn't finish loading.")).toBeVisible();
    await page.getByRole('button', { name: 'Open the compass' }).click();
    await expect(page.locator('.target')).toHaveText('Paris, 358 km');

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
