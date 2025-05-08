import { handleCustomerCreated } from "@/api/handlers/stripe/customer";
import {
  handleInvoiceFinalized,
  handleInvoicePaid,
} from "@/api/handlers/stripe/invoice";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";

type WebhookHandler = (event: Stripe.Event) => Promise<NextResponse | null>;

const eventHandlers: Record<string, WebhookHandler> = {
  "customer.created": handleCustomerCreated,
  "invoice.finalized": handleInvoiceFinalized,
  "invoice.paid": handleInvoicePaid,
};

export const POST = async (request: Request) => {
  const body = await request.text();
  const sig = headers().get("stripe-signature");

  if (!sig) {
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

  // Handle the event using the appropriate handler
  const handler = eventHandlers[event.type];
  if (handler) {
    const response = await handler(event);
    if (response) return response;
  } else {
    logger.info(`Unhandled event type: ${event.type}`);
    return new NextResponse("Webhook Error: Unhandled event type", {
      status: 400,
    });
  }

  return new NextResponse(JSON.stringify({ received: true }), {
    status: 200,
  });
};
