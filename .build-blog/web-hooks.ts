import type { Page } from 'playwright';

const FACING_EAST = { alpha: 270, absolute: true };
/** Past the 45° the app treats as level, and tipped to one side. */
const TILTED = { alpha: 270, beta: 65, gamma: -20 };

/** The compass shows nothing useful without a location. Central London is a public stand-in. */
export async function standInLondon(page: Page): Promise<void> {
  await page.context().grantPermissions(['geolocation', 'accelerometer', 'gyroscope', 'magnetometer']);
  await page.context().setGeolocation({ latitude: 51.5074, longitude: -0.1278, accuracy: 12 });
}

export async function openCompassToNearest(page: Page): Promise<void> {
  await openCompass(page);
  await letSceneSettle(page);
}

async function openCompass(page: Page): Promise<void> {
  // The 3D scene is slow to load on a machine without a graphics card.
  await page.getByRole('button', { name: 'Open the compass' }).click({ timeout: 40_000 });
  await faceEast(page);
}

export async function openTiltedCompassToTokyo(page: Page): Promise<void> {
  await openCompass(page);
  await page.getByRole('radio', { name: 'Tokyo' }).press('Space');
  await page.locator('.target', { hasText: 'Tokyo' }).waitFor({ state: 'attached', timeout: 10_000 });
  await page.evaluate(tilt => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', tilt)), TILTED);
  await letSceneSettle(page);
}

/**
 * Lets the needle stop swinging. Without a graphics card, full-size frames are too slow for that,
 * so the window shrinks while the scene moves.
 */
async function letSceneSettle(page: Page): Promise<void> {
  const fullSize = page.viewportSize();
  if (!fullSize) {
    throw new Error('The page has no fixed size to go back to.');
  }
  await page.setViewportSize({ width: Math.round(fullSize.width / 4), height: Math.round(fullSize.height / 4) });
  await page.waitForTimeout(8000);
  await page.setViewportSize(fullSize);
}

/** Repeats the reading until it's used, because the compass only listens once it has started. */
async function faceEast(page: Page): Promise<void> {
  const directions = page.getByText(/° to your (left|right)/);
  for (let i = 0; i < 40; i++) {
    await page.evaluate(
      heading => window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', heading)),
      FACING_EAST,
    );
    if ((await directions.count()) > 0) {
      return;
    }
    await page.waitForTimeout(250);
  }
  throw new Error('The compass never showed a direction.');
}
