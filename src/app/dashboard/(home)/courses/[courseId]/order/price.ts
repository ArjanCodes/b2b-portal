"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Stripe from "stripe";
import { getDiscount } from "./discount";

// TODO: Move to server-side as this leaks the secret key
const getTaxCalculation = async (
  customer: Stripe.Customer,
  stripeProduct: Stripe.Product,
  quantity: number,
  amount: number,
) => {
  const stripe = new Stripe(process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY, {
    apiVersion: "2024-10-28.acacia",
  });

  return stripe.tax.calculations
    .create({
      customer: customer.id,
      currency: customer.currency || "eur",
      line_items: [
        {
          product: stripeProduct.id,
          quantity,
          amount,
          reference: stripeProduct.name,
        },
      ],
    })
    .then((taxCalculation) => {
      return taxCalculation.amount_total;
    })
    .catch((err) => {
      console.error(err);
      throw new Error("Failed to calculate tax");
    });
};

interface PriceBreakdown {
  subtotal: number;
  tax: number;
  total: number;
  discount: number;
  discountPercentage: number;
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
  const [breakdown, setBreakdown] = useState<PriceBreakdown>({
    subtotal: 0,
    tax: 0,
    total: 0,
    discount: 0,
    discountPercentage: 0,
  });
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const unitPrice = useMemo(() => {
    return (stripeProduct.default_price as Stripe.Price).unit_amount || 0;
  }, [stripeProduct]);

  const discountPercentage = useMemo(() => {
    return getDiscount(quantity) || 0;
  }, [quantity]);

  const calculatePriceBreakdown = useCallback(async () => {
    setIsPending(true);
    setError(null);

    try {
      const discount =
        ((unitPrice * quantity) / 100) * (discountPercentage / 100);
      const subtotal = (unitPrice / 100) * quantity;

      const total =
        (await getTaxCalculation(
          customer,
          stripeProduct,
          quantity,
          unitPrice * quantity * (1 - discountPercentage / 100),
        )) / 100;

      const tax = total - (subtotal - discount);

      setBreakdown({
        subtotal,
        tax,
        total,
        discount,
        discountPercentage,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err
          : new Error("An error occurred during calculation"),
      );
    } finally {
      setIsPending(false);
    }
  }, [quantity, customer, stripeProduct, unitPrice, discountPercentage]);

  useEffect(() => {
    calculatePriceBreakdown();
  }, [calculatePriceBreakdown]);

  return {
    ...breakdown,
    isPending,
    error,
  };
};
