export type DiscountType = "none" | "organization" | "volume" | "promo";

export const VOLUME_DISCOUNT_TIERS = [
  { minQuantity: 25, discountPercentage: 20 },
  { minQuantity: 10, discountPercentage: 15 },
  { minQuantity: 5, discountPercentage: 10 },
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
  organizationDiscount: number = 0,
  promoCodeDiscount: number = 0,
): {
  discountPercentage: number;
  discountType: DiscountType;
} {
  const volumeDiscount = getVolumeDiscount(quantity) || 0;

  // Find the maximum discount
  const maxDiscount = Math.max(
    organizationDiscount,
    volumeDiscount,
    promoCodeDiscount,
  );

  // Determine which discount type is being applied
  let type: DiscountType = "none";

  if (maxDiscount > 0) {
    if (promoCodeDiscount === maxDiscount) {
      type = "promo";
    } else if (organizationDiscount === maxDiscount) {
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

export const getDiscountLabel = (type: DiscountType, percentage: number) => {
  if (!percentage || percentage === 0 || !type || type === "none") {
    return "Discount";
  }

  switch (type) {
    case "organization":
      return "Organization Discount";
    case "volume":
      return "Volume Discount";
    case "promo":
      return "Promo Code";
    default:
      return "Discount";
  }
};
