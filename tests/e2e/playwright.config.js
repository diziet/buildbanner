/** Playwright config for BuildBanner e2e smoke tests — the system Google Chrome only. */
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  timeout: 30000,
  retries: 0,
  projects: [
    {
      // The 'chrome' channel launches the installed Google Chrome, which updates automatically.
      // `npx playwright install` downloads a separate Chromium build for the pinned Playwright version.
      name: 'chrome',
      use: { browserName: 'chromium', channel: 'chrome' },
    },
  ],
});
