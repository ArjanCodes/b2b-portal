"use client";

import { useParams } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { getDiscountLabel } from "@/features/billing/discount";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";
import { clampQuantity } from "@/features/orders/pricing";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  productName: string;
};

export const PriceBreakdown = (props: Props) => {
  const { productName } = props;
  const params = useParams();
  const { form, pricing } = useOrderForm();

  const quantity = clampQuantity(Number(form.watch("quantity")));
  const { lineItem, discount, tax, subtotal, total } = pricing;

  return (
    <ul
      className="grid gap-3 text-sm"
      id={orderStepId(String(params.courseId), 6, "breakdown")}
    >
      <li className="font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {productName} x {quantity}{" "}
          {tax.type === "exclusive" ? "(excl. tax)" : ""}
        </span>
        <span>
          {formatCurrencyFromCents(lineItem, config.stripe.baseCurrency)}
        </span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {getDiscountLabel(discount.type, discount.pct)}{" "}
          {discount.pct > 0 ? `(${discount.pct}%)` : ""}
        </span>
        <span>
          -
          {formatCurrencyFromCents(discount.amount, config.stripe.baseCurrency)}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span>
          {formatCurrencyFromCents(subtotal, config.stripe.baseCurrency)}
        </span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax ({tax.pct}%)</span>
        <span>
          {formatCurrencyFromCents(tax.amount, config.stripe.baseCurrency)}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        <span>
          {formatCurrencyFromCents(total, config.stripe.baseCurrency)}
        </span>
      </li>
    </ul>
  );
};
