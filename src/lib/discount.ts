export type DiscountType = "none" | "organization" | "volume" | "promo";

export const VOLUME_DISCOUNT_TIERS = [
  { minQuantity: 25, discountPercentage: 20 },
  { minQuantity: 10, discountPercentage: 15 },
  { minQuantity: 5, discountPercentage: 10 },
  { minQuantity: 0, discountPercentage: 0 },
] as const;

export function getVolumeDiscount(quantity: number): number | null {
  if (quantity < 0) {
    return null;
  }

  // Find the first tier where quantity meets the minimum requirement
  const tier = VOLUME_DISCOUNT_TIERS.find(
    (tier) => quantity >= tier.minQuantity,
  );

  return tier ? tier.discountPercentage : 0;
}

export function getEffectiveDiscountWithPromo(
  quantity: number,
  organizationDiscountPercentage: number | null | undefined,
  promoCodeDiscount: number | null | undefined,
): {
  discountPercentage: number;
  discountType: DiscountType;
} {
  const orgDiscount = organizationDiscountPercentage || 0;
  const volumeDiscount = getVolumeDiscount(quantity) || 0;
  const promoDiscount = promoCodeDiscount || 0;

  // Find the maximum discount
  const maxDiscount = Math.max(orgDiscount, volumeDiscount, promoDiscount);

  // Determine which discount type is being applied
  let type: DiscountType = "none";

  if (maxDiscount > 0) {
    if (promoDiscount === maxDiscount) {
      type = "promo";
    } else if (orgDiscount === maxDiscount) {
      type = "organization";
    } else if (volumeDiscount === maxDiscount) {
      type = "volume";
    }
  }

  return {
    discountPercentage: maxDiscount,
    discountType: type,
  };
}
