/**
 * Admin-authored quotes (issue #99), through the browser.
 *
 * A sysadmin authors and manages quotes from the org detail page's Quotes tab;
 * pricing is the direct-order rule, so the listed totals are asserted as
 * literal money strings. The customer-facing "Request a quote" button ships
 * behind a flag that is off by default, so its absence is part of the
 * contract.
 */

import type { Course } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  type SeededOrganization,
  seatsFor,
  seedCourse,
  seedOrganization,
  seedSysAdmin,
  stripeInvoiceEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

// The admin details tab loads country-flag SVGs from an external CDN, and a
// slow response there stalls the page's `load` event past the test timeout.
// The sandbox promises no external traffic, so abort anything off it.
test.beforeEach(async ({ context }) => {
  await context.route(
    (url) => url.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
});

/** EUR 500.00 per seat; 10 seats hit the 15% tier with exact cents. */
const UNIT_AMOUNT = 50_000;

type QuoteScenario = {
  admin: SeededOrganization;
  organization: SeededOrganization;
  customerId: string;
  course: Course;
  priceId: string;
  adminPagePath: string;
};

async function seedQuoteScenario(fake: FakeServices): Promise<QuoteScenario> {
  const admin = await seedSysAdmin();
  const customerId = fake.stripe.seedCustomer();
  const organization = await seedOrganization({
    stripeCustomerId: customerId,
    seatAccessPolicy: "INVOICE_FINALIZED",
  });
  // Accepted quotes should finalize the generated invoice; the schema default
  // is MANUAL.
  await prisma.organization.update({
    where: { id: organization.organization.id },
    data: { invoiceFinalizationPolicy: "AUTOMATIC" },
  });
  const { course } = await seedCourse({
    prices: [{ amount: UNIT_AMOUNT, currency: "eur" }],
  });
  const { priceId } = fake.stripe.seedProduct({
    id: course.stripeProductId,
    name: course.name,
    currency: "eur",
    unitAmount: UNIT_AMOUNT,
  });

  return {
    admin,
    organization,
    customerId,
    course,
    priceId,
    adminPagePath: `/admin/organizations/${organization.organization.id}`,
  };
}

test("sysadmin creates a quote from the Quotes tab and sees it listed as Open", async ({
  context,
  fake,
  page,
}) => {
  const { admin, course, adminPagePath } = await seedQuoteScenario(fake);
  const { course: archivedCourse } = await seedCourse({
    prices: [{ amount: UNIT_AMOUNT, currency: "eur" }],
  });
  await prisma.course.update({
    where: { id: archivedCourse.id },
    data: { archived: true },
  });

  await context.addCookies([admin.sessionCookie]);
  await page.goto(adminPagePath);

  await page.getByRole("tab", { name: "Quotes" }).click();
  await page.getByRole("button", { name: "New quote" }).click();

  // The promo code field hides behind the (off) promo flag, and archived
  // courses are not offered.
  await expect(page.getByLabel("Promo code (optional)")).toHaveCount(0);
  await page.getByRole("combobox").click();
  await expect(
    page.getByRole("option", { name: archivedCourse.name }),
  ).toHaveCount(0);
  await page.getByRole("option", { name: course.name }).click();
  await page.getByLabel("Quantity").fill("10");
  await page.getByRole("button", { name: "Create quote" }).click();

  // 10 x EUR 500.00 minus the 15% volume tier, same as a direct order.
  const row = page.getByRole("row").filter({ hasText: "Open" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("€4,250.00");
});

test("sysadmin records acceptance and the generated invoice fulfills seats", async ({
  context,
  fake,
  page,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, priceId, adminPagePath } =
    scenario;

  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });

  await context.addCookies([admin.sessionCookie]);
  await page.goto(adminPagePath);
  await page.getByRole("tab", { name: "Quotes" }).click();

  await page.getByRole("button", { name: "Accept" }).click();

  const row = page.getByRole("row").filter({ hasText: "Accepted" });
  await expect(row).toBeVisible();

  // Acceptance generated an invoice and the app finalized it; the finalized
  // webhook then walks the existing fulfillment pipeline into seats.
  const invoiceId = fake.stripe.getQuote(quoteId)?.invoice;
  expect(invoiceId).toBeTruthy();

  const webhook = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoiceId as string,
      customerId,
      lines: [{ priceId, productId: course.stripeProductId, quantity: 3 }],
    }),
  );
  expect(webhook.status()).toBe(200);

  const seats = await seatsFor(organization.organization.id, course.id);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoiceId);
  }
});

test("the order page shows no request-a-quote button while the flag is off", async ({
  context,
  fake,
  page,
}) => {
  const { organization, course } = await seedQuoteScenario(fake);

  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/courses/${course.id}/order`);

  // The order page rendered normally...
  await expect(page.getByRole("button", { name: "Place Order" })).toBeVisible();
  // ...without any quote entry point: the flag is off by default.
  await expect(
    page.getByRole("button", { name: "Request a quote" }),
  ).toHaveCount(0);
  await expect(page.getByText("Request a quote")).toHaveCount(0);
});
