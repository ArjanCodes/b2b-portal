import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import type Stripe from "stripe";
import {
  ErrorSchema,
  unauthorizedResponse,
  ValidationErrorSchema,
} from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import { retrieveInvoice } from "@/features/billing/stripe";
import { getCoursesByStripeIds } from "@/features/courses/db";
import { toInvoiceSummary } from "@/features/orders/api";
import { InvoiceSummarySchema } from "@/features/orders/schema";
import {
  decideOpenQuoteOf,
  invoiceAcceptedQuote,
  isOpenQuote,
  retrieveQuoteOf,
} from "@/features/quotes/core";
import {
  QuoteIdParamSchema,
  QuoteSchema,
  QuoteStatusSchema,
  QuoteSummarySchema,
} from "@/features/quotes/schema";
import { acceptQuote, listQuotes } from "@/features/quotes/stripe";

const fromUnix = (seconds: number) => new Date(seconds * 1000).toISOString();

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

const toQuoteSummary = (quote: Stripe.Quote) => ({
  id: quote.id,
  number: quote.number,
  status: QuoteStatusSchema.parse(
    quote.status === "open" && !isOpenQuote(quote) ? "expired" : quote.status,
  ),
  currency: quote.currency ?? "",
  total: quote.amount_total,
  reference: quote.metadata?.reference ?? null,
  createdAt: fromUnix(quote.created),
  expiresAt: fromUnix(quote.expires_at),
  invoiceId: idOf(quote.invoice),
});

const toQuoteDetail = async (quote: Stripe.Quote) => {
  const lines = quote.line_items?.data ?? [];
  const productIds = lines.flatMap((line) => {
    const product = idOf(line.price?.product);
    return product ? [product] : [];
  });
  const courses = productIds.length
    ? await getCoursesByStripeIds(productIds)
    : [];
  const courseIdByProduct = new Map(
    courses.map((course) => [course.stripeProductId, course.id]),
  );

  return {
    ...toQuoteSummary(quote),
    subtotal: quote.amount_subtotal,
    discount: quote.total_details?.amount_discount ?? 0,
    tax: quote.total_details?.amount_tax ?? 0,
    lines: lines.map((line) => {
      const product = idOf(line.price?.product);
      return {
        courseId: (product && courseIdByProduct.get(product)) ?? null,
        description: line.description ?? null,
        quantity: line.quantity,
        amount: line.amount_subtotal,
      };
    }),
  };
};

const notFoundResponse = {
  description: "Quote not found",
  content: { "application/json": { schema: ErrorSchema } },
} as const;

const invalidIdResponse = {
  description: "Invalid quote id",
  content: { "application/json": { schema: ValidationErrorSchema } },
} as const;

const listQuotesRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Quotes"],
  summary: "List quotes",
  description:
    "Lists your organization's quotes, as the quotes page in the dashboard does.",
  responses: {
    200: {
      description: "Your organization's quotes",
      content: { "application/json": { schema: QuoteSummarySchema.array() } },
    },
    401: unauthorizedResponse,
  },
});

const getQuoteRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Quotes"],
  summary: "Get a quote",
  description:
    "Retrieves one of your organization's quotes: its status, expiry, lines and totals, and the invoice it was accepted into.",
  request: { params: QuoteIdParamSchema },
  responses: {
    200: {
      description: "The quote",
      content: { "application/json": { schema: QuoteSchema } },
    },
    400: invalidIdResponse,
    401: unauthorizedResponse,
    404: notFoundResponse,
  },
});

const acceptQuoteRoute = createRoute({
  method: "post",
  path: "/{id}/accept",
  tags: ["Quotes"],
  summary: "Accept a quote",
  description:
    "Accepts an open quote, as the quotes page in the dashboard does, and returns the invoice it becomes: a draft while it waits for review, or sent with a payment link when your organization's invoices are finalized automatically. The seats are created once the invoice is finalized or paid, as your organization's seat access policy says.",
  request: { params: QuoteIdParamSchema },
  responses: {
    200: {
      description: "The invoice the quote was accepted into",
      content: { "application/json": { schema: InvoiceSummarySchema } },
    },
    400: invalidIdResponse,
    401: unauthorizedResponse,
    404: notFoundResponse,
    409: {
      description:
        "The quote is no longer open: it expired, or was accepted or declined before",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const quotesRouter = new OpenAPIHono<Env>();

quotesRouter.use(authMiddleware);

quotesRouter.openapi(listQuotesRoute, async (c) => {
  const { stripeCustomerId } = c.get("organization");

  const quotes = stripeCustomerId
    ? await listQuotes({ customerId: stripeCustomerId })
    : [];

  return c.json(quotes.map(toQuoteSummary), 200);
});

quotesRouter.openapi(getQuoteRoute, async (c) => {
  const quote = await retrieveQuoteOf(
    c.get("organization"),
    c.req.valid("param").id,
  );

  return c.json(await toQuoteDetail(quote), 200);
});

quotesRouter.openapi(acceptQuoteRoute, async (c) => {
  const organization = c.get("organization");

  const quote = await decideOpenQuoteOf(
    organization,
    c.req.valid("param").id,
    acceptQuote,
  );
  const invoice = await invoiceAcceptedQuote(quote, organization);

  // Fetched again: the invoice may have been finalized and sent since.
  return c.json(toInvoiceSummary(await retrieveInvoice(invoice.id)), 200);
});

export { quotesRouter };
