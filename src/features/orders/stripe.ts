import { cache } from "react";
import Stripe from "stripe";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { DomainError } from "@/lib/errors";
import stripe from "@/lib/integrations/stripe";

export const getProductWithDefaultPrice = async (productId: string) => {
  const product = await stripe.products.retrieve(productId, {
    expand: ["default_price"],
  });

  return product;
};

/** The product's expanded default price, or a `DomainError` without one. */
export function defaultPriceOf(product: Stripe.Product): Stripe.Price {
  const defaultPrice = product.default_price;

  if (!defaultPrice || typeof defaultPrice === "string") {
    throw new DomainError("Course has no default price");
  }

  return defaultPrice;
}

/**
 * Fetches the customer (with tax ids) needed to render the order page.
 * Returns a plain serializable object since it is passed down to client
 * components. The product is not needed here: the displayed price comes from
 * the course record, and product existence is validated at order time.
 */
export const getOrderCustomer = cache(async (customerId: string) => {
  const customer = await getCustomerWithTaxIds(customerId);

  if (!customer) {
    return null;
  }

  // Sanitize since only plain objects can be serialized
  return JSON.parse(JSON.stringify(customer)) as Stripe.Customer;
});

export type ResolvedPromoCode = {
  percentOff: number;
  code: string;
};

/**
 * Resolves a promotion code against Stripe. The single source of truth for
 * promo validity: both the validation action and order creation call this, so
 * the server never trusts a discount percentage from the client.
 *
 * Percent-only by contract: pricing applies percentage discounts exclusively
 * (see getEffectiveDiscountWithPromo), so an amount-off coupon is rejected
 * rather than validated into a silent zero discount.
 *
 * Throws DomainError with a user-facing message when the code is empty,
 * invalid, expired, restricted, or not a percentage discount.
 */
export const resolvePromoCode = async (
  code: string,
  customerId?: string,
): Promise<ResolvedPromoCode> => {
  const trimmed = code.trim();

  if (!trimmed) {
    throw new DomainError("Invalid promotion code");
  }

  const promotionCodes = await stripe.promotionCodes.list({
    code: trimmed,
    active: true,
    limit: 1,
  });

  const promotionCode = promotionCodes.data[0];

  if (!promotionCode) {
    throw new DomainError("Invalid promotion code");
  }

  // Promotion codes reference their coupon through the polymorphic `promotion`
  // field, and the coupon is not auto-expanded on list responses.
  const promotion = promotionCode.promotion;

  if (promotion.type !== "coupon" || !promotion.coupon) {
    throw new DomainError("This promotion code is not supported");
  }

  const coupon =
    typeof promotion.coupon === "string"
      ? await stripe.coupons.retrieve(promotion.coupon)
      : promotion.coupon;

  if (!coupon.valid) {
    throw new DomainError("This promotion code has expired");
  }

  if (coupon.redeem_by && coupon.redeem_by * 1000 < Date.now()) {
    throw new DomainError("This promotion code has expired");
  }

  if (customerId && promotionCode.restrictions?.first_time_transaction) {
    const invoices = await stripe.invoices.list({
      customer: customerId,
      limit: 1,
    });

    if (invoices.data.length > 0) {
      throw new DomainError(
        "This promotion code is only valid for first-time purchases",
      );
    }
  }

  if (coupon.percent_off == null) {
    throw new DomainError("This promotion code is not supported");
  }

  return {
    percentOff: coupon.percent_off,
    code: promotionCode.code,
  };
};

/**
 * Resolves a promo code to its discount percentage for order creation, which
 * deliberately proceeds without a discount when the code no longer resolves
 * (a code can legitimately expire between preview validation and submission).
 */
export const resolvePromoDiscountPct = async (
  code: string | undefined,
  customerId?: string,
): Promise<number> => {
  if (!code?.trim()) {
    return 0;
  }

  try {
    const resolved = await resolvePromoCode(code, customerId);
    return resolved.percentOff;
  } catch (error) {
    if (error instanceof DomainError) {
      return 0;
    }
    throw error;
  }
};

export const getInvoiceById = async (invoiceId: string) => {
  try {
    return await stripe.invoices.retrieve(invoiceId, {
      expand: ["lines.data"],
    });
  } catch (error) {
    // A missing invoice is an expected "not found" — surface it as null so the
    // caller can render a 404. Any other error (e.g. a Stripe outage) propagates
    // to the error boundary instead of being masked as a 404.
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.statusCode === 404
    ) {
      return null;
    }
    throw error;
  }
};
