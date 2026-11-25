import { z } from "zod";
import { emailSchema } from "@/lib/schema";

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
  currency: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z]{3}$/),
  invoiceFinalizationPolicy: z.enum(["AUTOMATIC", "MANUAL"]),
});

const quoteRequestedPayloadSchema = z.object({
  type: z.literal("quote_requested"),
  organizationName: z.string().min(1),
  courseName: z.string().min(1),
  quantity: z.number().int().positive(),
  quoteId: z.string().min(1),
});

export const eventPayloadSchema = z.discriminatedUnion("type", [
  accountCreatedPayloadSchema,
  accountActivatedPayloadSchema,
  orderPlacedPayloadSchema,
  quoteRequestedPayloadSchema,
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
