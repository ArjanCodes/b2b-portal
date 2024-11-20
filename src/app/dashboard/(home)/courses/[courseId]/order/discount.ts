// Get discount based on quantity
export function getDiscount(quantity: number): number | null {
  if (quantity < 5) {
    return 0;
  } else if (quantity < 10) {
    return 10;
  } else if (quantity < 25) {
    return 15;
  } else if (quantity < 50) {
    return 20;
  } else {
    return 25;
  }
}

// TODO: Remove hard-coded coupon codes and make them environment variables
// Map of discount to coupon code
export const DISCOUNT_TO_COUPON = {
  10: "JFa74rQb",
  15: "YtYHSIIl",
  20: "bonetpQY",
  25: "cKLnV6Vh",
};
