import { cache } from "react";
import Stripe from "stripe";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import { DomainError } from "@/lib/errors";
import stripe from "@/lib/integrations/stripe";

export const getOrderCustomer = cache(async (customerId: string) => {
  const customer = await getCustomerWithTaxIds(customerId);

  if (!customer) {
    return null;
  }

  return JSON.parse(JSON.stringify(customer)) as Stripe.Customer;
});

export type ResolvedPromoCode = {
  percentOff: number;
  code: string;
};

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

  // Stripe list responses do not auto-expand promotion.coupon.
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
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.statusCode === 404
    ) {
      return null;
    }
    throw error;
  }
};
