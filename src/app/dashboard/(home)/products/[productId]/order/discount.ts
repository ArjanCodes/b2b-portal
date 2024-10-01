// - <5 seats: no discount
// - 5-9 seats: 10% discount
// - 10-24 seats: 15% discount
// - 25-49 seats: 20% discount
// - 50+ seats: 25% discount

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
