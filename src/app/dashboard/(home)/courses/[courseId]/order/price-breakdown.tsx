"use client";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { getDiscountLabel } from "@/lib/discount";
import { formatPrice } from "@/lib/string";
import { useAtomValue } from "jotai";
import { useParams } from "next/navigation";
import { priceBreakdownAtom, quantityAtom } from "./atoms";

type Props = {
  productName: string;
};

export const PriceBreakdown = (props: Props) => {
  const { productName } = props;
  const params = useParams();
  const quantity = useAtomValue(quantityAtom);
  const { subtotalBeforeDiscount, subtotal, tax, total, discount } =
    useAtomValue(priceBreakdownAtom);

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
        <span className="text-muted-foreground">
          {productName} x {quantity}
        </span>
        <span>
          {formatPrice(subtotalBeforeDiscount, config.stripe.baseCurrency)}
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
          -{formatPrice(discount.amount || 0, config.stripe.baseCurrency)}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span>{formatPrice(subtotal || 0, config.stripe.baseCurrency)}</span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax</span>
        <span>
          {formatPrice((tax?.amount || 0) / 100, config.stripe.baseCurrency)}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        <span>{formatPrice(total || 0, config.stripe.baseCurrency)}</span>
      </li>
    </ul>
  );
};
