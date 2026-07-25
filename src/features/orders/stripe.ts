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
  promotionCodeId: string;
  couponId: string;
  percentOff: number | null;
  amountOff: number | null;
  currency: string | null;
  code: string;
};

/**
 * Resolves a promotion code against Stripe. The single source of truth for
 * promo validity: both the validation action and order creation call this, so
 * the server never trusts a discount percentage from the client.
 *
 * Returns null for an empty code. Throws DomainError with a user-facing
 * message when the code is invalid, expired, or restricted.
 */
export const resolvePromoCode = async (
  code: string,
  customerId?: string,
): Promise<ResolvedPromoCode | null> => {
  const trimmed = code.trim();

  if (!trimmed) {
    return null;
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

  const coupon =
    typeof promotionCode.coupon === "string"
      ? await stripe.coupons.retrieve(promotionCode.coupon)
      : promotionCode.coupon;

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

  return {
    promotionCodeId: promotionCode.id,
    couponId: coupon.id,
    percentOff: coupon.percent_off ?? null,
    amountOff: coupon.amount_off ?? null,
    currency: coupon.currency ?? null,
    code: promotionCode.code,
  };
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
