import type { APIRequestContext } from "@playwright/test";
import type { InvoiceFinalizationPolicy } from "@prisma/client";
import { STRIPE_ROUTES } from "../fakes/routes";
import type { InvoiceRecord } from "../fakes/stripe/invoices";
import {
  callServerAction,
  deliverStripeWebhook,
  disconnectTestDb,
  findServerActionId,
  prisma,
  type SeededOrganization,
  seatsFor,
  seedQuoteScenario,
  stripeInvoiceEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

const QUOTES_PATH = "/dashboard/organization/quotes";

type Decision = "acceptCustomerQuoteAction" | "declineCustomerQuoteAction";

async function decide(
  request: APIRequestContext,
  organization: SeededOrganization,
  exportName: Decision,
  quoteId: string,
) {
  const actionId = await findServerActionId(
    request,
    QUOTES_PATH,
    organization.cookieHeader,
    exportName,
  );
  const response = await callServerAction(request, {
    pagePath: QUOTES_PATH,
    actionId,
    cookieHeader: organization.cookieHeader,
    input: { quoteId },
  });
  expect(response.status()).toBe(200);

  return response.text();
}

async function deliverFinalized(
  request: APIRequestContext,
  invoice: InvoiceRecord,
  productId: string,
) {
  const response = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoice.id,
      customerId: invoice.customer,
      lines: invoice.lines.map((line) => ({
        priceId: line.price,
        productId,
        quantity: line.quantity,
      })),
    }),
  );
  expect(response.status()).toBe(200);
}

function invoiceTerms(invoice: InvoiceRecord) {
  return {
    status: invoice.status,
    currency: invoice.currency,
    collectionMethod: invoice.collection_method,
    autoAdvance: invoice.auto_advance,
    automaticTax: invoice.automatic_tax,
    coupon: invoice.coupon,
    description: invoice.description,
    customFields: invoice.custom_fields,
    paymentMethodTypes: invoice.payment_method_types,
    daysUntilDue:
      invoice.due_date === null
        ? null
        : Math.round((invoice.due_date - invoice.created) / 86_400),
    lines: invoice.lines.map(({ price, quantity, unit_amount, amount }) => ({
      price,
      quantity,
      unit_amount,
      amount,
    })),
  };
}

async function seatTerms(stripeInvoiceId: string) {
  const seats = await prisma.seat.findMany({ where: { stripeInvoiceId } });

  return seats.map((seat) => ({
    organizationId: seat.organizationId,
    courseId: seat.courseId,
    learnerId: seat.learnerId,
    assignedAt: seat.assignedAt,
    durationDays: seat.durationDays,
    expiresAt: seat.expiresAt,
    metadata: seat.metadata,
  }));
}

test("a customer accepts their open quote and the invoice is finalized per policy", async ({
  fake,
  request,
}) => {
  const { organization, customerId, course, priceId } =
    await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });

  await decide(request, organization, "acceptCustomerQuoteAction", quoteId);

  const quote = fake.stripe.getQuote(quoteId);
  expect(quote?.status).toBe("accepted");
  const invoice = fake.stripe.getInvoice(quote?.invoice ?? "");
  expect(invoice?.status).toBe("open");
  expect(fake.requestCount(STRIPE_ROUTES.finalizeInvoice)).toBe(1);

  if (!invoice) throw new Error("no generated invoice");
  await deliverFinalized(request, invoice, course.stripeProductId);

  const seats = await seatsFor(organization.organization.id, course.id);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoice.id);
  }
});

for (const policy of [
  "AUTOMATIC",
  "MANUAL",
] satisfies InvoiceFinalizationPolicy[]) {
  test(`a customer accept yields the same invoice and seats as a direct order (${policy})`, async ({
    fake,
    request,
  }) => {
    const { organization, customerId, course } = await seedQuoteScenario(fake);
    await prisma.organization.update({
      where: { id: organization.organization.id },
      data: { invoiceFinalizationPolicy: policy, discountPercentage: 12.5 },
    });
    fake.stripe.seedPromotionCode({ code: "PARITY20", percentOff: 20 });

    const orderPagePath = `/dashboard/courses/${course.id}/order`;
    const input = {
      stripeProductId: course.stripeProductId,
      quantity: 10,
      reference: "PO-245",
      promoCode: "PARITY20",
    };
    const callOrderPage = async (exportName: string) => {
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

    await callOrderPage("createCustomerQuoteAction");
    const [quote] = fake.stripe.listQuotes(customerId);
    await decide(request, organization, "acceptCustomerQuoteAction", quote.id);
    const fromQuote = fake.stripe.getInvoice(
      fake.stripe.getQuote(quote.id)?.invoice ?? "",
    );

    await callOrderPage("createOrderAction");
    const direct = fake.stripe
      .listInvoices(customerId)
      .find((invoice) => invoice.id !== fromQuote?.id);

    if (!fromQuote || !direct) throw new Error("missing invoice");
    expect(invoiceTerms(fromQuote)).toEqual(invoiceTerms(direct));
    expect(fromQuote.status).toBe(policy === "AUTOMATIC" ? "open" : "draft");

    await deliverFinalized(request, fromQuote, course.stripeProductId);
    await deliverFinalized(request, direct, course.stripeProductId);

    const quoteSeats = await seatTerms(fromQuote.id);
    const directSeats = await seatTerms(direct.id);
    expect(quoteSeats).toHaveLength(10);
    expect(quoteSeats).toEqual(directSeats);
  });
}

test("a customer declines their open quote and can switch currency again", async ({
  fake,
  request,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake, {
    prices: [
      { amount: 50_000, currency: "eur" },
      { amount: 55_000, currency: "usd" },
    ],
  });
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 2 }],
    status: "open",
  });

  const billingPath = "/dashboard/organization/billing";
  const switchToUsd = async () => {
    const actionId = await findServerActionId(
      request,
      billingPath,
      organization.cookieHeader,
      "setOrganizationCurrencyAction",
    );
    await callServerAction(request, {
      pagePath: billingPath,
      actionId,
      cookieHeader: organization.cookieHeader,
      input: { currency: "usd" },
    });
    const stored = await prisma.organization.findUniqueOrThrow({
      where: { id: organization.organization.id },
    });
    return stored.currency;
  };

  expect(await switchToUsd()).toBe("eur");

  await decide(request, organization, "declineCustomerQuoteAction", quoteId);

  expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");
  expect(fake.stripe.listInvoices(customerId)).toEqual([]);
  expect(await switchToUsd()).toBe("usd");
});
