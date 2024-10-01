export function getDiscount(quantity: number): number | null {
  if (quantity < 5) {
    return 0;
  } else if (quantity < 10) {
    return 0.1;
  } else if (quantity < 25) {
    return 0.15;
  } else if (quantity < 50) {
    return 0.2;
  } else {
    return 0.25;
  }
}

export const DISCOUNT_TO_COUPON = {};
