import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/string";
import { useParams } from "next/navigation";

type Props = {
  isPending: boolean;
  subtotal: number;
  tax: number;
  discount: number;
  discountPercentage: number;
  discountType?: "none" | "organization" | "volume" | "promo";
  total: number;
  currency: string;
};

const getDiscountLabel = (
  type: "none" | "organization" | "volume" | "promo" | undefined,
  percentage: number,
) => {
  if (!percentage || percentage === 0 || !type || type === "none") {
    return "Discount";
  }

  switch (type) {
    case "organization":
      return "Organization Discount";
    case "volume":
      return "Volume Discount";
    case "promo":
      return "Promo Code";
    default:
      return "Discount";
  }
};

export const PriceBreakdown = (props: Props) => {
  const {
    isPending,
    subtotal,
    tax,
    discount,
    discountPercentage,
    discountType,
    total,
    currency,
  } = props;
  const params = useParams();
  return (
    <ul
      className="grid gap-3 text-sm"
      id={
        params.courseId === "66951fb942a33dd06c85e346"
          ? "order-step6"
          : `purchase_${params.courseId}`
      }
    >
      <li className="font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>{formatPrice(subtotal || 0, currency)}</span>
        )}
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>{formatPrice((tax || 0) / 100, currency)}</span>
        )}
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {getDiscountLabel(discountType, discountPercentage)}{" "}
          {discountPercentage && discountPercentage > 0
            ? `(${discountPercentage}%)`
            : ""}
        </span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>-{formatPrice(discount || 0, currency)}</span>
        )}
      </li>
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>{formatPrice(total || 0, currency)}</span>
        )}
      </li>
    </ul>
  );
};
