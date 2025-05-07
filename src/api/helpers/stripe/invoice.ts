import { getCourseByStripeId } from "@/lib/crud/courses";
import { createEmptySeatsForCourse } from "@/lib/crud/seats";
import { logger } from "@/lib/logger";
import stripe from "@/lib/stripe";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const fulfillSeats = async (
  invoice: Stripe.Invoice,
  organization: any,
  expectedPolicy: string,
): Promise<NextResponse | null> => {
  const seatAccessPolicy = organization.seatAccessPolicy;

  if (seatAccessPolicy !== expectedPolicy) {
    logger.info(`Seat access policy is not set to ${expectedPolicy}`);
    return new NextResponse(
      `Webhook: Seat access policy not set to ${expectedPolicy}`,
      {
        status: 200,
      },
    );
  }

  for (const lineItem of invoice.lines.data) {
    if (!lineItem.price) {
      logger.error("Line item price is missing");
      return new NextResponse("Webhook Error: Invalid line item data", {
        status: 400,
      });
    }

    const product = await stripe.products.retrieve(
      lineItem.price.product as string,
    );

    if (!product || !product.metadata) {
      logger.error("Product data is missing");
      return new NextResponse("Webhook Error: Invalid product data", {
        status: 400,
      });
    }

    const course = await getCourseByStripeId(product.id);

    if (!course) {
      logger.error("Course not found for product ID:", product.id);
      return new NextResponse("Webhook Error: Course not found", {
        status: 400,
      });
    }

    const quantity = lineItem.quantity || 0;
    await createEmptySeatsForCourse(course.id, organization.id, quantity);
  }

  return null;
};
