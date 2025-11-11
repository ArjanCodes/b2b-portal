import { formatPrice } from "@/lib/string";
import { cn } from "@/lib/utils";

type Props = {
  unitPrice: number;
  discountedUnitPrice: number;
  currency: string;
};

export const UnitPrice = (props: Props) => {
  const { unitPrice, discountedUnitPrice, currency } = props;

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
        {formatPrice(unitPrice / 100, currency)}
      </span>
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <span className="ml-2 text-2xl font-semibold text-primary dark:font-normal">
          {formatPrice(discountedUnitPrice / 100, currency)}
        </span>
      ) : null}
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <div className="mt-1 text-base font-semibold text-primary dark:font-normal">
          You save{" "}
          {formatPrice((unitPrice - discountedUnitPrice) / 100, currency)} per
          unit!
        </div>
      ) : null}
    </div>
  );
};
