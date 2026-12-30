import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { faceEast, LONDON, openCompass, SENSOR_PERMISSIONS, skipModel } from './compass';

async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const problems = violations.map(({ id, help, nodes }) => ({ id, help, elements: nodes.map(node => node.target) }));
  expect(problems).toEqual([]);
}

async function openCredits(page: Page): Promise<void> {
  await skipModel(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Credits' }).click();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
}

test('the opening page is accessible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open the compass' })).toBeVisible({ timeout: 20_000 });
  await expectNoAxeViolations(page);
});

test.describe('with location allowed', () => {
  test.use({ geolocation: LONDON, permissions: SENSOR_PERMISSIONS });

  test('the waiting and problem messages are accessible', async ({ page }) => {
    // Never answers, so the app keeps waiting until the test refuses it.
    await page.addInitScript(() => {
      navigator.geolocation.watchPosition = (_onPosition, onError) => {
        window.addEventListener('refuse-location', () =>
          onError?.({ code: 1, message: 'Refused' } as GeolocationPositionError),
        );
        return 1;
      };
    });
    await openCompass(page);
    await expect(page.getByText('Finding your way…')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.evaluate(() => window.dispatchEvent(new Event('refuse-location')));
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('the working compass is accessible', async ({ page }) => {
    await openCompass(page);
    await expect(async () => {
      await faceEast(page);
      await expect(page.getByText('54° to your right')).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 15_000 });
    await expectNoAxeViolations(page);

    await page.getByRole('radio', { name: 'Nearest' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.focused-name')).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test('the credits are accessible', async ({ page }) => {
  await openCredits(page);
  for (const link of await page.locator('app-credits a').all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }
  await expectNoAxeViolations(page);
});

test('the credits can be read with large text', async ({ page }) => {
  await openCredits(page);
  const paragraphs = page.locator('app-credits p');
  const readFontSize = () => paragraphs.first().evaluate(paragraph => parseFloat(getComputedStyle(paragraph).fontSize));
  const normalFontSize = await readFontSize();
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await readFontSize()).toBe(normalFontSize * 2);
  await expectNoAxeViolations(page);

  const lastLink = page.getByRole('link', { name: 'SIL Open Font License' });
  await lastLink.scrollIntoViewIfNeeded();
  await expect(lastLink).toBeInViewport({ ratio: 1 });
  const hasCutOffText = await paragraphs.evaluateAll(elements =>
    elements.some(element => element.scrollWidth > element.clientWidth),
  );
  expect(hasCutOffText).toBe(false);
});
