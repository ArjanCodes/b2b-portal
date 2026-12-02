import type { Page } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  assignSeat,
  disconnectTestDb,
  findSidewaysOverflow,
  findUnnamedControls,
  measureVisualRules,
  prisma,
  seedCourse,
  seedGrantableCourse,
  seedLearner,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 667 };
const SHOTS = process.env.SCROLL_SHOTS_DIR;
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.afterAll(disconnectTestDb);

async function seedPopulatedCustomer(fake: FakeServices) {
  const scenario = await seedQuoteScenario(fake);
  const { organization, customerId, priceId } = scenario;
  const organizationId = organization.organization.id;
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course, seats } = await seedCourse({
    organizationId,
    seats: 3,
    name: `Test Course ${organizationId}`,
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  const learner = await seedLearner({
    organizationId,
    name: "Bartholomew Montgomery-Fitzgerald",
    email: "bartholomew.montgomery-fitzgerald@long-company-name.example.com",
  });
  await seedLearner({ organizationId, name: "Ada Free" });
  await assignSeat(seats[0].id, learner.id);
  const line = { priceId, quantity: 12 };
  fake.stripe.seedInvoice(customerId, [line]);
  fake.stripe.seedInvoice(customerId, [line], { status: "paid" });
  fake.stripe.seedQuote({ customerId, status: "open", lines: [line] });
  return { ...scenario, course, learner };
}

async function expectPagesFit(
  page: Page,
  paths: Record<string, string>,
  checkPage?: (where: string) => Promise<void>,
) {
  await page.route(/\/_next\/image\?url=https/, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PIXEL_PNG }),
  );
  for (const [name, viewport] of [
    ["desktop", DESKTOP],
    ["mobile", MOBILE],
  ] as const) {
    await page.setViewportSize(viewport);
    for (const [label, path] of Object.entries(paths)) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page, label).toHaveURL(path);
      if (SHOTS) {
        await page.screenshot({
          path: `${SHOTS}/${label}-${name}.png`,
          fullPage: true,
        });
      }
      expect
        .soft(await findSidewaysOverflow(page), `${label} at ${name}`)
        .toEqual([]);
      await checkPage?.(`${label} at ${name}`);
    }
  }
}

test("customer pages fit the screen, follow the visual rules and name every control at desktop and mobile size", async ({
  context,
  fake,
  page,
}) => {
  test.slow();
  const scenario = await seedPopulatedCustomer(fake);
  await context.addCookies([scenario.organization.sessionCookie]);

  await expectPagesFit(
    page,
    {
      home: "/dashboard",
      courses: "/dashboard/courses",
      seats: `/dashboard/courses/${scenario.course.id}/seats`,
      order: `/dashboard/courses/${scenario.course.id}/order`,
      learners: "/dashboard/learners",
      learner: `/dashboard/learners/${scenario.learner.id}`,
      profile: "/dashboard/profile",
      organization: "/dashboard/organization",
      billing: "/dashboard/organization/billing",
      members: "/dashboard/organization/members",
      "billing-history": "/dashboard/organization/billing-history",
      quotes: "/dashboard/organization/quotes",
    },
    async (where) => {
      const result = await measureVisualRules(page);
      expect.soft(result.pageTitles, where).toHaveLength(1);
      expect
        .soft(result.pageTitles[0], where)
        .toBeGreaterThan(result.largestCardTitle);
      expect.soft(result.cardTitleSizes.length, where).toBeLessThanOrEqual(1);
      expect.soft(result.widestInput, where).toBeLessThanOrEqual(640);
      expect.soft(result.longestLine, where).toBeLessThanOrEqual(90);
      expect.soft(result.tablesInsideTwoBorders, where).toBe(0);
      expect.soft(result.filledDestructive, where).toBe(0);

      expect.soft(await findUnnamedControls(page), where).toEqual([]);
      await expect
        .soft(page.getByRole("button", { name: "Submit", exact: true }), where)
        .toHaveCount(0);
    },
  );

  await page.setViewportSize(DESKTOP);
  await page.goto(`/dashboard/courses/${scenario.course.id}/order`);
  await expect(
    page.getByRole("button", { name: "Decrease seats" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Increase seats" }),
  ).toBeVisible();

  await page.goto("/dashboard/profile");
  await expect(page.getByRole("link", { name: "Change email" })).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Enable onboarding" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle Organization menu" }),
  ).toBeVisible();
});

