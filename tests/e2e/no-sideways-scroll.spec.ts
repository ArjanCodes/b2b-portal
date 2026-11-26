import type { BrowserContext } from "@playwright/test";
import {
  disconnectTestDb,
  expectNoSidewaysScroll,
  prisma,
  seedOrganization,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";
import { issuePasswordResetToken } from "../helpers/secrets";

const screenshotsDir = process.env.SCROLL_SHOTS_DIR;
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.afterAll(disconnectTestDb);

async function openOrderScenario(
  fake: Parameters<typeof seedQuoteScenario>[0],
  context: BrowserContext,
) {
  const { organization, course } = await seedQuoteScenario(fake);
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });
  await context.addCookies([organization.sessionCookie]);
  return course;
}

test("the order page does not scroll sideways while the course image fails", async ({
  context,
  fake,
  page,
}) => {
  const course = await openOrderScenario(fake, context);
  await page.route(/\/_next\/image/, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );

  await expectNoSidewaysScroll(page, {
    path: `/dashboard/courses/${course.id}/order`,
    label: "order-failed-image",
    heading: course.name,
    screenshotsDir,
    beforeCheck: (p) => p.waitForLoadState("networkidle"),
  });
});

test("the order page does not scroll sideways while the course image is loading", async ({
  context,
  fake,
  page,
}) => {
  const course = await openOrderScenario(fake, context);
  await page.route(/\/_next\/image/, () => new Promise(() => {}));

  await expectNoSidewaysScroll(page, {
    path: `/dashboard/courses/${course.id}/order`,
    label: "order-pending-image",
    heading: course.name,
    waitUntil: "commit",
    screenshotsDir,
  });
});

test("the order page does not scroll sideways once the course image has loaded", async ({
  context,
  fake,
  page,
}) => {
  const course = await openOrderScenario(fake, context);
  await page.route(/\/_next\/image/, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PIXEL_PNG }),
  );

  await expectNoSidewaysScroll(page, {
    path: `/dashboard/courses/${course.id}/order`,
    label: "order-loaded-image",
    heading: course.name,
    screenshotsDir,
    beforeCheck: (p) =>
      expect(p.getByRole("img", { name: course.name })).toBeVisible(),
  });
});

test("the auth pages do not scroll sideways", async ({ page }) => {
  const { admin } = await seedOrganization();
  const { token } = await issuePasswordResetToken(admin.id);
  const pages = [
    { path: "/auth/login", label: "login", heading: "Sign in" },
    {
      path: "/auth/reset-password",
      label: "reset-password",
      heading: "Request a password reset",
    },
    {
      path: `/auth/reset-password/${token}`,
      label: "reset-password-token",
      heading: "Reset your password",
    },
    {
      path: "/auth/reset-password/invalid",
      label: "reset-password-invalid",
      heading: "Invalid or expired token",
    },
    {
      path: `/auth/activate-account/${token}`,
      label: "activate-account",
      heading: "Welcome to ArjanCodes Business!",
    },
    {
      path: "/auth/activate-account/invalid",
      label: "activate-account-invalid",
      heading: "Invalid or expired link",
    },
  ];

  for (const entry of pages) {
    await expectNoSidewaysScroll(page, { ...entry, screenshotsDir });
  }
});

test("the email verification page does not scroll sideways", async ({
  context,
  page,
}) => {
  const unverified = await seedOrganization({ emailVerified: false });
  await context.addCookies([unverified.sessionCookie]);

  await expectNoSidewaysScroll(page, {
    path: "/auth/email-verification",
    label: "email-verification",
    heading: "Verify your email",
    screenshotsDir,
  });
});
