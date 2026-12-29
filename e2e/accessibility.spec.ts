import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const problems = violations.map(({ id, help, nodes }) => ({ id, help, elements: nodes.map(node => node.target) }));
  expect(problems).toEqual([]);
}

async function openCredits(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Credits' }).click();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
}

test('the opening page is accessible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expectNoAxeViolations(page);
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

  const lastLink = page.getByRole('link', { name: 'Venice Sunset' });
  await lastLink.scrollIntoViewIfNeeded();
  await expect(lastLink).toBeInViewport({ ratio: 1 });
  const hasCutOffText = await paragraphs.evaluateAll(elements =>
    elements.some(element => element.scrollWidth > element.clientWidth),
  );
  expect(hasCutOffText).toBe(false);
});
