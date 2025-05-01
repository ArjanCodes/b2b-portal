import stripe from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";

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
    console.error("Error verifying webhook signature:", err);
    return new NextResponse("Webhook Error: Invalid signature", {
      status: 400,
    });
  }
  // Handle the event
  switch (event.type) {
    case "customer.created":
      // Subscribe to kit when a customer is created
      break;
    case "invoice.finalized":
      // Seat fulfillment and notify the user that the order has been reviewed
      break;
    case "invoice.paid":
      // Seat fulfillment
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  return new NextResponse(JSON.stringify({ received: true }), {
    status: 200,
  });
};
