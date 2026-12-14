import { z } from "@hono/zod-openapi";

export const orderQuantitySchema = z.coerce
  .number()
  .int()
  .min(1, {
    error: "Quantity is required and must be at least 1",
  })
  .max(100);

export const createOrderActionSchema = z.object({
  stripeProductId: z.string(),
  quantity: orderQuantitySchema,
  reference: z.string().optional(),
  promoCode: z.string().optional(),
});

const OBJECT_ID = /^[0-9a-f]{24}$/;

export const OrderCreateSchema = z
  .object({
    courseId: z
      .string()
      .regex(OBJECT_ID, { error: "Must be a course id" })
      .openapi({ example: "5f9f1b3b4f3c4b001f3c4b00" }),
    quantity: z
      .number()
      .int()
      .min(1, { error: "Quantity must be at least 1" })
      .max(100, { error: "Quantity must be at most 100" })
      .openapi({ description: "The number of seats, 1 to 100.", example: 5 }),
    reference: z.string().max(140).optional().openapi({
      description: "Your own reference, such as a purchase order number.",
      example: "PO-2041",
    }),
    promoCode: z
      .string()
      .optional()
      .openapi({ description: "A promotion code.", example: "SPRING25" }),
    learnerIds: z
      .array(z.string().regex(OBJECT_ID, { error: "Must be a learner id" }))
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, {
        error: "A learner can be given only once",
      })
      .default([])
      .openapi({
        description:
          "Learners of your organization to assign the seats to, at most one per seat, once the seats exist. A dry run checks them too.",
        example: ["5f9f1b3b4f3c4b001f3c4b01"],
      }),
    dryRun: z.boolean().default(false).openapi({
      description:
        "Preview the order without placing it: nothing is created or charged.",
      example: true,
    }),
  })
  .openapi("OrderCreate");

export const OrderIdempotencyHeadersSchema = z.object({
  "idempotency-key": z
    .string()
    .min(1, { error: "The idempotency key must not be empty" })
    .max(255, { error: "The idempotency key must be at most 255 characters" })
    .optional()
    .openapi({
      description:
        "A unique value, such as a UUID, that makes the order safe to retry. A second request with the same key places nothing and returns the first order, as long as it asks for the same order. Keys are your organization's own, and a dry run ignores them.",
      example: "2f1e7c9a-6b0d-4c8e-9a51-3d2b7e4f8c10",
    }),
});

export const InvoiceStatusSchema = z.enum([
  "draft",
  "open",
  "paid",
  "void",
  "uncollectible",
]);

const AmountSchema = z
  .number()
  .int()
  .openapi({ description: "In cents of the order's currency." });

export const OrderSchema = z
  .object({
    dryRun: z.boolean(),
    courseId: z.string(),
    currency: z.enum(["eur", "usd"]),
    quantity: z.number().int(),
    unitPrice: AmountSchema,
    discount: z.object({
      type: z.enum(["none", "organization", "volume", "promo"]).openapi({
        description:
          "Which discount applies: the organization's own, the volume discount or the promotion code, whichever is highest.",
      }),
      pct: z.number(),
      amount: AmountSchema,
    }),
    subtotal: AmountSchema.openapi({ description: "After the discount." }),
    tax: z.object({
      type: z.enum(["exclusive", "reverse-charge", "zero-rated"]),
      pct: z.number(),
      amount: AmountSchema,
    }),
    total: AmountSchema,
    learnerIds: z.array(z.string()).openapi({
      description: "The learners the seats will be assigned to.",
    }),
    warnings: z
      .array(
        z.object({
          code: z.enum([
            "seats_wait_for_finalization",
            "seats_wait_for_payment",
          ]),
          message: z.string(),
        }),
      )
      .openapi({
        description:
          "Why the seats, and the learners' assignments, don't follow right away: the invoice waits for review, or your organization's seat access policy waits for payment.",
      }),
    invoice: z
      .object({
        id: z.string().openapi({ example: "in_1QxYz" }),
        number: z.string().nullable(),
        status: InvoiceStatusSchema.openapi({
          description:
            "`draft` while the order waits for review; `open` once the invoice is sent and awaits payment.",
        }),
        total: AmountSchema.openapi({
          description: "What the invoice charges, tax included.",
        }),
        paymentUrl: z.string().nullable().openapi({
          description: "Where to pay the invoice; null while it is a draft.",
        }),
      })
      .nullable()
      .openapi({
        description: "The invoice of a placed order; null in a dry run.",
      }),
  })
  .openapi("Order");

export const InvoiceListQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1, { error: "Limit must be at least 1" })
    .max(100, { error: "Limit must be at most 100" })
    .default(20)
    .openapi({
      param: { name: "limit", in: "query" },
      description: "How many invoices to return, 1 to 100.",
      example: 20,
    }),
});

export const InvoiceIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^in_[A-Za-z0-9]+$/, { error: "Must be an invoice id" })
    .openapi({ param: { name: "id", in: "path" }, example: "in_1QxYz" }),
});

const DateTimeSchema = z.string().openapi({ format: "date-time" });

export const InvoiceSummarySchema = z
  .object({
    id: z.string().openapi({ example: "in_1QxYz" }),
    number: z.string().nullable().openapi({
      description: "Null while the invoice is a draft.",
      example: "ACB-0042",
    }),
    status: InvoiceStatusSchema.openapi({
      description:
        "`draft` while the order waits for review, `open` while it awaits payment, `paid` once paid, `void` when cancelled and `uncollectible` when it went unpaid.",
    }),
    currency: z.string().openapi({ example: "eur" }),
    total: AmountSchema.openapi({
      description: "What the invoice charges, tax included.",
    }),
    amountDue: AmountSchema.openapi({ description: "What is left to pay." }),
    reference: z.string().nullable().openapi({
      description: "Your own reference given with the order.",
      example: "PO-2041",
    }),
    createdAt: DateTimeSchema,
    dueDate: DateTimeSchema.nullable(),
    paymentUrl: z.string().nullable().openapi({
      description: "Where to pay the invoice; null while it is a draft.",
    }),
  })
  .openapi("InvoiceSummary");

export const InvoiceSchema = InvoiceSummarySchema.extend({
  subtotal: AmountSchema.openapi({
    description: "The lines together, before the discount and tax.",
  }),
  discount: AmountSchema,
  tax: AmountSchema,
  amountPaid: AmountSchema,
  pdfUrl: z.string().nullable().openapi({
    description: "The invoice as a PDF; null while it is a draft.",
  }),
  lines: z.array(
    z.object({
      courseId: z.string().nullable().openapi({
        description: "The course the line orders seats for, if any.",
      }),
      description: z.string().nullable(),
      quantity: z.number().int().nullable(),
      amount: AmountSchema.openapi({
        description: "The line's amount, before the discount and tax.",
      }),
    }),
  ),
  seats: z
    .array(
      z.object({
        id: z.string(),
        courseId: z.string(),
        learnerId: z.string().nullable(),
        assignedAt: z.date().nullable(),
        expiresAt: z.date().nullable(),
      }),
    )
    .openapi({
      description:
        "The seats the invoice created: none until it is finalized or paid, as your organization's seat access policy says.",
    }),
}).openapi("Invoice");
