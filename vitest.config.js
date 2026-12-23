/** Vitest runs tests in the root tests/ directory and excludes Playwright tests in tests/e2e. */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The `tests/` filter in `npm test` matches every path that contains "tests/".
    // Without this list, the root run also ran client/tests and node/tests.
    // `make test-js` runs those suites with their own configs.
    include: ['tests/**/*.test.js'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'tests/e2e/**',
      '.autopilot/**',
    ],
    // Node 25 and later define globalThis.localStorage. Its value is undefined unless
    // --localstorage-file is set. Vitest 3.0.7 skips jsdom window keys that already exist
    // on the Node global, so it never copies jsdom's localStorage. Disabling Node's
    // Web Storage in the forked test workers lets Vitest copy jsdom's localStorage.
    // Node accepts the flag from 22.4 on.
    pool: 'forks',
    poolOptions: { forks: { execArgv: ['--no-experimental-webstorage'] } },
  },
});
