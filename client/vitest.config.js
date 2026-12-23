/** Vitest configuration for the client tests in client/tests. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    // Node 25 and later define globalThis.localStorage. Its value is undefined unless
    // --localstorage-file is set. Vitest 3.0.7 skips jsdom window properties that already
    // exist on the Node global, so it skips jsdom's localStorage. Disabling Node's Web
    // Storage in the forked test workers lets Vitest copy jsdom's localStorage.
    // Node accepts the flag starting with version 22.4.
    pool: "forks",
    poolOptions: { forks: { execArgv: ["--no-experimental-webstorage"] } },
  },
});
