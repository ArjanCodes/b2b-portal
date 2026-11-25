import type { Course, Organization, Price } from "@prisma/client";
import { priceInCurrency } from "@/features/courses/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { resolvePromoDiscountPct } from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";

export type OrderLine = {
  course: Course;
  price: Price;
  promoDiscountPct: number;
};

export async function resolveOrderLine(
  organization: Organization,
  input: { stripeProductId: string; promoCode?: string },
): Promise<OrderLine> {
  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    throw new DomainError("Stripe customer ID not found");
  }

  const course = await getCourseByStripeId(input.stripeProductId);

  if (!course || course.archived) {
    throw new DomainError("Course not found");
  }

  const price = priceInCurrency(course, organization.currency);

  if (!price) {
    throw new DomainError(
      `This course is not available in ${organization.currency.toUpperCase()}`,
    );
  }

  const promoDiscountPct = await resolvePromoDiscountPct(
    input.promoCode,
    stripeCustomerId,
  );

  return { course, price, promoDiscountPct };
}
