"use client";

import { useParams } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { getDiscountLabel } from "@/features/billing/discount";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";
import type { OrderPricing } from "@/features/orders/pricing";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  productName: string;
};

const TAX_LABEL_FORMATTERS: Record<
  OrderPricing["tax"]["type"],
  (tax: OrderPricing["tax"]) => string
> = {
  "reverse-charge": () => "Reverse charge (VAT 0%)",
  "zero-rated": () => "Zero-rated (VAT 0%)",
  exclusive: (tax) => `Tax (${tax.pct}%)`,
};

export function getTaxLabel(tax: OrderPricing["tax"]): string {
  return TAX_LABEL_FORMATTERS[tax.type](tax);
}

export const PriceBreakdown = (props: Props) => {
  const { productName } = props;
  const params = useParams();
  const { pricing, currency } = useOrderForm();

  const { quantity, lineItem, discount, tax, subtotal, total } = pricing;

  return (
    <ul
      className="grid max-w-160 gap-3 text-sm"
      id={orderStepId(String(params.courseId), 6, "breakdown")}
    >
      <li className="text-base font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {productName}, {quantity} seat{quantity === 1 ? "" : "s"}{" "}
          {tax.type === "exclusive" ? "(excl. tax)" : ""}
        </span>
        <span>{formatCurrencyFromCents(lineItem, currency)}</span>
      </li>
      {discount.amount > 0 ? (
        <li className="flex items-center justify-between">
          <span className="text-muted-foreground">
            {getDiscountLabel(discount.type, discount.pct)}{" "}
            {discount.pct > 0 ? `(${discount.pct}%)` : ""}
          </span>
          <span>-{formatCurrencyFromCents(discount.amount, currency)}</span>
        </li>
      ) : null}
      <li aria-hidden="true">
        <Separator />
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span>{formatCurrencyFromCents(subtotal, currency)}</span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">{getTaxLabel(tax)}</span>
        <span>{formatCurrencyFromCents(tax.amount, currency)}</span>
      </li>
      <li aria-hidden="true">
        <Separator />
      </li>
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        <span>{formatCurrencyFromCents(total, currency)}</span>
      </li>
    </ul>
  );
};
