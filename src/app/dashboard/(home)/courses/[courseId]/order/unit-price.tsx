"use client";
import { config } from "@/config";
import { formatPrice } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";
import { useAtomValue } from "jotai";
import { discountInfoAtom, unitPriceAtom } from "@/features/orders/atoms";

export const UnitPrice = () => {
  const unitPrice = useAtomValue(unitPriceAtom);
  const discountInfo = useAtomValue(discountInfoAtom);

  const discountedUnitPrice = discountInfo
    ? Math.round(unitPrice * (1 - discountInfo.discountPercentage / 100))
    : undefined;

  return (
    <div>
      <span className="mb-1 block text-sm font-semibold text-muted-foreground">
        Unit Price
      </span>
      <span
        className={cn(
          "text-2xl",
          discountedUnitPrice && discountedUnitPrice !== unitPrice
            ? "line-through"
            : "",
        )}
      >
        {formatPrice(unitPrice / 100, config.stripe.baseCurrency)}
      </span>
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <span className="ml-2 text-2xl font-semibold text-primary dark:font-normal">
          {formatPrice(discountedUnitPrice / 100, config.stripe.baseCurrency)}
        </span>
      ) : null}
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <div className="mt-1 text-base font-semibold text-primary dark:font-normal">
          You save{" "}
          {formatPrice(
            (unitPrice - discountedUnitPrice) / 100,
            config.stripe.baseCurrency,
          )}{" "}
          per unit!
        </div>
      ) : null}
    </div>
  );
};
