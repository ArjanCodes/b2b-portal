"use client";

import { useParams } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { getDiscountLabel } from "@/features/billing/discount";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";
import type { OrderPricing } from "@/features/orders/pricing";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  productName: string;
};

/**
 * Zero VAT has two distinct causes and the customer has to be able to tell them
 * apart: an EU business buying cross-border is reverse-charged (it accounts for
 * the VAT itself, which the invoice must state), while a buyer outside the EU
 * is simply zero-rated.
 */
function getTaxLabel(tax: OrderPricing["tax"]): string {
  // No default case: a new tax type has to name its own label here rather than
  // inherit a generic one that hides the distinction above.
  switch (tax.type) {
    case "reverse-charge":
      return "Reverse charge (VAT 0%)";
    case "zero-rated":
      return "Zero-rated (VAT 0%)";
    case "exclusive":
      return `Tax (${tax.pct}%)`;
  }
}

export const PriceBreakdown = (props: Props) => {
  const { productName } = props;
  const params = useParams();
  const { pricing } = useOrderForm();

  const { quantity, lineItem, discount, tax, subtotal, total } = pricing;

  return (
    <ul
      className="grid gap-3 text-sm"
      id={orderStepId(String(params.courseId), 6, "breakdown")}
    >
      <li className="font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {productName}, {quantity} seat{quantity === 1 ? "" : "s"}{" "}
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
        <span className="text-muted-foreground">{getTaxLabel(tax)}</span>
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
