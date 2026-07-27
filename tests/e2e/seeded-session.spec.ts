import { disconnectTestDb, seedOrganization } from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * Contract test for `seedOrganization`: the session it writes must be accepted
 * by the app's own session middleware, so journey specs can skip the login form
 * entirely. If the session row or the cookie ever stops matching what
 * `src/lib/auth` expects, this fails here rather than inside an unrelated
 * journey.
 */

test.afterAll(disconnectTestDb);

test("a seeded session cookie authenticates a browser context", async ({
  context,
  page,
}) => {
  const organization = await seedOrganization();

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard");

  // An unauthenticated visit is redirected to `/auth/login`, so staying on
  // `/dashboard` with its navigation rendered is the whole assertion.
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Learners" })).toBeVisible();
});
