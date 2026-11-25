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

import { STRIPE_ROUTES } from "../fakes/routes";
import {
  callServerAction,
  deliverStripeWebhook,
  disconnectTestDb,
  findServerActionId,
  prisma,
  seatsFor,
  seedOrganization,
  seedQuoteScenario,
  stripeInvoiceEvent,
  UNIT_AMOUNT,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("sysadmin creates a quote priced exactly like a direct order", async ({
  fake,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, priceId, adminPagePath } =
    scenario;

  const actionId = await findServerActionId(
    request,
    `${adminPagePath}/quotes`,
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
    `${adminPagePath}/quotes`,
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
    `${adminPagePath}/quotes`,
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
    `${adminPagePath}/quotes`,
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
  expect(fake.stripe.getInvoice(invoiceId)?.auto_advance).toBe(true);
  expect(fake.requestCount(STRIPE_ROUTES.updateInvoice)).toBe(2);
  expect(fake.stripe.getInvoice(invoiceId)?.description).toBe(
    `3 x ${course.name}`,
  );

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
    `${adminPagePath}/quotes`,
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

test("a customer quote from the order page is priced like a direct order", async ({
  fake,
  request,
}) => {
  const { organization, customerId, course } = await seedQuoteScenario(fake);
  await prisma.organization.update({
    where: { id: organization.organization.id },
    data: { discountPercentage: 12.5 },
  });
  fake.stripe.seedPromotionCode({ code: "QUOTE20", percentOff: 20 });

  const orderPagePath = `/dashboard/courses/${course.id}/order`;
  const input = {
    stripeProductId: course.stripeProductId,
    quantity: 10,
    reference: "PO-9",
    promoCode: "QUOTE20",
  };
  const call = async (exportName: string) => {
    const actionId = await findServerActionId(
      request,
      orderPagePath,
      organization.cookieHeader,
      exportName,
    );
    const response = await callServerAction(request, {
      pagePath: orderPagePath,
      actionId,
      cookieHeader: organization.cookieHeader,
      input,
    });
    expect(response.status()).toBe(200);
  };

  await call("createCustomerQuoteAction");
  await call("createOrderAction");

  const [quote] = fake.stripe.listQuotes(customerId);
  const [invoice] = fake.stripe.listInvoices(customerId);

  expect(quote.status).toBe("open");
  expect(quote.number).not.toBeNull();
  expect(quote.metadata).toEqual(
    expect.objectContaining({ reference: "PO-9" }),
  );
  // 20% promo beats the 15% tier and the 12.5% organization discount.
  expect(quote.coupon).toBe("org-discount-20");
  expect({
    coupon: quote.coupon,
    automaticTax: quote.automatic_tax,
    lines: quote.lines.map(({ price, quantity, amount }) => ({
      price,
      quantity,
      amount,
    })),
  }).toEqual({
    coupon: invoice.coupon,
    automaticTax: invoice.automatic_tax,
    lines: invoice.lines.map(({ price, quantity, amount }) => ({
      price,
      quantity,
      amount,
    })),
  });
});

test("a customer downloads the PDF of their organization's quote", async ({
  fake,
  request,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number;

  const response = await request.get(
    `/dashboard/organization/quotes/${quoteId}/pdf`,
    { headers: { cookie: organization.cookieHeader } },
  );

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toBe(
    `attachment; filename="${number}.pdf"`,
  );
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect((await response.body()).toString().startsWith("%PDF-")).toBe(true);
});

test("a user of another organization cannot download a quote PDF", async ({
  fake,
  request,
}) => {
  const { customerId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "open" });
  const other = await seedOrganization({
    stripeCustomerId: fake.stripe.seedCustomer(),
  });

  const response = await request.get(
    `/dashboard/organization/quotes/${quoteId}/pdf`,
    { headers: { cookie: other.cookieHeader } },
  );

  expect(response.status()).toBe(404);
  expect(await response.text()).toBe("Quote not found.");
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(0);
});

test("a customer gets a 404 for a quote that does not exist", async ({
  fake,
  request,
}) => {
  const { organization } = await seedQuoteScenario(fake);

  const response = await request.get(
    "/dashboard/organization/quotes/qt_missing/pdf",
    { headers: { cookie: organization.cookieHeader } },
  );

  expect(response.status()).toBe(404);
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(0);
});

test("a quote PDF downloads as an attachment named after the quote number", async ({
  fake,
  request,
}) => {
  const { admin, customerId, priceId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number;

  const response = await request.get(`/admin/quotes/${quoteId}/pdf`, {
    headers: { cookie: admin.cookieHeader },
  });

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toBe(
    `attachment; filename="${number}.pdf"`,
  );
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  expect((await response.body()).toString().startsWith("%PDF-")).toBe(true);
});

test("a quote PDF is not served to anyone but a sysadmin", async ({
  fake,
  request,
}) => {
  const { customerId, organization } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "open" });

  const response = await request.get(`/admin/quotes/${quoteId}/pdf`, {
    headers: { cookie: organization.cookieHeader },
  });

  expect(response.status()).toBe(404);
  expect(fake.requestCount(STRIPE_ROUTES.getQuote)).toBe(0);
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(0);
});

test("a draft quote has no PDF to download", async ({ fake, request }) => {
  const { admin, customerId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "draft" });

  const response = await request.get(`/admin/quotes/${quoteId}/pdf`, {
    headers: { cookie: admin.cookieHeader },
  });

  expect(response.status()).toBe(409);
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(0);
});

test("a Stripe failure returns a readable error, not a PDF", async ({
  fake,
  request,
}) => {
  const { admin, customerId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "open" });
  fake.failNext(STRIPE_ROUTES.getQuotePdf, 1, 400, "Stripe is unavailable.");

  const response = await request.get(`/admin/quotes/${quoteId}/pdf`, {
    headers: { cookie: admin.cookieHeader },
  });

  expect(response.status()).toBe(502);
  expect(response.headers()["content-type"]).not.toContain("application/pdf");
  expect(await response.text()).toContain("Stripe is unavailable.");
});

const callCustomerAction = async (
  request: Parameters<typeof findServerActionId>[0],
  options: {
    cookieHeader: string;
    orderPagePath: string;
    exportName: string;
    input: unknown;
  },
) => {
  const { cookieHeader, orderPagePath, exportName, input } = options;
  const actionId = await findServerActionId(
    request,
    orderPagePath,
    cookieHeader,
    exportName,
  );

  return async () =>
    callServerAction(request, {
      pagePath: orderPagePath,
      actionId,
      cookieHeader,
      input,
    });
};

test("a customer cannot quote or order a course archived after the order page loaded", async ({
  fake,
  request,
}) => {
  const { organization, customerId, course } = await seedQuoteScenario(fake);
  const orderPagePath = `/dashboard/courses/${course.id}/order`;
  const input = { stripeProductId: course.stripeProductId, quantity: 3 };
  const options = {
    cookieHeader: organization.cookieHeader,
    orderPagePath,
    input,
  };
  const quote = await callCustomerAction(request, {
    ...options,
    exportName: "createCustomerQuoteAction",
  });
  const order = await callCustomerAction(request, {
    ...options,
    exportName: "createOrderAction",
  });

  await prisma.course.update({
    where: { id: course.id },
    data: { archived: true },
  });

  await quote();
  await order();

  expect(fake.stripe.listQuotes(customerId)).toEqual([]);
  expect(fake.stripe.listInvoices(customerId)).toEqual([]);
  expect(fake.requestCount(STRIPE_ROUTES.createQuote)).toBe(0);
});

for (const status of ["PENDING", "DISABLED"] as const) {
  test(`a ${status} organization cannot create a quote`, async ({
    fake,
    request,
  }) => {
    const { organization, customerId, course } = await seedQuoteScenario(fake);
    const quote = await callCustomerAction(request, {
      cookieHeader: organization.cookieHeader,
      orderPagePath: `/dashboard/courses/${course.id}/order`,
      exportName: "createCustomerQuoteAction",
      input: { stripeProductId: course.stripeProductId, quantity: 3 },
    });

    await prisma.organization.update({
      where: { id: organization.organization.id },
      data: { status },
    });

    await quote();

    expect(fake.stripe.listQuotes(customerId)).toEqual([]);
    expect(fake.requestCount(STRIPE_ROUTES.createQuote)).toBe(0);
  });
}

test("a customer gets a 409 for their own draft quote and a 404 for another organization's", async ({
  fake,
  request,
}) => {
  const { organization, customerId } = await seedQuoteScenario(fake);
  const ownDraft = fake.stripe.seedQuote({ customerId, status: "draft" });
  const otherDraft = fake.stripe.seedQuote({
    customerId: fake.stripe.seedCustomer(),
    status: "draft",
  });
  const get = (quoteId: string) =>
    request.get(`/dashboard/organization/quotes/${quoteId}/pdf`, {
      headers: { cookie: organization.cookieHeader },
    });

  const own = await get(ownDraft);
  const other = await get(otherDraft);

  expect(own.status()).toBe(409);
  expect(other.status()).toBe(404);
  expect(await other.text()).toBe("Quote not found.");
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(0);
});

test("a customer sees a generic message, not Stripe's, when the PDF download fails", async ({
  fake,
  request,
}) => {
  const { organization, customerId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "open" });
  fake.failNext(STRIPE_ROUTES.getQuotePdf, 1, 400, "Internal Stripe detail.");

  const response = await request.get(
    `/dashboard/organization/quotes/${quoteId}/pdf`,
    { headers: { cookie: organization.cookieHeader } },
  );

  expect(response.status()).toBe(502);
  const body = await response.text();
  expect(body).not.toContain("Internal Stripe detail.");
  expect(body).toBe("Could not download the quote PDF. Please try again.");
});

