import { config } from "@/config";
import { subscribeToTag } from "@/lib/kit";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const handleCustomerCreated = async (
  event: Stripe.CustomerCreatedEvent,
): Promise<NextResponse | null> => {
  const customer = event.data.object;
  if (!customer || !customer.email || !customer.name) {
    logger.error("Customer data is missing");
    return new NextResponse("Webhook Error: Invalid customer data", {
      status: 400,
    });
  }

  const response = await subscribeToTag(
    config.kitTags.B2B_ADMIN,
    customer.email,
    customer.name,
  );

  if (!response) {
    logger.error(
      `Failed to subscribe ${customer.name} (${customer.email}) to the B2B Admin tag`,
    );
    return new NextResponse("Webhook Error: Failed to subscribe to tag", {
      status: 500,
    });
  }

  logger.info(
    `Subscribed ${customer.name} (${customer.email}) to the B2B Admin tag`,
  );

  return null;
};
