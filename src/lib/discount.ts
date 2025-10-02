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