test("an organization without a Stripe customer gets a 404 without a Stripe call", async ({
  fake,
  request,
}) => {
  const { customerId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({ customerId, status: "open" });
  const other = await seedOrganization();
  await prisma.organization.update({
    where: { id: other.organization.id },
    data: { stripeCustomerId: null },
  });

  const response = await request.get(
    `/dashboard/organization/quotes/${quoteId}/pdf`,
    { headers: { cookie: other.cookieHeader } },
  );

  expect(response.status()).toBe(404);
  expect(fake.requestCount(STRIPE_ROUTES.getQuote)).toBe(0);
});

for (const exportName of ["acceptQuoteAction", "cancelQuoteAction"]) {
  test(`${exportName} refuses a quote of another organization and changes nothing`, async ({
    fake,
    request,
  }) => {
    const scenario = await seedQuoteScenario(fake);
    const { admin, organization, course, priceId, adminPagePath } = scenario;

    const otherCustomerId = fake.stripe.seedCustomer();
    await seedOrganization({ stripeCustomerId: otherCustomerId });
    const quoteId = fake.stripe.seedQuote({
      customerId: otherCustomerId,
      lines: [{ priceId, quantity: 4 }],
      status: "open",
    });
    const before = structuredClone(fake.stripe.getQuote(quoteId) ?? null);

    const actionId = await findServerActionId(
      request,
      `${adminPagePath}/quotes`,
      admin.cookieHeader,
      exportName,
    );
    const response = await callServerAction(request, {
      pagePath: adminPagePath,
      actionId,
      cookieHeader: admin.cookieHeader,
      input: { organizationId: organization.organization.id, quoteId },
    });

    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("Quote not found");
    expect(fake.stripe.getQuote(quoteId) ?? null).toEqual(before);
    expect(fake.stripe.listInvoices()).toHaveLength(0);
    for (const route of [
      STRIPE_ROUTES.acceptQuote,
      STRIPE_ROUTES.cancelQuote,
      STRIPE_ROUTES.createInvoice,
      STRIPE_ROUTES.updateInvoice,
      STRIPE_ROUTES.finalizeInvoice,
    ]) {
      expect(fake.requestCount(route)).toBe(0);
    }
    expect(await prisma.seat.count({ where: { courseId: course.id } })).toBe(0);
  });
}

test("sysadmin cancels an open quote of the organization", async ({
  fake,
  request,
}) => {
  const { admin, organization, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });

  const actionId = await findServerActionId(
    request,
    `${adminPagePath}/quotes`,
    admin.cookieHeader,
    "cancelQuoteAction",
  );
  const response = await callServerAction(request, {
    pagePath: adminPagePath,
    actionId,
    cookieHeader: admin.cookieHeader,
    input: { organizationId: organization.organization.id, quoteId },
  });

  expect(response.status()).toBe(200);
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");
});
