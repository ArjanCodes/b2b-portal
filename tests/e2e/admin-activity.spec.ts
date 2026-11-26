import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  seedOrganization,
  seedQuoteScenario,
  seedStripeCourse,
  seedSysAdmin,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const activityCard = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: /^Recent activity \(\d+\)$/ }),
  });

const activityRows = (page: Page, organizationName: string) =>
  activityCard(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: organizationName }) });

const finalizedEvent = (input: {
  invoiceId: string;
  customerId: string;
  number: string;
  total: number;
}) =>
  stripeInvoiceEvent({
    type: "invoice.finalized",
    invoiceId: input.invoiceId,
    customerId: input.customerId,
    number: input.number,
    total: input.total,
    currency: "eur",
    lines: [{ priceId: "price_unused", productId: "prod_unused", quantity: 1 }],
  });

const seedPaymentPolicyOrganization = () =>
  seedOrganization({
    name: `Acme Activity ${randomUUID()}`,
    seatAccessPolicy: "PAYMENT_RECEIVED",
  });

test("approving an organization adds one feed row naming the sysadmin and posts no Teams card", async ({
  context,
  fake,
  page,
}) => {
  const pending = await seedOrganization({
    approved: false,
    name: `Acme Approval ${randomUUID()}`,
  });
  const sysAdminName = `Sam Sysadmin ${randomUUID().slice(0, 8)}`;
  const sysAdmin = await seedSysAdmin({ adminName: sysAdminName });

  fake.stripe.seedCustomer({
    id: pending.stripeCustomerId,
    name: pending.organization.name,
    email: pending.organization.billingEmail,
    address: TEST_STRIPE_ADDRESS,
  });

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto(`/admin/organizations/${pending.organization.id}`);
  await page.getByRole("button", { name: "Activate account" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Activate" })
    .click();
  await expect(page.getByText("Organization activated")).toBeVisible();

  await page.goto("/admin");

  const rows = activityRows(page, pending.organization.name);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Organization approved");
  await expect(rows).toContainText(`by ${sysAdminName}`);
  await expect(rows).toContainText("this minute");
  await expect(
    rows.getByRole("link", { name: pending.organization.name }),
  ).toHaveAttribute("href", `/admin/organizations/${pending.organization.id}`);
  expect(fake.teams.cards()).toHaveLength(0);
});

test("accepting a quote as sysadmin adds one feed row naming the sysadmin and posts no Teams card", async ({
  context,
  fake,
  page,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId: scenario.customerId,
    lines: [{ priceId: scenario.priceId, quantity: 3 }],
    status: "open",
  });
  const quoteNumber = fake.stripe.getQuote(quoteId)?.number;
  if (!quoteNumber) {
    throw new Error(`Seeded quote ${quoteId} has no number`);
  }

  await context.addCookies([scenario.admin.sessionCookie]);
  await page.goto(`${scenario.adminPagePath}/quotes`);
  await page.getByRole("button", { name: "Accept" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Accept quote" })
    .click();
  await expect(
    page.getByRole("listitem").filter({ hasText: quoteNumber }),
  ).toContainText("Accepted");

  await page.goto("/admin");

  const rows = activityRows(page, scenario.organization.organization.name);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Quote accepted");
  await expect(rows).toContainText(quoteNumber);
  await expect(rows).toContainText("€1,500.00");
  await expect(rows).toContainText(`by ${scenario.admin.admin.name}`);
  expect(fake.teams.cards()).toHaveLength(0);
});

test("delivering the same invoice finalized webhook twice adds one feed row and posts no Teams card", async ({
  context,
  fake,
  page,
}) => {
  const organization = await seedPaymentPolicyOrganization();
  const sysAdmin = await seedSysAdmin();
  const event = finalizedEvent({
    invoiceId: `in_${randomUUID().replaceAll("-", "")}`,
    customerId: organization.stripeCustomerId,
    number: "ACT-0001",
    total: 75_000,
  });
  const timestamp = Math.floor(Date.now() / 1000);

  const first = await deliverStripeWebhook(page.request, event, { timestamp });
  expect(first.status()).toBe(200);
  const second = await deliverStripeWebhook(page.request, event, {
    timestamp,
  });
  expect(second.status()).toBe(200);

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto("/admin");

  const rows = activityRows(page, organization.organization.name);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Invoice finalized");
  await expect(rows).toContainText("ACT-0001");
  await expect(rows).toContainText("€750.00");
  await expect(rows).not.toContainText("by ");
  expect(fake.teams.cards()).toHaveLength(0);
});

test("the card renders when the Inbox is empty", async ({ context, page }) => {
  await prisma.organization.updateMany({
    where: { status: "PENDING" },
    data: { status: "DISABLED" },
  });
  const organization = await seedPaymentPolicyOrganization();
  const sysAdmin = await seedSysAdmin();

  const response = await deliverStripeWebhook(
    page.request,
    finalizedEvent({
      invoiceId: `in_${randomUUID().replaceAll("-", "")}`,
      customerId: organization.stripeCustomerId,
      number: "ACT-0002",
      total: 1_000,
    }),
  );
  expect(response.status()).toBe(200);

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto("/admin");

  await expect(page.getByText("Nothing to review")).toBeVisible();
  await expect(activityRows(page, organization.organization.name)).toHaveCount(
    1,
  );
});

test("shows the latest 20 events, newest first", async ({ context, page }) => {
  const organization = await seedPaymentPolicyOrganization();
  const sysAdmin = await seedSysAdmin();

  for (let index = 1; index <= 21; index++) {
    const response = await deliverStripeWebhook(
      page.request,
      finalizedEvent({
        invoiceId: `in_${randomUUID().replaceAll("-", "")}`,
        customerId: organization.stripeCustomerId,
        number: `CAP-${String(index).padStart(2, "0")}`,
        total: 1_000,
      }),
    );
    expect(response.status()).toBe(200);
  }

  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto("/admin");

  const card = activityCard(page);
  await expect(card.getByRole("listitem")).toHaveCount(20);
  await expect(card.getByRole("listitem").first()).toContainText("CAP-21");
  await expect(card.getByRole("listitem").last()).toContainText("CAP-02");
  await expect(card).not.toContainText("CAP-01");
});

test("a customer order from the event core shows in the feed without an actor", async ({
  context,
  fake,
  page,
}) => {
  const customer = await seedOrganization({
    name: `Acme Order ${randomUUID()}`,
    currency: "eur",
  });
  await prisma.user.update({
    where: { id: customer.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });
  const { course } = await seedStripeCourse(fake, {
    prices: [{ amount: 25_000, currency: "eur" }],
  });
  fake.stripe.seedCustomer({
    id: customer.stripeCustomerId,
    name: customer.organization.name,
    email: customer.organization.billingEmail,
    address: { ...TEST_STRIPE_ADDRESS, country: "NL" },
  });

  await context.addCookies([customer.sessionCookie]);
  await page.goto(`/dashboard/courses/${course.id}/order`);
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Order created successfully")).toBeVisible();

  const sysAdmin = await seedSysAdmin();
  await context.clearCookies();
  await context.addCookies([sysAdmin.sessionCookie]);
  await page.goto("/admin");

  const rows = activityRows(page, customer.organization.name);
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Order placed");
  await expect(rows).toContainText(`2 seats of ${course.name}`);
  await expect(
    rows.getByRole("link", { name: /Order placed/ }),
  ).toHaveAttribute("href", /\/invoices\/in_/);
  await expect(rows).not.toContainText("by ");
  const rowText = (await rows.textContent()) ?? "";
  expect(rowText.split(customer.organization.name).length - 1).toBe(1);
  if (process.env.EVIDENCE_SHOTS_DIR) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: `${process.env.EVIDENCE_SHOTS_DIR}/admin-activity-desktop.png`,
    });
    await page.setViewportSize({ width: 375, height: 667 });
    await page.screenshot({
      path: `${process.env.EVIDENCE_SHOTS_DIR}/admin-activity-mobile.png`,
    });
  }
});
