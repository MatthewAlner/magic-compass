import type { Page } from '@playwright/test';

export const LONDON = { latitude: 51.5074, longitude: -0.1278, accuracy: 12 };
export const SENSOR_PERMISSIONS = ['geolocation', 'accelerometer', 'gyroscope', 'magnetometer'];

/** Sends what an Android phone's browser sends when it faces east. */
export async function faceEast(page: Page): Promise<void> {
  await page.evaluate(() =>
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 270, absolute: true })),
  );
}

/** Waits for the 3D compass, which can be slow to draw without a graphics card. */
export async function openCompass(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the compass' }).click({ timeout: 20_000 });
}

/** Goes without the 3D compass, which is slow to draw without a graphics card. Everything else still works. */
export async function skipModel(page: Page): Promise<void> {
  await page.route('**/compass.glb', route => route.abort());
}
