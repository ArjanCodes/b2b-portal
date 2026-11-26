import { z } from "zod";
import { emailSchema } from "@/lib/schema";

const currencySchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z]{3}$/);

const accountCreatedPayloadSchema = z.object({
  type: z.literal("account_created"),
  organizationName: z.string().min(1),
});

const accountActivatedPayloadSchema = z.object({
  type: z.literal("account_activated"),
  organizationName: z.string().min(1),
  userEmail: emailSchema,
});

const orderPlacedPayloadSchema = z.object({
  type: z.literal("order_placed"),
  organizationName: z.string().min(1),
  invoiceId: z.string().min(1),
  productName: z.string().min(1),
  quantity: z.number().int().positive(),
  invoiceTotal: z.number().int().nonnegative(),
  currency: currencySchema,
  invoiceFinalizationPolicy: z.enum(["AUTOMATIC", "MANUAL"]),
});

const quoteRequestedPayloadSchema = z.object({
  type: z.literal("quote_requested"),
  organizationName: z.string().min(1),
  courseName: z.string().min(1),
  quantity: z.number().int().positive(),
  quoteId: z.string().min(1),
});

const organizationApprovedPayloadSchema = z.object({
  type: z.literal("organization_approved"),
  organizationName: z.string().min(1),
});

const quoteAcceptedPayloadSchema = z.object({
  type: z.literal("quote_accepted"),
  organizationName: z.string().min(1),
  quoteId: z.string().min(1),
  quoteNumber: z.string().min(1).nullable(),
  amountTotal: z.number().int().nonnegative(),
  currency: currencySchema,
});

const invoiceFinalizedPayloadSchema = z.object({
  type: z.literal("invoice_finalized"),
  organizationName: z.string().min(1),
  invoiceId: z.string().min(1),
  invoiceNumber: z.string().min(1).nullable(),
  invoiceTotal: z.number().int().nonnegative(),
  currency: currencySchema,
});

export const eventPayloadSchema = z.discriminatedUnion("type", [
  accountCreatedPayloadSchema,
  accountActivatedPayloadSchema,
  orderPlacedPayloadSchema,
  quoteRequestedPayloadSchema,
  organizationApprovedPayloadSchema,
  quoteAcceptedPayloadSchema,
  invoiceFinalizedPayloadSchema,
]);

export const recordEventInputSchema = z.object({
  organizationId: z.string().min(1),
  actorUserId: z.string().min(1).optional(),
  dedupeKey: z.string().min(1).optional(),
  payload: eventPayloadSchema,
});

export type EventPayload = z.infer<typeof eventPayloadSchema>;
export type EventType = EventPayload["type"];
export type RecordEventInput = z.input<typeof recordEventInputSchema>;
