import { logger } from "@/lib/logger";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { Currency, Price } from "@prisma/client";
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
    await handleEventProductCreated(event);
  } else if (event.type === "product.updated") {
    await handleEventProductUpdated(event);
  } else if (event.type === "product.deleted") {
    await handleEventProductDeleted(event);
  } else if (event.type === "price.created" || event.type === "price.updated") {
    await handleEventPriceCreatedOrUpdated(event);
  } else if (event.type === "price.deleted") {
    await handleEventPriceDeleted(event);
  } else {
    logger.info("Unhandled event type", event.type);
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

function constructEvent(body: any, signature: string): Stripe.Event | null {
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

async function handleEventProductCreated(event: Stripe.Event) {
  logger.info("Stripe product created event received");
  const stripeProduct = event.data.object as Stripe.Product;

  const dbProduct = await prisma.product.create({
    data: {
      stripeProductId: stripeProduct?.id,
      name: stripeProduct?.name,
      description: stripeProduct?.description,
      imageUrl: stripeProduct?.images[0],
      metadata: stripeProduct?.metadata,
      // TODO: Add prices
      prices: [],
    },
  });

  logger.info("Product created in database", {
    product: dbProduct,
  });
}

async function handleEventProductUpdated(event: Stripe.Event) {
  logger.info("Stripe product updated event received");

  const stripeProduct = event.data.object as Stripe.Product;

  const dbProduct = await prisma.product.findUnique({
    where: {
      stripeProductId: stripeProduct.id,
    },
  });

  if (!dbProduct) {
    logger.error("Product not found in database", {
      stripeProductId: stripeProduct.id,
    });
    return NextResponse.json(
      { message: "Product not found in database" },
      {
        status: 404,
      },
    );
  }

  await prisma.product.update({
    where: {
      id: dbProduct.id,
    },
    data: {
      name: stripeProduct.name,
      description: stripeProduct.description,
      imageUrl: stripeProduct.images[0],
      metadata: stripeProduct.metadata,
    },
  });

  logger.info("Product updated in database", {
    product: dbProduct,
  });
}

async function handleEventProductDeleted(event: Stripe.Event) {
  logger.info("Stripe product deleted event received");
  const stripeProduct = event.data.object as Stripe.Product;

  const dbProduct = await prisma.product.findUnique({
    where: {
      stripeProductId: stripeProduct.id,
    },
  });

  if (!dbProduct) {
    logger.error("Product not found in database", {
      stripeProductId: stripeProduct.id,
    });
    return NextResponse.json(
      { message: "Product not found in database" },
      {
        status: 404,
      },
    );
  }

  await prisma.product.delete({
    where: {
      id: dbProduct.id,
    },
  });

  logger.info("Product deleted from database", {
    product: dbProduct,
  });
}

async function handleEventPriceCreatedOrUpdated(event: Stripe.Event) {
  logger.info("Stripe price created/updated event received");
  const stripePrice = event.data.object as Stripe.Price;
  const stripeProductId = stripePrice.product as string;

  const dbProduct = await prisma.product.findUnique({
    where: {
      stripeProductId,
    },
  });

  if (!dbProduct) {
    logger.error("Product not found in database", {
      stripeProductId,
    });
    return NextResponse.json(
      { message: "Product not found in database" },
      {
        status: 404,
      },
    );
  }

  const prices: Price[] = [
    ...dbProduct.prices.filter(
      (price) => price.stripePriceId !== stripePrice.id,
    ),
    {
      stripePriceId: stripePrice.id,
      currency: stripePrice.currency as Currency,
      amount: stripePrice.unit_amount as number,
    },
  ];

  const price = await prisma.product.update({
    where: {
      id: dbProduct.id,
    },
    data: {
      prices,
    },
  });

  logger.info("Price created/updated in database", {
    prices: price.prices,
  });
}

async function handleEventPriceDeleted(event: Stripe.Event) {
  logger.info("Stripe price created/updated event received");
  const stripePrice = event.data.object as Stripe.Price;

  const stripeProductId = stripePrice.product as string;

  const dbProduct = await prisma.product.findUnique({
    where: {
      stripeProductId,
    },
  });

  if (!dbProduct) {
    logger.error("Product not found in database", {
      stripeProductId,
    });
    return NextResponse.json(
      { message: "Product not found in database" },
      {
        status: 404,
      },
    );
  }

  const prices = dbProduct.prices.filter(
    (price) => price.stripePriceId !== stripePrice.id,
  );

  const price = await prisma.product.update({
    where: {
      id: dbProduct.id,
    },
    data: {
      prices,
    },
  });

  logger.info("Price deleted from database", {
    prices: price.prices,
  });
}
