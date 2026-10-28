"use client";

import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

export const UnitPrice = () => {
  const { pricing, currency } = useOrderForm();
  const { unitPrice, discountedUnitPrice } = pricing;

  const hasDiscount = discountedUnitPrice !== unitPrice;

  return (
    <div>
      <span className="mb-1 block text-sm font-semibold text-muted-foreground">
        Price per seat
      </span>
      <div>
        <span className={cn("text-2xl", hasDiscount ? "line-through" : "")}>
          {formatCurrencyFromCents(unitPrice, currency)}
        </span>
        {hasDiscount ? (
          <span className="ml-2 text-2xl font-semibold text-primary dark:font-normal">
            {formatCurrencyFromCents(discountedUnitPrice, currency)}
          </span>
        ) : null}
        {hasDiscount ? (
          <div className="mt-1 text-base font-semibold text-primary dark:font-normal">
            You save{" "}
            {formatCurrencyFromCents(unitPrice - discountedUnitPrice, currency)}{" "}
            per seat!
          </div>
        ) : null}
      </div>
    </div>
  );
};
