import { Currency } from "@prisma/client";

export function currencyForCountry(
  country: string | null | undefined,
): Currency {
  return country?.trim().toUpperCase() === "US" ? Currency.usd : Currency.eur;
}
