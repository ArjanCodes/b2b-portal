import type { Prisma } from "@prisma/client";
import type Stripe from "stripe";
import db from "@/lib/db";
import { logger } from "@/lib/helpers/logger";
import stripe from "@/lib/integrations/stripe";

export async function syncProducts() {
  logger.info("Syncing courses...");

  const stripeProducts = await stripe.products.list({
    expand: ["data.default_price.currency_options"],
  });

  await Promise.all(
    stripeProducts.data.map(async (course) => {
      logger.info(`Syncing course: ${course.name}`);

      const currencyOptions = (course.default_price as Stripe.Price)
        .currency_options as unknown as {
        eur: Stripe.Price.CurrencyOptions;
        usd: Stripe.Price.CurrencyOptions;
      };

      const input: Prisma.CourseCreateInput = {
        name: course.name,
        slug:
          course.metadata?.slug ||
          course.name.toLowerCase().replace(/\s+/g, "-"),
        description: course.description,
        imageUrl: course.images[0],
        metadata: course.metadata,
        stripeProductId: course.id,
        prices: [
          {
            amount: currencyOptions.eur?.unit_amount || 0,
            currency: "eur",
            stripePriceId: (course.default_price as Stripe.Price).id,
          },
          {
            amount: currencyOptions.usd?.unit_amount || 0,
            currency: "usd",
            stripePriceId: (course.default_price as Stripe.Price).id,
          },
        ],
      };

      await db.course.upsert({
        where: {
          stripeProductId: course.id,
        },
        create: {
          ...input,
        },
        update: {
          ...input,
        },
      });

      logger.info(`Synced course: ${course.name}`);
    }),
  );
}
