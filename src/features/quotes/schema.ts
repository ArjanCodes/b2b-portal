import { z } from "@hono/zod-openapi";
import { orderQuantitySchema } from "@/features/orders/schema";

export const createQuoteSchema = z.object({
  organizationId: z.string().min(1, { error: "Select an organization" }),
  stripeProductId: z.string(),
  quantity: orderQuantitySchema,
  reference: z.string().optional(),
  promoCode: z.string().optional(),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(30),
  discountPct: z.coerce.number().int().min(0).max(100).default(0),
});

export const quoteIdSchema = z.object({
  organizationId: z.string(),
  quoteId: z.string().min(1),
});

export const customerQuoteIdSchema = z.object({
  quoteId: z.string().min(1),
});

export const QuoteIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^qt_[A-Za-z0-9]+$/, { error: "Must be a quote id" })
    .openapi({ param: { name: "id", in: "path" }, example: "qt_1QxYz" }),
});

const AmountSchema = z
  .number()
  .int()
  .openapi({ description: "In cents of the quote's currency." });

export const QuoteStatusSchema = z.enum([
  "draft",
  "open",
  "accepted",
  "canceled",
  "expired",
]);

const DateTimeSchema = z.string().openapi({ format: "date-time" });

export const QuoteSummarySchema = z
  .object({
    id: z.string().openapi({ example: "qt_1QxYz" }),
    number: z.string().nullable().openapi({
      description: "Null while the quote is a draft.",
      example: "QT-0042",
    }),
    status: QuoteStatusSchema.openapi({
      description:
        "`open` while it can be accepted, `expired` once it is past its expiry without a decision, `accepted` once accepted into an invoice, and `canceled` when declined or withdrawn. `draft` until it is ready to send.",
    }),
    currency: z.string().openapi({ example: "eur" }),
    total: AmountSchema.openapi({
      description: "What the quote charges, tax included.",
    }),
    reference: z.string().nullable().openapi({
      description:
        "The reference given with the quote, such as a purchase order number.",
      example: "PO-2041",
    }),
    createdAt: DateTimeSchema,
    expiresAt: DateTimeSchema.openapi({
      description: "Until when the quote can be accepted.",
    }),
    invoiceId: z.string().nullable().openapi({
      description:
        "The invoice the quote was accepted into, to follow under `/orders/{id}`; null until it is accepted.",
      example: "in_1QxYz",
    }),
  })
  .openapi("QuoteSummary");

export const QuoteSchema = QuoteSummarySchema.extend({
  subtotal: AmountSchema.openapi({
    description: "The lines together, before the discount and tax.",
  }),
  discount: AmountSchema,
  tax: AmountSchema,
  lines: z.array(
    z.object({
      courseId: z.string().nullable().openapi({
        description: "The course the line quotes seats for, if any.",
      }),
      description: z.string().nullable(),
      quantity: z.number().int().nullable(),
      amount: AmountSchema.openapi({
        description: "The line's amount, before the discount and tax.",
      }),
    }),
  ),
}).openapi("Quote");
