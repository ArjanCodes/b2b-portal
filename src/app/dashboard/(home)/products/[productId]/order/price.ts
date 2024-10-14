"use client";

import { useEffect, useState } from "react";
import Stripe from "stripe";
import { getDiscount } from "./discount";

const getTaxCalculation = async (
  customer: Stripe.Customer,
  product: Stripe.Product,
  quantity: number,
  amount: number,
) => {
  const stripe = new Stripe(process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY, {
    apiVersion: "2024-06-20",
  });

  return stripe.tax.calculations
    .create({
      customer: customer.id,
      currency: customer.currency || "usd",
      line_items: [
        {
          product: product.id,
          quantity,
          amount,
          reference: product.name,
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
  product,
}: {
  quantity: number;
  customer: Stripe.Customer;
  product: Stripe.Product;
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

  useEffect(() => {
    const calculatePriceBreakdown = async () => {
      setIsPending(true);
      setError(null);

      try {
        const unitPrice =
          (product.default_price as Stripe.Price).unit_amount || 0;
        const discountPercentage = getDiscount(quantity) || 0;
        const discount =
          ((unitPrice * quantity) / 100) * (discountPercentage / 100);
        const subtotal = (unitPrice / 100) * quantity;

        const total =
          (await getTaxCalculation(
            customer,
            product,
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
    };

    calculatePriceBreakdown();
  }, [quantity]);

  return {
    ...breakdown,
    isPending,
    error,
  };
};
