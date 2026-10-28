/**
 * Shared Playwright test object for every spec in `tests/e2e` and `tests/api`.
 *
 * Import `test` and `expect` from here instead of `@playwright/test`. The
 * extension owns the fake Stripe/Kajabi server:
 *
 * - a worker-scoped fixture starts one `FakeServices` instance on the fixed
 *   `FAKE_PORT` before any test in the worker runs and stops it afterwards,
 *   so the app under test (pointed at that port via `STRIPE_API_BASE_URL` and
 *   `KAJABI_API_BASE_URL`) always finds it listening
 * - the test-scoped `fake` fixture hands the same instance to the spec and
 *   resets it (state, faults, recorded traffic) before every test, so traffic
 *   assertions like "exactly one grant" never see another test's requests
 *
 * The suite runs with a single worker (`playwright.config.ts`), which is what
 * makes a fixed port and a shared fault queue safe.
 *
 * Every test also sends its own random `x-forwarded-for` address. The public
 * auth actions are rate limited per client IP, and without this header the
 * whole suite shares one IP, so tests could trip each other's limits.
 */

import { randomInt } from "node:crypto";
import { test as base } from "@playwright/test";
import { FakeServices } from "../fakes/fake-services";
import { FAKE_PORT } from "../setup/sandbox";

type WorkerFixtures = {
  fakeServer: FakeServices;
};

type TestFixtures = {
  /** The running fake Stripe/Kajabi server, reset before every test. */
  fake: FakeServices;
};

function uniqueClientIp() {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  fakeServer: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires the destructuring pattern in fixture signatures
    async ({}, use) => {
      const services = new FakeServices({ port: FAKE_PORT });
      await services.start();
      await use(services);
      await services.stop();
    },
    { scope: "worker", auto: true },
  ],

  fake: [
    async ({ fakeServer }, use) => {
      fakeServer.reset();
      await use(fakeServer);
    },
    { auto: true },
  ],

  extraHTTPHeaders: async ({ extraHTTPHeaders }, use) => {
    await use({ ...extraHTTPHeaders, "x-forwarded-for": uniqueClientIp() });
  },
});

export { expect } from "@playwright/test";
