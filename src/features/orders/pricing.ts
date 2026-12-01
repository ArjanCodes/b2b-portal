import {
  type DiscountType,
  getEffectiveDiscountWithPromo,
} from "@/features/billing/discount";
import { calculateTax, type TaxCalculation } from "@/features/orders/core";

export type OrderPricing = {
  quantity: number;
  unitPrice: number;
  discountedUnitPrice: number;
  lineItem: number;
  discount: { type: DiscountType; pct: number; amount: number };
  tax: { type: TaxCalculation["tax"]["type"]; pct: number; amount: number };
  subtotal: number;
  total: number;
};

export type OrderPricingInput = {
  unitPriceCents: number;
  quantity: number;
  country: string | null | undefined;
  vatIds: string[];
  orgDiscountPct: number;
  promoDiscountPct: number;
};

/** All amounts are integer cents. */
export function buildOrderPricing(input: OrderPricingInput): OrderPricing {
  const {
    unitPriceCents,
    quantity,
    country,
    vatIds,
    orgDiscountPct,
    promoDiscountPct,
  } = input;

  const { discountPercentage, discountType } = getEffectiveDiscountWithPromo(
    quantity,
    orgDiscountPct,
    promoDiscountPct,
  );

  const lineItem = unitPriceCents * quantity;
  const discountAmount = Math.round((lineItem * discountPercentage) / 100);
  const subtotal = lineItem - discountAmount;
  const { tax } = calculateTax({ country: country ?? "NL", vatIds }, subtotal);

  return {
    quantity,
    unitPrice: unitPriceCents,
    discountedUnitPrice: Math.round(
      unitPriceCents * (1 - discountPercentage / 100),
    ),
    lineItem,
    discount: {
      type: discountType,
      pct: discountPercentage,
      amount: discountAmount,
    },
    tax: {
      type: tax.type,
      pct: tax.pct,
      amount: tax.amount,
    },
    subtotal,
    total: subtotal + tax.amount,
  };
}

export type PromoCodeStatus = "idle" | "validating" | "valid" | "invalid";

export function submittablePromoCode(
  status: PromoCodeStatus,
  code: string | undefined,
): string | undefined {
  return status === "valid" ? code : undefined;
}

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.min(100, Math.max(1, Math.round(value)));
}
