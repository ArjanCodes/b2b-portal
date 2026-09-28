/**
 * The admin Inbox's Stripe groups. Draft invoices: every draft across all
 * organizations, each linking out to Stripe, and gone once it is finalized.
 * Open quotes: every open, unexpired quote, cancelable in place. An item whose
 * customer matches no organization is dropped, not rendered.
 */

import { randomUUID } from "node:crypto";
import {
  disconnectTestDb,
  mintStripeCustomerId,
  seedCourse,
  seedOrganization,
  seedQuoteScenario,
  seedSysAdmin,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("lists a draft invoice until it is finalized", async ({
  context,
  fake,
  page,
}) => {
  const id = randomUUID();
  const { course } = await seedCourse({
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  const stripeCustomerId = mintStripeCustomerId();
  const { organization } = await seedOrganization({
    name: `Acme Inbox ${id}`,
    stripeCustomerId,
  });
  const sysAdmin = await seedSysAdmin();

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: organization.name,
    email: organization.billingEmail,
    address: TEST_STRIPE_ADDRESS,
  });
  const { priceId } = fake.stripe.seedProduct({
    id: course.stripeProductId,
    name: course.name,
    currency: "eur",
    unitAmount: 25_000,
  });
  const invoiceId = fake.stripe.seedInvoice(stripeCustomerId, [
    { priceId, quantity: 3 },
  ]);
  fake.stripe.seedInvoice(mintStripeCustomerId(), [{ priceId, quantity: 1 }]);

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto("/admin");

  await expect(
    page.getByRole("heading", { name: /^Draft invoices \(\d+\)$/ }),
  ).toBeVisible();

  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: organization.name }) });

  await expect(row).toContainText(`3 × ${course.name}`);
  await expect(row).toContainText("€750.00");
  await expect(
    row.getByRole("link", { name: "Open in Stripe" }),
  ).toHaveAttribute("href", new RegExp(invoiceId));
  await expect(page.getByRole("link", { name: "Open in Stripe" })).toHaveCount(
    1,
  );

  const invoice = fake.stripe.getInvoice(invoiceId);
  if (!invoice) {
    throw new Error(`Seeded invoice ${invoiceId} is missing from the fake`);
  }
  invoice.status = "open";

  await page.reload();

  await expect(row).toHaveCount(0);
});

test("lists an open quote and cancels it from the Inbox", async ({
  context,
  fake,
  page,
}) => {
  const { admin, organization, customerId, course, priceId } =
    await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    status: "open",
    lines: [{ priceId, quantity: 3 }],
  });
  fake.stripe.seedQuote({
    customerId,
    status: "open",
    lines: [{ priceId, quantity: 1 }],
    expiresAt: Math.floor(Date.now() / 1000) - 86_400,
  });
  fake.stripe.seedQuote({
    customerId: mintStripeCustomerId(),
    status: "open",
    lines: [{ priceId, quantity: 1 }],
  });
  const quoteNumber = fake.stripe.getQuote(quoteId)?.number;
  if (!quoteNumber) {
    throw new Error(`Seeded quote ${quoteId} has no number`);
  }

  await context.addCookies([admin.sessionCookie]);
  await page.goto("/admin");

  await expect(
    page.getByRole("heading", { name: /^Open quotes \(\d+\)$/ }),
  ).toBeVisible();

  const row = page.getByRole("listitem").filter({
    has: page.getByRole("link", { name: organization.organization.name }),
  });

  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`3 × ${course.name}`);
  await expect(row).toContainText("€1,500.00");
  await expect(row).toContainText("Expires");
  await expect(
    row.getByRole("link", { name: "Open in Stripe" }),
  ).toHaveAttribute("href", new RegExp(quoteId));

  await row.getByRole("button", { name: "Cancel" }).click();

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(quoteNumber.toUpperCase());
  await expect(dialog).toContainText(organization.organization.name);
  await dialog.getByRole("button", { name: "Cancel quote" }).click();

  await expect(page.getByText("Quote canceled")).toBeVisible();
  await expect(row).toHaveCount(0);
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");
});
