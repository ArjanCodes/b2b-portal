import type { Locator, Page } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  seedOrganization,
  seedStripeCourse,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const BILLING_URL = "/dashboard/organization/billing";

async function seedDualPricedOrganization(fake: FakeServices) {
  const stripeCustomerId = mintStripeCustomerId();
  const seeded = await seedOrganization({ stripeCustomerId, currency: "eur" });

  await prisma.user.update({
    where: { id: seeded.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT", "BILLING"] },
  });

  const { course, priceIdIn } = await seedStripeCourse(fake, {
    prices: [
      { amount: 25_000, currency: "eur" },
      { amount: 30_000, currency: "usd" },
    ],
  });

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: seeded.organization.name,
    email: seeded.organization.billingEmail,
    address: { ...TEST_STRIPE_ADDRESS, country: "DE" },
  });

  return {
    ...seeded,
    priceIdIn,
    orderUrl: `/dashboard/courses/${course.id}/order`,
  };
}

function currencyPill(page: Page): Locator {
  return page.getByRole("radiogroup", { name: "Billing currency" });
}

test("switching the billing currency reprices the order page", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedDualPricedOrganization(fake);
  await context.addCookies([seeded.sessionCookie]);

  await page.goto(seeded.orderUrl);
  await expect(page.getByText("€250.00", { exact: true })).toBeVisible();

  await page.goto(BILLING_URL);
  await expect(
    currencyPill(page).getByRole("radio", { name: /EUR/ }),
  ).toBeChecked();

  await currencyPill(page).getByRole("radio", { name: /USD/ }).click();

  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeChecked();
  await expect
    .poll(async () => {
      const row = await prisma.organization.findUniqueOrThrow({
        where: { id: seeded.organization.id },
      });
      return row.currency;
    })
    .toBe("usd");

  await page.reload();
  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeChecked();

  await page.goto(seeded.orderUrl);
  await expect(page.getByText("$300.00", { exact: true })).toBeVisible();
});

test("an open quote locks the billing currency with a note", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedDualPricedOrganization(fake);
  fake.stripe.seedQuote({
    customerId: seeded.stripeCustomerId,
    lines: [{ priceId: seeded.priceIdIn("eur"), quantity: 1 }],
    status: "open",
  });
  await context.addCookies([seeded.sessionCookie]);

  await page.goto(BILLING_URL);

  await expect(
    currencyPill(page).getByRole("radio", { name: /EUR/ }),
  ).toBeChecked();
  await expect(
    currencyPill(page).getByRole("radio", { name: /USD/ }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "Locked while a quote is open. You can switch after it is accepted or canceled.",
    ),
  ).toBeVisible();

  const stored = await prisma.organization.findUniqueOrThrow({
    where: { id: seeded.organization.id },
  });
  expect(stored.currency).toBe("eur");
});
