import { defineConfig, devices } from '@playwright/test';

const PORT = 4329;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  // Scroll scenes run on requestAnimationFrame. With many headless Chrome instances competing
  // for CPU, Chrome drops to ~0–2 frames per 500 ms and scrubbed animations can't advance.
  // Two workers keeps frame delivery reliable.
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Uses the locally installed Chrome. In CI, run `npx playwright install chromium` and drop `channel`.
    channel: process.env.CI ? undefined : 'chrome',
  },
  projects: [
    { name: 'desktop-1440', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-390', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    // Tests run against the production build, so image optimization and preloads are real.
    command: `npm run build && npx astro preview --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
