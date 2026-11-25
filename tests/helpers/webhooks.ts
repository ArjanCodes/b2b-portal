/**
 * Delivering Stripe webhooks to the app under test.
 *
 * The sandbox owns `STRIPE_WEBHOOK_SECRET` (see `tests/setup/sandbox.ts`), so a
 * test can sign a payload itself and post it to `/api/stripe` exactly the way
 * Stripe would. No tunnel, no real Stripe account, and Stripe's delivery
 * semantics (duplicate delivery, replays, tampered payloads) become plain
 * function calls: deliver the same event twice, or hand `deliverStripeWebhook`
 * a stale timestamp or a wrong signature.
 *
 * ```ts
 * const response = await deliverStripeWebhook(
 *   request,
 *   stripeInvoiceEvent({
 *     type: "invoice.finalized",
 *     invoiceId,
 *     customerId,
 *     lines: [{ priceId, productId, quantity: 3 }],
 *   }),
 * );
 * ```
 */

import { createHmac, randomUUID } from "node:crypto";
import type { APIRequestContext, APIResponse } from "@playwright/test";
import { sandboxEnv } from "../setup/sandbox";

/** Path the app mounts the Stripe webhook on (`src/app/api/stripe/route.ts`). */
export const STRIPE_WEBHOOK_PATH = "/api/stripe";

/** The secret the app under test verifies deliveries against. */
export const STRIPE_WEBHOOK_SECRET = sandboxEnv.STRIPE_WEBHOOK_SECRET;

/**
 * Mirrors the API version the app pins in `src/lib/integrations/stripe.ts` and
 * must stay identical to it. The value is inlined into that module's `new
 * Stripe(...)` call, and importing the module constructs the client (reading
 * `STRIPE_SECRET_KEY`) as a side effect, so there is nothing to import here.
 */
const STRIPE_API_VERSION = "2026-06-24.dahlia";

/**
 * A Stripe event envelope. Only `type` and `data.object` are read by the app;
 * the rest is present so the payload deserializes as a real event.
 */
export type StripeEventPayload = {
  id: string;
  object: "event";
  api_version: string;
  created: number;
  type: string;
  data: { object: Record<string, unknown> };
  livemode: boolean;
  pending_webhooks: number;
  request: { id: string | null; idempotency_key: string | null };
};

export type DeliverStripeWebhookOptions = {
  /**
   * Unix seconds signed into the header as `t=`. Defaults to now; move it
   * outside Stripe's five-minute tolerance to express a replayed delivery.
   */
  timestamp?: number;
  /** Replaces the computed `v1=` signature, for tampered-payload cases. */
  signature?: string;
  /**
   * Replaces the whole `stripe-signature` header. `null` omits the header
   * altogether, which is the "no signature" case.
   */
  header?: string | null;
  /** Secret to sign with. Defaults to the sandbox's webhook secret. */
  secret?: string;
};

/**
 * The `v1` signature Stripe puts in `stripe-signature`: a hex HMAC-SHA256 of
 * `"<timestamp>.<rawBody>"` keyed with the endpoint's signing secret.
 */
export function signStripePayload(
  payload: string,
  timestamp: number,
  secret: string = STRIPE_WEBHOOK_SECRET,
): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
}

/**
 * Posts `event` to the webhook endpoint with a valid `stripe-signature`, unless
 * an option overrides the timestamp, the signature or the header itself.
 *
 * The body is signed exactly as serialized, so the app verifies the same bytes
 * it parses.
 */
export async function deliverStripeWebhook(
  request: APIRequestContext,
  event: StripeEventPayload,
  options: DeliverStripeWebhookOptions = {},
): Promise<APIResponse> {
  const body = JSON.stringify(event);
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const signature =
    options.signature ?? signStripePayload(body, timestamp, options.secret);
  const header =
    options.header === undefined
      ? `t=${timestamp},v1=${signature}`
      : options.header;

  return request.post(STRIPE_WEBHOOK_PATH, {
    headers: {
      "content-type": "application/json",
      ...(header === null ? {} : { "stripe-signature": header }),
    },
    data: body,
  });
}

/** Wraps an object in a Stripe event envelope of the given type. */
export function stripeEvent(
  type: string,
  object: Record<string, unknown>,
): StripeEventPayload {
  return {
    id: `evt_test_${randomUUID().replace(/-/g, "")}`,
    object: "event",
    api_version: STRIPE_API_VERSION,
    created: Math.floor(Date.now() / 1000),
    type,
    data: { object },
    livemode: false,
    pending_webhooks: 1,
    request: { id: null, idempotency_key: null },
  };
}

/** One invoice line, as the fulfillment handler reads it. */
export type StripeInvoiceEventLine = {
  priceId: string;
  /** Stripe product behind the price; the course is looked up by this id. */
  productId: string;
  quantity: number;
};

export type StripeInvoiceEventOptions = {
  type: "invoice.finalized" | "invoice.paid";
  invoiceId: string;
  customerId: string;
  lines: StripeInvoiceEventLine[];
  /** Invoice metadata; `{ fulfilled: "true" }` marks an already-fulfilled invoice. */
  metadata?: Record<string, string>;
  /** Invoice number Stripe assigns at finalization. */
  number?: string | null;
  /** Invoice total in the smallest currency unit. */
  total?: number;
  currency?: string;
};

/**
 * An `invoice.finalized` or `invoice.paid` event carrying the fields the seat
 * fulfillment handler reads: the invoice id, its customer, its metadata, and
 * each line's quantity and product.
 */
export function stripeInvoiceEvent(
  options: StripeInvoiceEventOptions,
): StripeEventPayload {
  const {
    type,
    invoiceId,
    customerId,
    lines,
    metadata = {},
    number = null,
    total = 0,
    currency = "eur",
  } = options;

  return stripeEvent(type, {
    id: invoiceId,
    object: "invoice",
    customer: customerId,
    status: type === "invoice.paid" ? "paid" : "open",
    number,
    total,
    currency,
    metadata,
    lines: {
      object: "list",
      has_more: false,
      url: `/v1/invoices/${invoiceId}/lines`,
      data: lines.map((line, index) => ({
        id: `il_test_${index}`,
        object: "line_item",
        quantity: line.quantity,
        pricing: {
          type: "price_details",
          price_details: {
            price: line.priceId,
            product: line.productId,
          },
        },
      })),
    },
  });
}

/**
 * A `customer.updated` event for a Stripe customer id. Used to exercise the
 * customer-scoped webhook contract without touching invoices.
 */
export function stripeCustomerUpdatedEvent(
  customerId: string,
  customer: Record<string, unknown> = {},
): StripeEventPayload {
  return stripeEvent("customer.updated", {
    id: customerId,
    object: "customer",
    metadata: {},
    ...customer,
  });
}
