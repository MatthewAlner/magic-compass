import { defineConfig, devices } from '@playwright/test';

// Not ng serve's default port, and never a reused server: a dev server left running from another
// checkout would let these tests pass against the wrong code.
const port = 4300;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'Mobile Chrome',
      use: {
        ...devices['Pixel 7'],
        // Without a graphics card, every pixel of the 3D compass is slow to draw.
        deviceScaleFactor: 1,
        // Lets the 3D compass draw on machines without a graphics card.
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
  ],
  webServer: {
    command: `bun run start --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
