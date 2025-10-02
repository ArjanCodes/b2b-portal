"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { useDebounce } from "@/hooks/debounce";
import { getEffectiveDiscountWithPromo } from "@/lib/discount";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useMemo, useState } from "react";

interface PriceBreakdown {
  subtotal: number;
  tax: {
    amount: number;
    type: "exclusive" | "reverse-charge" | "zero-rated";
  };
  total: number;
  discount: number;
  discountPercentage: number;
  discountedUnitPrice?: number;
  discountType: "none" | "organization" | "volume" | "promo";
}

/**
 * Helper function to determine discount type based on quantity, organization discount, and promo code
 * Used for both immediate UI feedback and debounced calculations
 */
function getDiscountInfo(
  quantity: number,
  organizationDiscountPercentage?: number | null,
  promoCodeDiscount?: number | null,
) {
  const promoDiscount = promoCodeDiscount || 0;

  if (quantity < 2) {
    const orgDiscount = organizationDiscountPercentage || 0;
    const maxDiscount = Math.max(orgDiscount, promoDiscount);

    let type: "none" | "organization" | "volume" | "promo" = "none";
    if (maxDiscount > 0) {
      if (promoDiscount === maxDiscount && promoDiscount > 0) {
        type = "promo";
      } else if (orgDiscount === maxDiscount && orgDiscount > 0) {
        type = "organization";
      }
    }

    return {
      discountPercentage: maxDiscount,
      discountType: type,
    };
  }

  // Use the new helper that considers all discount types
  return getEffectiveDiscountWithPromo(
    quantity,
    organizationDiscountPercentage,
    promoDiscount,
  );
}

export const usePriceBreakdown = (input: {
  quantity: number;
  customerId: string;
  productId: string;
  unitPrice: number;
  currency: string;
  organizationDiscountPercentage?: number | null;
  promoCodeDiscount?: number | null;
}) => {
  const {
    quantity,
    customerId,
    productId,
    unitPrice,
    currency,
    organizationDiscountPercentage,
    promoCodeDiscount,
  } = input;

  const [priceBreakdown, setPriceBreakdown] = useState<PriceBreakdown | null>(
    null,
  );
  const { executeAsync, result, status } = useAction(calculateTaxAction);

  const debouncedQuantity = useDebounce(quantity, 700);

  // Calculate discount info from actual quantity for immediate UI feedback
  const {
    discountPercentage: immediateDiscountPercentage,
    discountType: immediateDiscountType,
  } = useMemo(
    () =>
      getDiscountInfo(
        quantity,
        organizationDiscountPercentage,
        promoCodeDiscount,
      ),
    [quantity, organizationDiscountPercentage, promoCodeDiscount],
  );

  // Calculate discount info from debounced quantity for price calculation
  const { discountPercentage, discountType } = useMemo(
    () =>
      getDiscountInfo(
        debouncedQuantity,
        organizationDiscountPercentage,
        promoCodeDiscount,
      ),
    [debouncedQuantity, organizationDiscountPercentage, promoCodeDiscount],
  );

  const discountedUnitPrice = useMemo(() => {
    return unitPrice * (1 - discountPercentage / 100);
  }, [unitPrice, discountPercentage]);

  const calculatePriceBreakdown = useCallback(async () => {
    const discountedAmount = Math.round(
      unitPrice * debouncedQuantity * (1 - discountPercentage / 100),
    );

    const result = await executeAsync({
      customerId,
      productId,
      quantity: debouncedQuantity,
      amount: discountedAmount,
      currency,
    });

    if (!result) {
      return;
    }

    if (result.data) {
      setPriceBreakdown({
        subtotal: (unitPrice * debouncedQuantity) / 100,
        tax: result.data.tax,
        total: result.data.amountTotal / 100,
        discount: (unitPrice * debouncedQuantity * discountPercentage) / 10000,
        discountPercentage,
        discountedUnitPrice,
        discountType,
      });
    }
  }, [debouncedQuantity, customerId, unitPrice, discountPercentage]);

  useEffect(() => {
    calculatePriceBreakdown();
  }, [calculatePriceBreakdown, discountType]);

  return {
    ...priceBreakdown,
    // Override with immediate values for UI feedback
    discountPercentage: immediateDiscountPercentage,
    discountType: immediateDiscountType,
    isPending: priceBreakdown === null || status === "executing",
    error: status === "hasErrored" ? result.serverError : undefined,
  };
};
