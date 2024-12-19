"use client";

import { calculateTaxAction } from "@/actions/order/tax";
import { useAction } from "next-safe-action/hooks";
import { useCallback, useEffect, useMemo } from "react";
import Stripe from "stripe";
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
  customer,
  stripeProduct,
}: {
  quantity: number;
  customer: Stripe.Customer;
  stripeProduct: Stripe.Product;
}) => {
  const { execute, result, status } = useAction(calculateTaxAction);

  const unitPrice = useMemo(() => {
    return (stripeProduct.default_price as Stripe.Price).unit_amount || 0;
  }, [stripeProduct]);

  const discountPercentage = useMemo(() => {
    return getDiscount(quantity) || 0;
  }, [quantity]);

  const discountedUnitPrice = useMemo(() => {
    return unitPrice * (1 - discountPercentage / 100);
  }, [unitPrice, discountPercentage]);

  const calculatePriceBreakdown = useCallback(async () => {
    const discountedAmount = Math.round(
      unitPrice * quantity * (1 - discountPercentage / 100),
    );

    execute({
      customerId: customer.id,
      productId: stripeProduct.id,
      quantity,
      amount: discountedAmount,
      currency: (stripeProduct.default_price as Stripe.Price).currency || "usd",
    });
  }, [
    quantity,
    customer,
    stripeProduct,
    unitPrice,
    discountPercentage,
    execute,
  ]);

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
