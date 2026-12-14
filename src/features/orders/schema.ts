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
    dryRun: z.boolean().default(false).openapi({
      description:
        "Preview the order without placing it: nothing is created or charged.",
      example: true,
    }),
  })
  .openapi("OrderCreate");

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
