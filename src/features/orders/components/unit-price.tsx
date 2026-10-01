"use client";

import { config } from "@/config";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

export const UnitPrice = () => {
  const { pricing } = useOrderForm();
  const { unitPrice, discountedUnitPrice } = pricing;

  const hasDiscount = discountedUnitPrice !== unitPrice;

  return (
    <div>
      <span className="mb-1 block text-sm font-semibold text-muted-foreground">
        Price per seat
      </span>
      <span className={cn("text-2xl", hasDiscount ? "line-through" : "")}>
        {formatCurrencyFromCents(unitPrice, config.stripe.baseCurrency)}
      </span>
      {hasDiscount ? (
        <span className="ml-2 text-2xl font-semibold text-primary dark:font-normal">
          {formatCurrencyFromCents(
            discountedUnitPrice,
            config.stripe.baseCurrency,
          )}
        </span>
      ) : null}
      {hasDiscount ? (
        <div className="mt-1 text-base font-semibold text-primary dark:font-normal">
          You save{" "}
          {formatCurrencyFromCents(
            unitPrice - discountedUnitPrice,
            config.stripe.baseCurrency,
          )}{" "}
          per seat!
        </div>
      ) : null}
    </div>
  );
};
