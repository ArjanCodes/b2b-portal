"use server";

import { ActionError, authActionClient } from "@/lib/safe-action";
import stripe from "@/lib/stripe";
import { z } from "zod";

const validatePromoCodeSchema = z.object({
  promoCode: z.string().min(1, "Promotion code is required"),
  customerId: z.string().optional(),
});

export const validatePromoCodeAction = authActionClient
  .schema(validatePromoCodeSchema)
  .action(async ({ parsedInput: { promoCode, customerId }, ctx }) => {
    try {
      // Search for the promotion code in Stripe
      const promotionCodes = await stripe.promotionCodes.list({
        code: promoCode,
        active: true,
        limit: 1,
      });

      if (promotionCodes.data.length === 0) {
        throw new ActionError("Invalid promotion code");
      }

      const promotionCode = promotionCodes.data[0];

      // Check if the promotion code is active
      if (!promotionCode.active) {
        throw new ActionError("This promotion code is no longer active");
      }

      // Get the associated coupon
      const coupon =
        typeof promotionCode.coupon === "string"
          ? await stripe.coupons.retrieve(promotionCode.coupon)
          : promotionCode.coupon;

      // Check if coupon is valid
      if (!coupon.valid) {
        throw new ActionError("This promotion code has expired");
      }

      // Check expiration date
      if (coupon.redeem_by && coupon.redeem_by * 1000 < Date.now()) {
        throw new ActionError("This promotion code has expired");
      }

      // Check if customer-specific restrictions apply
      if (
        customerId &&
        promotionCode.restrictions?.first_time_transaction &&
        ctx.organization?.stripeCustomerId
      ) {
        // Check if customer has previous invoices
        const invoices = await stripe.invoices.list({
          customer: ctx.organization.stripeCustomerId,
          limit: 1,
        });

        if (invoices.data.length > 0) {
          throw new ActionError(
            "This promotion code is only valid for first-time purchases",
          );
        }
      }

      // Check minimum amount if specified
      if (
        promotionCode.restrictions?.minimum_amount &&
        promotionCode.restrictions.minimum_amount_currency
      ) {
        // We'll validate this on the client side when we have the total amount
        // For now, just return the info
      }

      // Return the discount information
      return {
        valid: true,
        promotionCodeId: promotionCode.id,
        couponId: coupon.id,
        discountPercentage: coupon.percent_off || null,
        discountAmount: coupon.amount_off || null,
        currency: coupon.currency || null,
        code: promotionCode.code,
      };
    } catch (error) {
      if (error instanceof ActionError) {
        throw error;
      }

      // Handle Stripe errors
      throw new ActionError("Failed to validate promotion code");
    }
  });
