import { atom } from "jotai";
import {
  type DiscountType,
  getEffectiveDiscountWithPromo,
} from "@/features/billing/discount";
import { euCountries } from "@/lib/helpers/country";

export type TaxType = "exclusive" | "reverse-charge" | "zero-rated";
export type PromoCodeStatus = "idle" | "validating" | "valid" | "invalid";
export type OrderFormStatus = "idle" | "submitting" | "error";

interface PriceBreakdown {
  lineItemAmount: number;
  subtotal: number;
  tax: {
    amount: number;
    percentage: number;
    type: TaxType;
  };
  total: number;
  discount: {
    amount: number;
    percentage: number;
    type: DiscountType;
  };
}

export const quantityAtom = atom<number>(2);
export const promoCodeDiscountAtom = atom<{
  status: PromoCodeStatus;
  discountPercentage: number;
  errorMessage?: string;
}>({
  status: "idle",
  discountPercentage: 0,
});

export const organizationDiscountAtom = atom<number>(0);
export const unitPriceAtom = atom<number>(0);
export const countryAtom = atom<string>("NL");
export const orderFormStatusAtom = atom<OrderFormStatus>("idle");

export const taxInfoAtom = atom((get) => {
  const country = get(countryAtom);
  if (country === "NL") {
    return {
      percentage: 21,
      type: "exclusive" as TaxType,
    };
  } else if (euCountries.includes(country)) {
    return {
      percentage: 0,
      type: "reverse-charge" as TaxType,
    };
  } else {
    return {
      percentage: 0,
      type: "zero-rated" as TaxType,
    };
  }
});

export const discountInfoAtom = atom((get) => {
  const quantity = get(quantityAtom);
  const organizationDiscount = get(organizationDiscountAtom);
  const promoCodeDiscount = get(promoCodeDiscountAtom);
  const unitPrice = get(unitPriceAtom);

  const { discountPercentage, discountType } = getEffectiveDiscountWithPromo(
    quantity,
    organizationDiscount,
    promoCodeDiscount.discountPercentage,
  );

  const discountedUnitPrice = unitPrice * (1 - discountPercentage / 100);

  return {
    discountPercentage,
    discountType,
    discountedUnitPrice,
  };
});

export const priceBreakdownAtom = atom((get) => {
  const quantity = get(quantityAtom);
  const unitPrice = get(unitPriceAtom);
  const { discountPercentage, discountType } = get(discountInfoAtom);
  const taxInfo = get(taxInfoAtom);

  if (taxInfo.type === "exclusive") {
    const lineItemAmount = (unitPrice * quantity) / 100;
    const discountAmount = (lineItemAmount * discountPercentage) / 100;
    const subtotal = lineItemAmount - discountAmount;
    const taxAmount = subtotal * (taxInfo.percentage / 100);

    const total = subtotal + taxAmount;

    return {
      lineItemAmount: lineItemAmount || 0,
      subtotal: subtotal || 0,
      tax: {
        amount: taxAmount || 0,
        percentage: taxInfo.percentage,
        type: taxInfo.type,
      },
      total,
      discount: {
        amount: discountAmount || 0,
        percentage: discountPercentage,
        type: discountType,
      },
    };
  }

  const total = ((unitPrice * quantity) / 100) * (1 - discountPercentage / 100);
  const subtotal = total / (1 + taxInfo.percentage / 100);
  const taxAmount = total - subtotal;
  const unitPriceExcludingTax = unitPrice / 100 - taxAmount / quantity;
  const discountAmount = unitPriceExcludingTax * quantity - subtotal;
  const lineItemAmount = unitPriceExcludingTax * quantity;

  return {
    lineItemAmount: lineItemAmount || 0,
    subtotal: subtotal || 0,
    tax: {
      amount: taxAmount || 0,
      percentage: taxInfo.percentage,
      type: taxInfo.type,
    },
    total,
    discount: {
      amount: discountAmount || 0,
      percentage: discountPercentage,
      type: discountType,
    },
  } as PriceBreakdown;
});
