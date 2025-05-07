import { config } from "@/config";
import { subscribeToTag } from "@/lib/kit";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const handleCustomerCreated = async (
  event: Stripe.Event,
): Promise<NextResponse | null> => {
  const customer = event.data.object as Stripe.Customer;
  if (!customer || !customer.email || !customer.name) {
    logger.error("Customer data is missing");
    return new NextResponse("Webhook Error: Invalid customer data", {
      status: 400,
    });
  }

  await subscribeToTag(config.kitTags.B2B_ADMIN, customer.email, customer.name);

  logger.info(
    `Subscribed ${customer.name} (${customer.email}) to the B2B Admin tag`,
  );

  return null;
};
