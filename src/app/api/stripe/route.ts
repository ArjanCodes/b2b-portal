import { config } from "@/config";
import { subscribeToTag } from "@/lib/kit";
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
      const customer = event.data.object;
      if (!customer || !customer.email || !customer.name) {
        console.error("Customer data is missing");
        return new NextResponse("Webhook Error: Invalid customer data", {
          status: 400,
        });
      }

      await subscribeToTag(
        config.kitTags.B2B_ADMIN,
        customer.email,
        customer.name,
      );

      console.log(
        `Subscribed ${customer.name} (${customer.email}) to the B2B Admin tag`,
      );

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
