"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { useDebounce } from "@/hooks/debounce";
import { getEffectiveDiscount } from "@/lib/discount";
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
 * Helper function to determine discount type based on quantity and organization discount
 * Used for both immediate UI feedback and debounced calculations
 */
function getDiscountInfo(
  quantity: number,
  organizationDiscountPercentage?: number | null,
) {
  if (quantity < 2) {
    const discount = organizationDiscountPercentage || 0;
    return {
      discountPercentage: discount,
      discountType:
        discount > 0 ? ("organization" as const) : ("none" as const),
    };
  }

  const effectiveDiscount = getEffectiveDiscount(
    quantity,
    organizationDiscountPercentage,
  );

  // Determine which discount type is being applied
  const bulkDiscount = getEffectiveDiscount(quantity, null);
  const orgDiscount = organizationDiscountPercentage || 0;

  let type: "none" | "organization" | "volume" | "promo" = "none";
  if (effectiveDiscount > 0) {
    if (orgDiscount > bulkDiscount) {
      type = "organization";
    } else {
      type = "volume";
    }
  }

  return {
    discountPercentage: effectiveDiscount,
    discountType: type,
  };
}

export const usePriceBreakdown = (input: {
  quantity: number;
  customerId: string;
  productId: string;
  unitPrice: number;
  currency: string;
  organizationDiscountPercentage?: number | null;
}) => {
  const {
    quantity,
    customerId,
    productId,
    unitPrice,
    currency,
    organizationDiscountPercentage,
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
    () => getDiscountInfo(quantity, organizationDiscountPercentage),
    [quantity, organizationDiscountPercentage],
  );

  // Calculate discount info from debounced quantity for price calculation
  const { discountPercentage, discountType } = useMemo(
    () => getDiscountInfo(debouncedQuantity, organizationDiscountPercentage),
    [debouncedQuantity, organizationDiscountPercentage],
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
