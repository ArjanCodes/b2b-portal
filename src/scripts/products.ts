import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { Prisma } from "@prisma/client";
import Stripe from "stripe";

export async function syncProducts() {
  console.log("Syncing products...");

  const stripeProducts = await stripe.products.list({
    expand: ["data.default_price.currency_options"],
  });

  await Promise.all(
    stripeProducts.data.map(async (product) => {
      console.log(`Syncing product: ${product.name}`);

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

      console.log(`Synced product: ${product.name}`);
    }),
  );
}
