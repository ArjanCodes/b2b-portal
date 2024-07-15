import { logger } from "@/lib/logger";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import Stripe from "stripe";

export async function POST(request: NextRequest) {
  const body = await request.text();

  const signature = headers().get("stripe-signature") as string;
  const event = constructEvent(body, signature);

  if (!event) {
    return NextResponse.json(
      { message: "Webhook signature verification failed." },
      {
        status: 400,
      },
    );
  }

  if (event.type === "product.created") {
    logger.info("Stripe product created event received");
    const stripeProduct = event.data.object as Stripe.Product;

    const dbProduct = await prisma.product.create({
      data: {
        stripeProductId: stripeProduct.id,
        name: stripeProduct.name,
        description: stripeProduct.description,
        imageUrl: stripeProduct.images[0],
        // TODO: Add prices
        prices: [],
      },
    });
  } else if (event.type === "product.updated") {
    logger.info("Stripe product updated event received");
  } else if (event.type === "product.deleted") {
    logger.info("Stripe product deleted event received");
  } else {
    console.log("Unhandled event type", event.type);
    return NextResponse.json(
      { message: "Unhandled event type" },
      {
        status: 400,
      },
    );
  }

  return NextResponse.json(
    {},
    {
      status: 200,
    },
  );
}

export function constructEvent(
  body: any,
  signature: string,
): Stripe.Event | null {
  try {
    const event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
    return event;
  } catch (error) {
    logger.error("Failed to construct event", {
      error,
    });
    return null;
  }
}
