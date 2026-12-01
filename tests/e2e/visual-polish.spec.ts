import {
  disconnectTestDb,
  prisma,
  seedCourse,
  seedPendingOrganization,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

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