test("an empty billing history and a new organization fit at desktop and mobile size", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await context.addCookies([organization.sessionCookie]);

  await expectPagesFit(page, {
    "home-empty": "/dashboard",
    "learners-empty": "/dashboard/learners",
    "billing-history-empty": "/dashboard/organization/billing-history",
    "quotes-empty": "/dashboard/organization/quotes",
  });
});

test("admin organization pages do not scroll or clip sideways at desktop and mobile size", async ({
  context,
  fake,
  page,
}) => {
  test.slow();
  const scenario = await seedPopulatedCustomer(fake);
  await context.addCookies([scenario.admin.sessionCookie]);
  const base = scenario.adminPagePath;

  await expectPagesFit(page, {
    "admin-overview": base,
    "admin-details": `${base}/details`,
    "admin-invoices": `${base}/invoices`,
    "admin-learners": `${base}/learners`,
    "admin-quotes": `${base}/quotes`,
    "admin-seats": `${base}/seats`,
    "admin-users": `${base}/users`,
  });
});

test("the 2FA setup dialog fits a 375x667 screen and scrolls inside it", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await context.addCookies([organization.sessionCookie]);
  await page.setViewportSize(MOBILE);

  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "Enable 2FA" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Two Factor Authentication Set Up" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport({
    ratio: 1,
  });
  if (SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/2fa-dialog-mobile.png` });
  }

  const box = await dialog.boundingBox();
  expect(box?.y).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(MOBILE.height);

  for (const name of ["Cancel", "Enable 2FA"]) {
    const action = dialog.getByRole("button", { name });
    await action.scrollIntoViewIfNeeded();
    await expect(action).toBeInViewport({ ratio: 1 });
  }
});

test("a customer can add a learner and assign a seat by typing at 375px", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedPopulatedCustomer(fake);
  await context.addCookies([scenario.organization.sessionCookie]);
  const { course: grantable } = await seedGrantableCourse(fake, {
    organizationId: scenario.organization.organization.id,
    seats: 1,
  });
  fake.kajabi.setTokenExpiresIn(60);
  await page.setViewportSize(MOBILE);

  await page.goto("/dashboard/learners");
  await page.getByPlaceholder("Full name").scrollIntoViewIfNeeded();
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/add-learner-row-mobile.png` });
  }
  await page.getByPlaceholder("Full name").fill("Mobile Learner");
  await page
    .getByPlaceholder("Email address")
    .fill("mobile.learner@example.com");
  await page.getByRole("button", { name: "Add learner", exact: true }).click();
  await expect(
    page.getByText("Learner(s) created successfully."),
  ).toBeVisible();

  await page.goto(`/dashboard/courses/${grantable.id}/seats`);
  await page.getByPlaceholder("Email address").scrollIntoViewIfNeeded();
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/assign-seat-row-mobile.png` });
  }
  await page
    .getByPlaceholder("Name", { exact: true })
    .pressSequentially("Mobile Assignee");
  await page
    .getByPlaceholder("Email address")
    .fill("mobile.assignee@example.com");
  await page.getByRole("button", { name: "Assign seat", exact: true }).click();
  await expect(page.getByText("Seat(s) assigned successfully.")).toBeVisible();

  await page.goto(`/dashboard/courses/${scenario.course.id}/seats`);

  await page.getByText("Assigned seats").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 300);
  if (SHOTS) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/seats-table-mobile.png` });
    await page.goto("/dashboard/learners");
    await page.getByText("Ada Free").scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/learners-table-mobile.png` });
    await page.goto(`/dashboard/learners/${scenario.learner.id}`);
    await page
      .getByText("Seats", { exact: true })
      .last()
      .scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/learner-seats-mobile.png` });
  }
});
