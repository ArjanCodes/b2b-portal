"use client";

import { countries } from "country-data-list";
import { useMemo } from "react";

export interface Country {
  alpha2: string;
  alpha3: string;
  countryCallingCodes: string[];
  currencies: string[];
  emoji?: string;
  ioc: string;
  languages: string[];
  name: string;
  status: string;
}

export function useCountries(): Country[] {
  return useMemo(
    () =>
      countries.all
        .filter(
          (country: Country) =>
            country.emoji &&
            country.status !== "deleted" &&
            country.ioc !== "PRK",
        )
        .map((country: Country) => ({
          alpha2: country.alpha2,
          alpha3: country.alpha3,
          name: country.name,
          emoji: country.emoji,
          countryCallingCodes: country.countryCallingCodes,
          currencies: country.currencies,
          ioc: country.ioc,
          languages: country.languages,
          status: country.status,
        })),
    [],
  );
}
