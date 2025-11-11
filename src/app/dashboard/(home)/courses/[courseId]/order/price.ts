"use client";

import { euCountries } from "@/lib/country";
import { DiscountType, getEffectiveDiscountWithPromo } from "@/lib/discount";
import { useMemo } from "react";

export type TaxType = "exclusive" | "reverse-charge" | "zero-rated";

interface PriceBreakdown {
  subtotal: number;
  tax: {
    amount: number;
    type: TaxType;
  };
  total: number;
  discount: number;
  discountPercentage: number;
  discountedUnitPrice?: number;
  discountType: DiscountType;
}

export const useDiscount = (input: {
  quantity: number;
  organizationDiscount: number;
  promoCodeDiscount: number;
  unitPrice: number;
}) => {
  const {
    quantity,
    organizationDiscount = 0,
    promoCodeDiscount = 0,
    unitPrice,
  } = input;

  const { discountPercentage, discountType } = useMemo(
    () =>
      getEffectiveDiscountWithPromo(
        quantity,
        organizationDiscount,
        promoCodeDiscount,
      ),
    [quantity, organizationDiscount, promoCodeDiscount],
  );

  const discountedUnitPrice = useMemo(() => {
    return unitPrice * (1 - discountPercentage / 100);
  }, [unitPrice, discountPercentage]);

  return {
    discountPercentage,
    discountType,
    discountedUnitPrice,
  };
};

export const useTax = (input: {
  quantity: number;
  unitPrice: number;
  discountPercentage: number;
  country: string;
}) => {
  const { quantity, unitPrice, discountPercentage, country } = input;

  const tax = useMemo(() => {
    const discountedAmount = Math.round(
      unitPrice * quantity * (1 - discountPercentage / 100),
    );

    if (country === "NL") {
      const taxRate = 0.21;
      const taxAmount = Math.round(discountedAmount * taxRate);

      return {
        tax: {
          amount: taxAmount,
          type: "exclusive" as const,
        },
        amountTotal: discountedAmount + taxAmount,
      };
    } else if (euCountries.includes(country)) {
      return {
        tax: { amount: 0, type: "reverse-charge" as const },
        amountTotal: discountedAmount,
      };
    } else {
      return {
        tax: { amount: 0, type: "zero-rated" as const },
        amountTotal: discountedAmount,
      };
    }
  }, [quantity, unitPrice, discountPercentage, country]);

  return tax;
};

export const usePriceBreakdown = (input: {
  quantity: number;
  unitPrice: number;
  organizationDiscount: number;
  promoCodeDiscount: number;
  country: string;
}) => {
  const {
    quantity,
    unitPrice,
    organizationDiscount = 0,
    promoCodeDiscount = 0,
    country,
  } = input;

  const { discountPercentage, discountType, discountedUnitPrice } = useDiscount(
    {
      quantity,
      organizationDiscount,
      promoCodeDiscount,
      unitPrice,
    },
  );

  const { tax, amountTotal } = useTax({
    quantity,
    unitPrice,
    discountPercentage,
    country,
  });

  const priceBreakdown = useMemo(() => {
    if (!tax) return null;

    const discount = (unitPrice * quantity * discountPercentage) / 10000;
    const subtotal = (unitPrice * quantity) / 100 - discount;

    return {
      subtotal,
      tax,
      total: amountTotal / 100,
      discount,
      discountPercentage,
      discountedUnitPrice,
      discountType,
    } as PriceBreakdown;
  }, [
    tax,
    amountTotal,
    unitPrice,
    quantity,
    discountPercentage,
    discountedUnitPrice,
    discountType,
  ]);

  return {
    ...priceBreakdown,
    discountPercentage,
    discountType,
  };
};
