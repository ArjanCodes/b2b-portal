export function ellipsis(str: string, maxLength = 20): string {
  return str.length > maxLength ? str.substring(0, maxLength - 3) + "..." : str;
}

export const formatPrice = (amount: number, currency: string): string => {
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const formattedPrice = formatter.format(amount);

  return formattedPrice;
};
