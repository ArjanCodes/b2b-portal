"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { config } from "@/config";
import { useDebounce } from "@/hooks/debounce";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getDiscount } from "./discount";

interface PriceBreakdown {
  subtotal: number;
  tax: number;
  total: number;
  discount: number;
  discountPercentage: number;
  discountedUnitPrice?: number;
}

export const formatPrice = (amount: number, currency: string): string => {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const formattedPrice = formatter.format(amount);

  return formattedPrice;
};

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

  const [priceBreakdown, setPriceBreakdown] = useState<PriceBreakdown | null>(
    null,
  );

  const debouncedQuantity = useDebounce(quantity, 700);

  const discountPercentage = useMemo(() => {
    if (debouncedQuantity < 2) {
      return 0;
    }

    if (!config.featureFlags.seatDiscountTiersEnabled) {
      return 20;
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
      const total = result.data.amountTotal / 100;
      const tax =
        (result.data?.tax || 0) / 100 ||
        total -
          ((unitPrice * debouncedQuantity) / 100 -
            (unitPrice * debouncedQuantity * discountPercentage) / 10000);
      setPriceBreakdown({
        subtotal: (unitPrice * debouncedQuantity) / 100,
        tax,
        total,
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
