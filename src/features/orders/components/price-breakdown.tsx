"use client";
import { useAtomValue } from "jotai";
import { useParams } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { getDiscountLabel } from "@/features/billing/discount";
import { priceBreakdownAtom, quantityAtom } from "@/features/orders/atoms";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  productName: string;
};

export const PriceBreakdown = (props: Props) => {
  const { productName } = props;
  const params = useParams();
  const quantity = useAtomValue(quantityAtom);
  const { lineItemAmount, subtotal, tax, total, discount } =
    useAtomValue(priceBreakdownAtom);

  return (
    <ul
      className="grid gap-3 text-sm"
      id={
        params.courseId === config.onboarding.courseId
          ? "order-step6"
          : `purchase_${params.courseId}`
      }
    >
      <li className="font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {productName} x {quantity}{" "}
          {tax.type === "exclusive" ? "(excl. tax)" : ""}
        </span>
        <span>
          {formatCurrencyFromCents(
            lineItemAmount * 100,
            config.stripe.baseCurrency,
          )}
        </span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {getDiscountLabel(discount.type, discount.percentage)}{" "}
          {discount.percentage && discount.percentage > 0
            ? `(${discount.percentage}%)`
            : ""}
        </span>
        <span>
          -
          {formatCurrencyFromCents(
            discount.amount * 100,
            config.stripe.baseCurrency,
          )}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span>
          {formatCurrencyFromCents(subtotal * 100, config.stripe.baseCurrency)}
        </span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax ({tax.percentage}%)</span>
        <span>
          {formatCurrencyFromCents(
            tax.amount * 100,
            config.stripe.baseCurrency,
          )}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        <span>
          {formatCurrencyFromCents(total * 100, config.stripe.baseCurrency)}
        </span>
      </li>
    </ul>
  );
};
