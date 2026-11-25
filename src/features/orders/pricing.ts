import {
  type DiscountType,
  getEffectiveDiscountWithPromo,
} from "@/features/billing/discount";
import { calculateTax, type TaxCalculation } from "@/features/orders/core";

export type OrderPricing = {
  quantity: number; // the quantity the math below was computed with
  unitPrice: number; // cents
  discountedUnitPrice: number; // cents
  lineItem: number; // cents, unitPrice * quantity
  discount: { type: DiscountType; pct: number; amount: number };
  tax: { type: TaxCalculation["tax"]["type"]; pct: number; amount: number };
  subtotal: number; // cents, after discount, before tax
  total: number; // cents
};

export type OrderPricingInput = {
  unitPriceCents: number;
  quantity: number;
  country: string | null | undefined;
  orgDiscountPct: number;
  promoDiscountPct: number;
};

/**
 * Single source of truth for the order-page price preview, shared by the
 * server page and the client. All amounts are integer cents. Stripe's invoice
 * (automatic tax + coupon) stays the final authority; this mirrors the same
 * rules (winning discount, then VAT on the discounted subtotal) so the preview
 * cannot diverge from what gets billed.
 */
export function buildOrderPricing(input: OrderPricingInput): OrderPricing {
  const {
    unitPriceCents,
    quantity,
    country,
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
  const { tax } = calculateTax(country ?? "NL", subtotal);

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

/** Clamps a raw quantity input to the orderable range of 1-100 whole seats. */
export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.min(100, Math.max(1, Math.round(value)));
}
