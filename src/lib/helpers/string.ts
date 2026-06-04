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

  return formatter.format(amount);
};

/**
 * Formats a Stripe amount (in minor units / cents) as a localized currency
 * string. Locale defaults to en-US; pass a locale to override (e.g. Teams
 * notifications use nl-NL).
 */
export const formatCurrencyFromCents = (
  amount: number,
  currency: string,
  locale: string = "en-US",
): string => {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency,
  }).format(amount / 100);
};

/**
 * Formats a minor-unit (cents) amount as a plain euro string, e.g. "€10.00".
 * Note: hardcodes the euro symbol regardless of the actual currency and does
 * not apply locale grouping — preserved as-is from the billing history table.
 */
export const formatEuroAmountFromCents = (amount: number): string => {
  return `€${(amount / 100).toFixed(2)}`;
};
