import type { Course, Organization, Price } from "@prisma/client";
import { priceInCurrency } from "@/features/courses/core";
import {
  resolvePromoCode,
  resolvePromoDiscountPct,
} from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";

export type OrderLine = {
  course: Course;
  price: Price;
  promoDiscountPct: number;
};

/**
 * The dashboard only sends a promo code it has validated, so it drops one
 * that has expired since ("ignore"). The API refuses it instead ("reject").
 */
type InvalidPromo = "ignore" | "reject";

export async function resolveOrderLine(
  organization: Organization,
  course: Course | null,
  {
    promoCode,
    invalidPromo,
  }: { promoCode?: string; invalidPromo: InvalidPromo },
): Promise<OrderLine> {
  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    throw new DomainError("Stripe customer ID not found");
  }

  if (!course || course.archived) {
    throw new DomainError("Course not found");
  }

  const price = priceInCurrency(course, organization.currency);

  if (!price) {
    throw new DomainError(
      `This course is not available in ${organization.currency.toUpperCase()}`,
    );
  }

  const promoDiscountPct =
    invalidPromo === "reject" && promoCode?.trim()
      ? (await resolvePromoCode(promoCode, stripeCustomerId)).percentOff
      : await resolvePromoDiscountPct(promoCode, stripeCustomerId);

  return { course, price, promoDiscountPct };
}
