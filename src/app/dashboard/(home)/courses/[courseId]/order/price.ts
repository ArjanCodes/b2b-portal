"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { config } from "@/config";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useMemo } from "react";
import { getDiscount } from "./discount";

interface PriceBreakdown {
  subtotal: number;
  tax: number;
  total: number;
  discount: number;
  discountPercentage: number;
  discountedUnitPrice?: number;
}

export const usePriceBreakdown = ({
  quantity,
  customerId,
  productId,
  unitPrice,
  currency,
}: {
  quantity: number;
  customerId: string;
  productId: string;
  unitPrice: number;
  currency: string;
}) => {
  const { executeAsync, result, status } = useAction(calculateTaxAction);

  const discountPercentage = useMemo(() => {
    if (!config.featureFlags.seatDiscountTiersEnabled) {
      return 20;
    }

    return getDiscount(quantity) || 0;
  }, [quantity]);

  const discountedUnitPrice = useMemo(() => {
    return unitPrice * (1 - discountPercentage / 100);
  }, [unitPrice, discountPercentage]);

  const calculatePriceBreakdown = useCallback(async () => {
    const discountedAmount = Math.round(
      unitPrice * quantity * (1 - discountPercentage / 100),
    );

    await executeAsync({
      customerId,
      productId,
      quantity,
      amount: discountedAmount,
      currency,
    });
  }, [quantity, customerId, unitPrice, discountPercentage]);

  useEffect(() => {
    calculatePriceBreakdown();
  }, [calculatePriceBreakdown]);

  const breakdown: PriceBreakdown = {
    subtotal: (unitPrice * quantity) / 100,
    tax: 0,
    total: 0,
    discount: (unitPrice * quantity * discountPercentage) / 10000,
    discountedUnitPrice,
    discountPercentage,
  };

  if (result.data) {
    const total = result.data.amountTotal / 100;
    breakdown.total = total;
    breakdown.tax = total - (breakdown.subtotal - breakdown.discount);
  }

  return {
    ...breakdown,
    isPending: status === "executing",
    error: status === "hasErrored" ? result.serverError : undefined,
  };
};
