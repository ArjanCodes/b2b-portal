import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import Stripe from "stripe";

export async function GET(request: NextRequest) {
  if (process.env.APP_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const query = request.nextUrl.searchParams.get("query");

  if (!query) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  switch (query) {
    case "sync-products":
      const result = await syncProducts();
      console.log(result);

      return NextResponse.json({ message: "Successfully synced products" });
    default:
      return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

async function syncProducts() {
  const stripeProducts = await stripe.products.list({
    expand: ["data.default_price.currency_options"],
  });

  await Promise.all(
    stripeProducts.data.map(async (product) => {
      const currencyOptions = (product.default_price as Stripe.Price)
        .currency_options as unknown as {
        eur: Stripe.Price.CurrencyOptions;
        usd: Stripe.Price.CurrencyOptions;
      };

      const input: Prisma.ProductCreateInput = {
        name: product.name,
        description: product.description,
        imageUrl: product.images[0],
        metadata: product.metadata,
        stripeProductId: product.id,
        prices: [
          {
            amount: currencyOptions.eur?.unit_amount || 0,
            currency: "eur",
            stripePriceId: (product.default_price as Stripe.Price).id,
          },
          {
            amount: currencyOptions.usd?.unit_amount || 0,
            currency: "usd",
            stripePriceId: (product.default_price as Stripe.Price).id,
          },
        ],
      };

      await prisma.product.upsert({
        where: {
          stripeProductId: product.id,
        },
        create: {
          ...input,
        },
        update: {
          ...input,
        },
      });
    }),
  );
}
