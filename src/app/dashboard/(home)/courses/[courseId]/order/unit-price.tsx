import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/string";
import { cn } from "@/lib/utils";

type Props = {
  isPending: boolean;
  unitPrice: number;
  discountedUnitPrice: number;
  currency: string;
};

export const UnitPrice = (props: Props) => {
  const { isPending, unitPrice, discountedUnitPrice, currency } = props;

  return isPending ? (
    <div>
      <div className="flex items-center gap-2 text-base text-muted-foreground">
        <span>Unit Price:</span> <Skeleton className="h-5 w-16" />{" "}
        <Skeleton className="h-5 w-16" />
      </div>

      <div className="mt-2">
        <Skeleton className="h-5 w-96" />
      </div>
    </div>
  ) : (
    <div className="text-base text-muted-foreground">
      <span>Unit Price:</span>{" "}
      <span
        className={cn(
          "text-base",
          discountedUnitPrice && discountedUnitPrice !== unitPrice
            ? "line-through"
            : "",
        )}
      >
        {formatPrice(unitPrice / 100, currency)}
      </span>
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <span className="ml-2 text-primary">
          {formatPrice(discountedUnitPrice / 100, currency)}
        </span>
      ) : null}
      {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
        <div className="mt-2 text-sm text-primary">
          You save{" "}
          {formatPrice((unitPrice - discountedUnitPrice) / 100, currency)} per
          unit!
        </div>
      ) : null}
    </div>
  );
};
