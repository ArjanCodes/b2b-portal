import {
  handleCustomerTaxIdCreated,
  handleCustomerTaxIdDeleted,
  handleCustomerTaxIdUpdated,
  handleCustomerUpdated,
} from "@/api/handlers/stripe/customer";
import {
  handleInvoiceFinalized,
  handleInvoicePaid,
} from "@/api/handlers/stripe/invoice";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";

type WebhookHandler<T extends Stripe.Event> = (
  event: T,
) => Promise<NextResponse | null>;

type EventHandlerMap = {
  "invoice.finalized": WebhookHandler<Stripe.InvoiceFinalizedEvent>;
  "invoice.paid": WebhookHandler<Stripe.InvoicePaidEvent>;
  "customer.updated": WebhookHandler<Stripe.CustomerUpdatedEvent>;
  "customer.tax_id.created": WebhookHandler<Stripe.CustomerTaxIdCreatedEvent>;
  "customer.tax_id.updated": WebhookHandler<Stripe.CustomerTaxIdUpdatedEvent>;
  "customer.tax_id.deleted": WebhookHandler<Stripe.CustomerTaxIdDeletedEvent>;
};

const eventHandlers: EventHandlerMap = {
  "invoice.finalized": handleInvoiceFinalized,
  "invoice.paid": handleInvoicePaid,
  "customer.updated": handleCustomerUpdated,
  "customer.tax_id.created": handleCustomerTaxIdCreated,
  "customer.tax_id.updated": handleCustomerTaxIdUpdated,
  "customer.tax_id.deleted": handleCustomerTaxIdDeleted,
};

export const POST = async (request: Request) => {
  const body = await request.text();
  const sig = headers().get("stripe-signature");

  if (!sig || typeof sig !== "string") {
    return new NextResponse("Webhook Error: No signature", {
      status: 400,
    });
  }

  let event: Stripe.Event | null = null;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    logger.error("Error verifying webhook signature:", err);
    return new NextResponse("Webhook Error: Invalid signature", {
      status: 400,
    });
  }

  // Type assertion based on the event type
  const eventType = event.type as keyof EventHandlerMap;
  const handler = eventHandlers[eventType];

  if (handler) {
    // The handler is called with the properly typed event
    const response = await handler(event as any);
    if (response) return response;
  } else {
    logger.info(`Unhandled event type: ${event.type}`);
  }

  return new NextResponse(JSON.stringify({ received: true }), {
    status: 200,
  });
};
