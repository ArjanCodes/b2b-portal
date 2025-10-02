/**
 * Discount tier configuration
 * Each tier defines a minimum quantity and the discount percentage applied
 */
export const DISCOUNT_TIERS = [
  { minQuantity: 25, discountPercentage: 20 },
  { minQuantity: 10, discountPercentage: 15 },
  { minQuantity: 5, discountPercentage: 10 },
  { minQuantity: 0, discountPercentage: 0 },
] as const;

/**
 * Minimum quantity required to qualify for any discount
 */
export const MIN_DISCOUNT_QUANTITY = 5;

/**
 * Get discount percentage based on quantity ordered
 * Tiers are evaluated from highest to lowest quantity
 *
 * @param quantity - The number of items being ordered
 * @returns The discount percentage (0-100) or null if quantity is invalid
 *
 * @example
 * getDiscount(2)  // returns 0
 * getDiscount(5)  // returns 10
 * getDiscount(10) // returns 15
 * getDiscount(25) // returns 20
 */
export function getDiscount(quantity: number): number | null {
  if (quantity < 0) {
    return null;
  }

  // Find the first tier where quantity meets the minimum requirement
  const tier = DISCOUNT_TIERS.find((tier) => quantity >= tier.minQuantity);

  return tier ? tier.discountPercentage : 0;
}

/**
 * Get the effective discount percentage by taking the maximum of
 * bulk discount and custom organization discount
 *
 * @param quantity - The number of items being ordered
 * @param organizationDiscountPercentage - Custom discount percentage for the organization (optional)
 * @returns The highest applicable discount percentage (0-100)
 *
 * @example
 * getEffectiveDiscount(3, 15)  // returns 15 (custom discount is higher)
 * getEffectiveDiscount(10, 5)  // returns 15 (bulk discount is higher)
 * getEffectiveDiscount(25, 18) // returns 20 (bulk discount is higher)
 * getEffectiveDiscount(2, null) // returns 0 (no discounts apply)
 */
export function getEffectiveDiscount(
  quantity: number,
  organizationDiscountPercentage?: number | null,
): number {
  const bulkDiscount = getDiscount(quantity) || 0;
  const customDiscount = organizationDiscountPercentage || 0;

  return Math.max(bulkDiscount, customDiscount);
}

/**
 * Get the effective discount percentage considering organization, volume, and promo code discounts
 * Returns the highest discount and its type
 *
 * @param quantity - The number of items being ordered
 * @param organizationDiscountPercentage - Custom discount percentage for the organization
 * @param promoCodeDiscount - Discount percentage from promo code (if valid)
 * @returns Object with discountPercentage and discountType
 */
export function getEffectiveDiscountWithPromo(
  quantity: number,
  organizationDiscountPercentage: number | null | undefined,
  promoCodeDiscount: number | null | undefined,
): {
  discountPercentage: number;
  discountType: "none" | "organization" | "volume" | "promo";
} {
  const orgDiscount = organizationDiscountPercentage || 0;
  const volumeDiscount = getDiscount(quantity) || 0;
  const promoDiscount = promoCodeDiscount || 0;

  // Find the maximum discount
  const maxDiscount = Math.max(orgDiscount, volumeDiscount, promoDiscount);

  // Determine which discount type is being applied
  let type: "none" | "organization" | "volume" | "promo" = "none";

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
