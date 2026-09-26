export function ellipsis(str: string, maxLength = 20): string {
  return str.length > maxLength ? `${str.substring(0, maxLength - 3)}...` : str;
}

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

export const initials = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
};
