import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedLearner,
  seedPendingOrganization,
  seedQuoteScenario,
  uniqueEmail,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 375, height: 667 },
];

const measure = (page: Page) =>
  page.evaluate(() => {
    const size = (el: Element) =>
      Number.parseFloat(getComputedStyle(el).fontSize);
    const main = document.querySelector("main");
    if (!main) throw new Error("no main element");

    const cardTitles = [...main.querySelectorAll("h2, h3")]
      .filter((el) => !el.closest("form"))
      .map(size);
    const inputs = [
      ...main.querySelectorAll(
        'input:not([type="checkbox"]):not([type="file"]):not([type="hidden"])',
      ),
    ].map((el) => el.getBoundingClientRect().width);
    const lineLengths = [...main.querySelectorAll("p")].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = new Set(
        [...range.getClientRects()].map((rect) => Math.round(rect.top)),
      ).size;
      return (el.textContent ?? "").trim().length / Math.max(lines, 1);
    });
    const classes = [...main.querySelectorAll("button, a")].map((el) =>
      String(el.getAttribute("class")),
    );

    return {
      pageTitles: [...main.querySelectorAll("h1")].map(size),
      largestCardTitle: Math.max(0, ...cardTitles),
      cardTitleSizes: [...new Set(cardTitles.filter((value) => value >= 18))],
      widestInput: Math.max(0, ...inputs),
      longestLine: Math.max(0, ...lineLengths),
      tablesInsideTwoBorders: [...main.querySelectorAll("table")].filter(
        (table) => table.closest(".border")?.parentElement?.closest(".border"),
      ).length,
      filledDestructive: classes.filter((value) =>
        /\bbg-destructive-surface\b/.test(value),
      ).length,
    };
  });

test("customer pages share one type scale, capped widths and single-border tables", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course } = await seedCourse({
    organizationId,
    seats: 2,
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  const learner = await seedLearner({
    organizationId,
    name: "Ada Polish",
    email: uniqueEmail(),
  });

  await context.addCookies([scenario.organization.sessionCookie]);

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    for (const path of [
      "/dashboard",
      "/dashboard/courses",
      `/dashboard/courses/${course.id}/seats`,
      `/dashboard/courses/${course.id}/order`,
      "/dashboard/learners",
      `/dashboard/learners/${learner.id}`,
      "/dashboard/profile",
      "/dashboard/organization",
      "/dashboard/organization/billing",
      "/dashboard/organization/billing-history",
      "/dashboard/organization/members",
      "/dashboard/organization/quotes",
    ]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const where = `${path} at ${viewport.width}px`;
      const result = await measure(page);

      expect.soft(result.pageTitles, where).toHaveLength(1);
      expect
        .soft(result.pageTitles[0], where)
        .toBeGreaterThan(result.largestCardTitle);
      expect.soft(result.cardTitleSizes.length, where).toBeLessThanOrEqual(1);
      expect.soft(result.widestInput, where).toBeLessThanOrEqual(640);
      expect.soft(result.longestLine, where).toBeLessThanOrEqual(90);
      expect.soft(result.tablesInsideTwoBorders, where).toBe(0);
      expect.soft(result.filledDestructive, where).toBe(0);
    }
  }
});

test("the onboarding switch saves on change", async ({
  context,
  fake,
  page,
}) => {
  const { organization: scenario } = await seedQuoteScenario(fake);
  await context.addCookies([scenario.sessionCookie]);

  await page.goto("/dashboard/profile");
  await expect(page.getByRole("button", { name: "Save settings" })).toHaveCount(
    0,
  );

  const toggle = page.getByRole("switch", { name: "Enable onboarding" });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(page.getByText("Onboarding settings updated")).toBeVisible();
  await expect(toggle).not.toBeChecked();

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: scenario.admin.id },
  });
  expect(user.isOnboardingEnabled).toBe(false);
});

test("an open quote uses the warning pill, not the primary button style", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard/organization/quotes");

  const status = page
    .getByRole("row")
    .nth(1)
    .getByText("Open", { exact: true });
  await expect(status.first()).toHaveClass(/text-amber-/);
  await expect(status.first()).not.toHaveClass(/bg-primary/);
});

test("the pending-review banner uses the warning colour", async ({
  context,
  fake,
  page,
}) => {
  const pending = await seedPendingOrganization({
    stripeCustomerId: fake.stripe.seedCustomer(),
  });
  await context.addCookies([pending.sessionCookie]);

  await page.goto("/dashboard");
  const banner = page.getByRole("status").filter({
    hasText: "Your account is set up and under review",
  });
  await expect(banner).toHaveClass(/border-l-amber-500/);
  await expect(banner).not.toHaveClass(/primary/);
});

test("the seats page shows free seats, labelled row controls and a tucked-away upload", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const organizationId = scenario.organization.organization.id;
  await prisma.user.update({
    where: { id: scenario.organization.admin.id },
    data: { completedOnboardingTours: ["BILLING", "ORDER", "LEARNER", "SEAT"] },
  });
  const { course } = await seedCourse({
    organizationId,
    seats: 2,
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  await context.addCookies([scenario.organization.sessionCookie]);

  await page.goto(`/dashboard/courses/${course.id}/seats`);

  await expect(page.getByText("2 of 2 seats free")).toBeVisible();
  await expect(page.getByLabel("Upload file")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Remove seat row" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Add learner" }).click();
  await expect(page.getByPlaceholder("Email address")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Remove seat row" }),
  ).toHaveCount(2);

  await page.getByText("Upload a file instead").click();
  await expect(page.getByLabel("Upload file")).toBeVisible();
});
