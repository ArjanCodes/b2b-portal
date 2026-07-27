/**
 * Admin-authored quotes (issue #99), driven over HTTP against the booted app
 * and the fake Stripe server.
 *
 * The quote's whole architectural point: accepting it makes Stripe generate an
 * invoice that enters the existing fulfillment pipeline unchanged. So these
 * specs assert three seams: the quote the app builds (pricing identical to a
 * direct order), the finalize-on-accept glue (per org finalization policy),
 * and the generated invoice flowing through webhook fulfillment into seats.
 */

import type { Course } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  callServerAction,
  deliverStripeWebhook,
  disconnectTestDb,
  findServerActionId,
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

const UNIT_AMOUNT = 50_000; // EUR 500.00 per seat, in cents

type QuoteScenario = {
  admin: SeededOrganization;
  organization: SeededOrganization;
  customerId: string;
  course: Course;
  priceId: string;
  adminPagePath: string;
};

/**
 * A sysadmin, a customer organization known to the fake Stripe server, and a
 * course whose product the fake can price.
 */
async function seedQuoteScenario(fake: FakeServices): Promise<QuoteScenario> {
  const admin = await seedSysAdmin();
  const customerId = fake.stripe.seedCustomer();
  const organization = await seedOrganization({
    stripeCustomerId: customerId,
    seatAccessPolicy: "INVOICE_FINALIZED",
  });
  // Accepted quotes should finalize the generated invoice; the schema default
  // is MANUAL, and the manual-policy spec overrides this back.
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

test("sysadmin creates a quote priced exactly like a direct order", async ({
  fake,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, priceId, adminPagePath } =
    scenario;

  const actionId = await findServerActionId(
    request,
    adminPagePath,
    admin.cookieHeader,
    "createQuoteAction",
  );
  const response = await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: admin.cookieHeader,
    input: {
      organizationId: organization.organization.id,
      // 10 seats: the 15% volume tier, same rule as a direct order.
      stripeProductId: course.stripeProductId,
      quantity: 10,
      reference: "PO-42",
      expiresInDays: 30,
    },
  });

  expect(response.status()).toBe(200);

  const quotes = fake.stripe.listQuotes(customerId);
  expect(quotes).toHaveLength(1);

  const quote = quotes[0];
  // Created, then finalized: open and numbered, ready to send as a PDF.
  expect(quote.status).toBe("open");
  expect(quote.number).not.toBeNull();
  expect(quote.lines).toEqual([
    expect.objectContaining({
      price: priceId,
      quantity: 10,
      amount: UNIT_AMOUNT * 10,
    }),
  ]);
  // The deterministic coupon id the shared pricing rule mints for 15%.
  expect(quote.coupon).toBe("org-discount-15");
  expect(quote.metadata).toEqual(
    expect.objectContaining({ reference: "PO-42" }),
  );
  expect(quote.collection_method).toBe("send_invoice");
  expect(quote.days_until_due).toBe(30);
});

test("an archived course cannot be quoted", async ({ fake, request }) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, adminPagePath } = scenario;

  await prisma.course.update({
    where: { id: course.id },
    data: { archived: true },
  });

  const actionId = await findServerActionId(
    request,
    adminPagePath,
    admin.cookieHeader,
    "createQuoteAction",
  );
  await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: admin.cookieHeader,
    input: {
      organizationId: organization.organization.id,
      stripeProductId: course.stripeProductId,
      quantity: 10,
      expiresInDays: 30,
    },
  });

  expect(fake.stripe.listQuotes(customerId)).toEqual([]);
  expect(fake.requestCount(STRIPE_ROUTES.createQuote)).toBe(0);
});

test("a non-sysadmin cannot create a quote", async ({ fake, request }) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, adminPagePath } = scenario;

  // Resolve the action id as the sysadmin, then replay the call as a regular
  // organization admin: the action itself must refuse.
  const actionId = await findServerActionId(
    request,
    adminPagePath,
    admin.cookieHeader,
    "createQuoteAction",
  );
  await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: organization.cookieHeader,
    input: {
      organizationId: organization.organization.id,
      stripeProductId: course.stripeProductId,
      quantity: 10,
      expiresInDays: 30,
    },
  });

  expect(fake.stripe.listQuotes(customerId)).toEqual([]);
  expect(fake.requestCount(STRIPE_ROUTES.createQuote)).toBe(0);
});

