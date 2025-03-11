// Get discount based on quantity
export function getDiscount(quantity: number): number | null {
  if (quantity < 5) {
    return 0;
  } else if (quantity < 10) {
    return 10;
  } else if (quantity < 25) {
    return 15;
  } else {
    return 20;
  }
}
