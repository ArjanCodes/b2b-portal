"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { useDebounce } from "@/hooks/debounce";
import { getDiscount } from "@/lib/discount";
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
}

interface PriceBreakdownInput {
  quantity: number;
  customerId: string;
  productId: string;
  unitPrice: number;
  currency: string;
}

export const usePriceBreakdown = (input: PriceBreakdownInput) => {
  const { quantity, customerId, productId, unitPrice, currency } = input;

  const [priceBreakdown, setPriceBreakdown] = useState<PriceBreakdown | null>(
    null,
  );
  const { executeAsync, result, status } = useAction(calculateTaxAction);

  const debouncedQuantity = useDebounce(quantity, 700);

  const discountPercentage = useMemo(() => {
    if (debouncedQuantity < 2) {
      return 0;
    }

    return getDiscount(debouncedQuantity) || 0;
  }, [debouncedQuantity]);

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
      });
    }
  }, [debouncedQuantity, customerId, unitPrice, discountPercentage]);

  useEffect(() => {
    calculatePriceBreakdown();
  }, [calculatePriceBreakdown]);

  return {
    ...priceBreakdown,
    isPending: priceBreakdown === null || status === "executing",
    error: status === "hasErrored" ? result.serverError : undefined,
  };
};