test("accepting a quote finalizes the generated invoice and fulfills seats via the existing pipeline", async ({
  fake,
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

  const actionId = await findServerActionId(
    request,
    adminPagePath,
    admin.cookieHeader,
    "acceptQuoteAction",
  );
  const response = await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: admin.cookieHeader,
    input: { organizationId: organization.organization.id, quoteId },
  });

  expect(response.status()).toBe(200);

  const quote = fake.stripe.getQuote(quoteId);
  expect(quote?.status).toBe("accepted");
  expect(quote?.invoice).not.toBeNull();

  // Stripe generated the invoice as a draft with auto_advance off; the accept
  // action must have finalized (and sent) it, or it would sit as a draft
  // forever and never fire `invoice.finalized`.
  const invoiceId = quote?.invoice as string;
  expect(fake.stripe.getInvoice(invoiceId)?.status).toBe("open");
  expect(fake.requestCount(STRIPE_ROUTES.finalizeInvoice)).toBe(1);

  // The finalized webhook then provisions seats tagged with the generated
  // invoice, through the untouched fulfillment pipeline.
  const webhook = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId,
      customerId,
      lines: [{ priceId, productId: course.stripeProductId, quantity: 3 }],
    }),
  );
  expect(webhook.status()).toBe(200);

  const seats = await seatsFor(organization.organization.id, course.id);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoiceId);
    expect(seat.learnerId).toBeNull();
  }
});

test("accepting a quote for a manual-finalization org leaves the invoice a draft", async ({
  fake,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, priceId, adminPagePath } = scenario;

  await prisma.organization.update({
    where: { id: organization.organization.id },
    data: { invoiceFinalizationPolicy: "MANUAL" },
  });

  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 2 }],
    status: "open",
  });

  const actionId = await findServerActionId(
    request,
    adminPagePath,
    admin.cookieHeader,
    "acceptQuoteAction",
  );
  const response = await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: admin.cookieHeader,
    input: { organizationId: organization.organization.id, quoteId },
  });

  expect(response.status()).toBe(200);

  const quote = fake.stripe.getQuote(quoteId);
  expect(quote?.status).toBe("accepted");

  // Same rule as direct orders: a manual-policy org's invoice waits for the
  // admin to finalize it from the Stripe Dashboard.
  const invoiceId = quote?.invoice as string;
  expect(fake.stripe.getInvoice(invoiceId)?.status).toBe("draft");
  expect(fake.requestCount(STRIPE_ROUTES.finalizeInvoice)).toBe(0);
});

test("quote requests are rejected while the feature flag is off", async ({
  fake,
  request,
}) => {
  const customerId = fake.stripe.seedCustomer();
  const organization = await seedOrganization({
    stripeCustomerId: customerId,
  });
  const { course } = await seedCourse({
    prices: [{ amount: UNIT_AMOUNT, currency: "eur" }],
  });
  fake.stripe.seedProduct({
    id: course.stripeProductId,
    name: course.name,
    currency: "eur",
    unitAmount: UNIT_AMOUNT,
  });

  // The request button component is always imported by the order page (it
  // renders nothing when the flag is off), so its action id stays resolvable.
  const orderPagePath = `/dashboard/courses/${course.id}/order`;
  const actionId = await findServerActionId(
    request,
    orderPagePath,
    organization.cookieHeader,
    "requestQuoteAction",
  );
  await callServerAction(request, {
    pagePath: orderPagePath,
    actionId,
    cookieHeader: organization.cookieHeader,
    input: { stripeProductId: course.stripeProductId, quantity: 5 },
  });

  // Flag-off is enforced server-side: no draft quote, no Stripe traffic.
  expect(fake.stripe.listQuotes(customerId)).toEqual([]);
  expect(fake.requestCount(STRIPE_ROUTES.createQuote)).toBe(0);
});
