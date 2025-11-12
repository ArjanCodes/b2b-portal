import { euCountries } from "@/lib/country";
import { DiscountType, getEffectiveDiscountWithPromo } from "@/lib/discount";
import { atom } from "jotai";

export type TaxType = "exclusive" | "reverse-charge" | "zero-rated";
export type PromoCodeStatus = "idle" | "validating" | "valid" | "invalid";
export type OrderFormStatus = "idle" | "submitting" | "error";

interface PriceBreakdown {
  subtotalBeforeDiscount: number;
  subtotal: number;
  tax: {
    amount: number;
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
      rate: 0.21,
      type: "exclusive" as TaxType,
    };
  } else if (euCountries.includes(country)) {
    return {
      rate: 0,
      type: "reverse-charge" as TaxType,
    };
  } else {
    return {
      rate: 0,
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

  const discountedAmount = Math.round(
    unitPrice * quantity * (1 - discountPercentage / 100),
  );

  const taxInfo = get(taxInfoAtom);

  const discountAmount = (unitPrice * quantity * discountPercentage) / 10000;
  const subtotal = (unitPrice * quantity) / 100 - discountAmount;
  const total = (discountAmount * (1 + taxInfo.rate)) / 100;

  return {
    subtotalBeforeDiscount: (unitPrice * quantity) / 100,
    subtotal,
    tax: {
      amount: discountedAmount * taxInfo.rate,
      type: taxInfo.type,
    },
    total,
    discount: {
      amount: discountAmount,
      percentage: discountPercentage,
      type: discountType,
    },
  } as PriceBreakdown;
});
