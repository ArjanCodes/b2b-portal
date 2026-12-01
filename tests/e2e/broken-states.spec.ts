import type { BrowserContext, Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedOrganization,
  seedPendingOrganization,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("deleting the API key asks for confirmation first", async ({
  context,
  page,
}) => {
  const org = await seedOrganization();
  await context.addCookies([org.sessionCookie]);
  const storedKey = async () =>
    (
      await prisma.organization.findUniqueOrThrow({
        where: { id: org.organization.id },
      })
    ).apiKey;

  await page.goto("/dashboard/organization");
  await page.getByRole("button", { name: "Delete API key" }).click();

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  expect(await storedKey()).not.toBeNull();

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect(await storedKey()).not.toBeNull();

  await page.getByRole("button", { name: "Delete API key" }).click();
  await dialog.getByRole("button", { name: "Delete API key" }).click();
  await expect(page.getByText("API Key deleted")).toBeVisible();
  expect(await storedKey()).toBeNull();
});

test("a direct load of a dialog route shows the dialog over its parent page", async ({
  context,
  page,
}) => {
  const org = await seedOrganization();
  await context.addCookies([org.sessionCookie]);
  const routes = [
    {
      path: "/dashboard/organization/members/add",
      parent: /\/dashboard\/organization\/members$/,
      text: "Organization members",
      dialog: "Add a member",
    },
    {
      path: "/dashboard/profile/change-email",
      parent: /\/dashboard\/profile$/,
      text: "Profile Information",
      dialog: "Change Email",
    },
  ];

  for (const route of routes) {
    const response = await page.goto(route.path);

    expect(response?.status(), route.path).toBe(200);
    await expect(page.getByText(route.text).first(), route.path).toBeVisible();
    const dialog = page.getByRole("dialog", { name: route.dialog });
    await expect(dialog, route.path).toBeVisible();

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog, route.path).toBeHidden();
    await expect(page, route.path).toHaveURL(route.parent);
  }
});

test("Disable 2FA shows its toast after the button swaps to Enable 2FA", async ({
  context,
  page,
}) => {
  const org = await seedOrganization();
  await prisma.user.update({
    where: { id: org.admin.id },
    data: { twoFactorEnabled: true, twoFactorSecret: "00".repeat(20) },
  });
  await prisma.session.updateMany({
    where: { userId: org.admin.id },
    data: { twoFactorVerified: true },
  });
  await context.addCookies([org.sessionCookie]);

  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "Disable 2FA" }).click();

  await expect(
    page.getByText("Two factor authentication disabled"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Enable 2FA" })).toBeVisible();
});

test("Enable 2FA opens the setup dialog, and a reload keeps it open", async ({
  context,
  page,
}) => {
  const org = await seedOrganization();
  await context.addCookies([org.sessionCookie]);
  const dialog = page.getByRole("dialog", {
    name: "Two Factor Authentication Set Up",
  });

  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "Enable 2FA" }).click();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/profile\/2fa$/);

  await page.reload();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/dashboard\/profile$/);
  await expect(
    page.getByRole("heading", { name: "Profile Information" }),
  ).toBeVisible();
});

test("an invalid activation link shows an error, not the password form", async ({
  page,
}) => {
  await page.goto("/auth/activate-account/not-a-token");

  await expect(
    page.getByRole("heading", { name: "Invalid or expired link" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Confirm Password")).toHaveCount(0);
});

test("a pending organization can open the first learner step", async ({
  context,
  page,
}) => {
  const org = await seedPendingOrganization();
  await context.addCookies([org.sessionCookie]);

  await page.goto("/dashboard");
  await expect(
    page.getByText("You can do this while your account is in review."),
  ).toBeVisible();
  await page.getByText("Create first learner", { exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard\/learners$/);
});

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 375, height: 667 },
];

async function openSeatsPage(
  context: BrowserContext,
  page: Page,
  viewport: (typeof VIEWPORTS)[number],
  waitUntil?: "commit",
) {
  const org = await seedOrganization();
  const { course } = await seedCourse({
    organizationId: org.organization.id,
    seats: 2,
  });
  await prisma.user.update({
    where: { id: org.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });
  await context.clearCookies();
  await context.addCookies([org.sessionCookie]);
  await page.setViewportSize(viewport);
  await page.goto(`/dashboard/courses/${course.id}/seats`, { waitUntil });
  await expect(
    page.getByRole("heading", { level: 1, name: course.name }),
  ).toBeVisible();
  return course;
}

const pageWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth);

test("the seats page shows a static fallback when the course image fails", async ({
  context,
  page,
}) => {
  await page.route(/\/_next\/image/, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );

  for (const viewport of VIEWPORTS) {
    const course = await openSeatsPage(context, page, viewport);

    await expect(page.getByRole("img", { name: course.name })).toBeVisible();
    await expect(page.locator(".animate-pulse")).toHaveCount(0);
    expect(await pageWidth(page)).toBeLessThanOrEqual(viewport.width);
  }
});

test("the seats page does not scroll sideways while the course image is loading", async ({
  context,
  page,
}) => {
  await page.route(/\/_next\/image/, () => new Promise(() => {}));

  for (const viewport of VIEWPORTS) {
    await openSeatsPage(context, page, viewport, "commit");

    await expect(page.locator(".animate-pulse")).toBeVisible();
    expect(await pageWidth(page)).toBeLessThanOrEqual(viewport.width);
  }
});
