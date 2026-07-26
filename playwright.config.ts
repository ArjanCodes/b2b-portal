import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./tests/setup/sandbox";

/**
 * End-to-end suite. `pnpm test:e2e` is the whole story: it boots an in-memory
 * MongoDB replica set, pushes the Prisma schema, builds the app and serves the
 * production build, all with dummy secrets and no external services.
 *
 * The sandbox is provisioned by `tests/setup/server.ts` rather than a
 * `globalSetup`, because Playwright starts and awaits `webServer` before global
 * setup runs, and the app needs its database first.
 */
export default defineConfig({
  testDir: "./tests",
  // Serial on purpose: all specs share one app, one database and one fake
  // Stripe/Kajabi server whose fault queue and traffic recorder are global.
  // Parallel workers would let one test's armed failure hit another's request.
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["html", { open: "on-failure" }]],

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "browser",
      testDir: "./tests/e2e",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // HTTP-level specs. No browser is launched: they drive the same booted
      // app through Playwright's `request` fixture, which only needs `baseURL`.
      name: "api",
      testDir: "./tests/api",
    },
  ],

  webServer: {
    command: "pnpm exec tsx tests/setup/server.ts",
    url: `${BASE_URL}/auth/login`,
    // Covers the first MongoDB binary download plus a cold `next build`.
    timeout: 10 * 60 * 1000,
    reuseExistingServer: !process.env.CI,
    stdout: "pipe",
    stderr: "pipe",
  },
});
