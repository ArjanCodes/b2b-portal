import type Stripe from "stripe";
import type { CustomerRecord } from "./customers";
import { taxIdsFor } from "./customers";
import type { StripeStore } from "./store";

/**
 * Stripe Tax for the one kind of sale the portal makes: an electronically
 * supplied service, sold by a seller with its head office in the EU, on an
 * invoice or quote with `automatic_tax[enabled]=true`. The rules and the
 * default settings are written down in `docs/stripe-tax-fake.md`.
 */

const EU_STANDARD_VAT_PCT = {
  AT: 20,
  BE: 21,
  BG: 20,
  CY: 19,
  CZ: 21,
  DE: 19,
  DK: 25,
  EE: 24,
  ES: 21,
  FI: 25.5,
  FR: 20,
  GR: 24,
  HR: 25,
  HU: 27,
  IE: 23,
  IT: 22,
  LT: 21,
  LU: 17,
  LV: 21,
  MT: 18,
  NL: 21,
  PL: 23,
  PT: 23,
  RO: 21,
  SE: 25,
  SI: 22,
  SK: 23,
} as const;

export type EuCountry = keyof typeof EU_STANDARD_VAT_PCT;

export function isEuCountry(country: string): country is EuCountry {
  return country in EU_STANDARD_VAT_PCT;
}

/** The subset of a Tax Registration's `country_options` the rules read. */
export type TaxRegistration =
  | { country: EuCountry; type: "standard"; smallSeller?: boolean }
  | { country: EuCountry; type: "oss_union" };

export type TaxBehavior = "exclusive" | "inclusive";

export interface TaxSettings {
  headOffice: EuCountry;
  registrations: TaxRegistration[];
  /** The account default, which applies because the portal's prices leave `tax_behavior` unspecified. */
  defaultTaxBehavior: TaxBehavior | "inferred_by_currency";
}

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  headOffice: "NL",
  registrations: [
    { country: "NL", type: "standard" },
    { country: "NL", type: "oss_union" },
  ],
  defaultTaxBehavior: "exclusive",
};

export type TaxabilityReason = Stripe.Invoice.TotalTax.TaxabilityReason;

export interface TaxLine {
  amount: number;
  tax_behavior: TaxBehavior;
  taxability_reason: TaxabilityReason;
  taxable_amount: number;
  type: "tax_rate_details";
  tax_rate_details: { tax_rate: string };
}

export type AutomaticTaxStatus = Stripe.Invoice.AutomaticTax.Status;

export interface TaxResult {
  status: AutomaticTaxStatus | null;
  /** One list per amount passed in, in the same order. */
  lineTaxes: TaxLine[][];
  totalTaxes: TaxLine[];
  /** Tax added on top of the amounts. */
  exclusiveTax: number;
  /** Tax already inside the amounts. */
  inclusiveTax: number;
}

type Rule = { reason: TaxabilityReason; pct: number; jurisdiction: string };

function ruleFor(
  settings: TaxSettings,
  country: string,
  hasCrossBorderVatId: boolean,
): Rule {
  const registered = (type: TaxRegistration["type"], at: string) =>
    settings.registrations.some(
      (registration) =>
        registration.type === type && registration.country === at,
    );
  const notCollecting: Rule = {
    reason: "not_collecting",
    pct: 0,
    jurisdiction: country,
  };

  if (!isEuCountry(country)) {
    return notCollecting;
  }

  const standardRated = (at: EuCountry): Rule => ({
    reason: "standard_rated",
    pct: EU_STANDARD_VAT_PCT[at],
    jurisdiction: at,
  });

  if (country === settings.headOffice) {
    return registered("standard", country)
      ? standardRated(country)
      : notCollecting;
  }

  const hasEuRegistration = settings.registrations.length > 0;
  if (hasCrossBorderVatId && hasEuRegistration) {
    return { reason: "reverse_charge", pct: 0, jurisdiction: country };
  }

  if (
    registered("standard", country) ||
    registered("oss_union", settings.headOffice)
  ) {
    return standardRated(country);
  }

  const smallSeller = settings.registrations.some(
    (registration) =>
      registration.type === "standard" &&
      registration.country === settings.headOffice &&
      registration.smallSeller,
  );

  return smallSeller ? standardRated(settings.headOffice) : notCollecting;
}

const EU_VAT_FORMAT = /^([A-Z]{2})[0-9A-Z]{2,12}$/;

/**
 * Stripe Tax reverse charges on the format alone, whatever VIES says, and only
 * across borders: a VAT ID from the seller's own country is a B2C sale.
 * Greece uses the prefix EL.
 */
function isCrossBorderVatId(value: string, headOffice: EuCountry): boolean {
  const prefix = EU_VAT_FORMAT.exec(value.replace(/[\s.-]/g, ""))?.[1];
  if (!prefix) {
    return false;
  }
  const country = prefix === "EL" ? "GR" : prefix;
  return isEuCountry(country) && country !== headOffice;
}

function behaviorFor(
  setting: TaxSettings["defaultTaxBehavior"],
  currency: string,
): TaxBehavior {
  if (setting !== "inferred_by_currency") {
    return setting;
  }
  return currency === "usd" || currency === "cad" ? "exclusive" : "inclusive";
}

function taxFor(
  amount: number,
  pct: number,
  behavior: TaxBehavior,
): { tax: number; taxable: number } {
  if (behavior === "exclusive") {
    return { tax: Math.round((amount * pct) / 100), taxable: amount };
  }
  const tax = Math.round(amount - (amount * 100) / (100 + pct));
  return { tax, taxable: amount - tax };
}

/**
 * Splits a discount over lines in proportion to their amounts, the last line
 * taking the rounding remainder, so each line is taxed on what it really costs.
 */
export function allocateDiscount(
  amounts: number[],
  discount: number,
): number[] {
  const subtotal = amounts.reduce((sum, amount) => sum + amount, 0);
  let left = discount;

  return amounts.map((amount, index) => {
    const share =
      index === amounts.length - 1 || subtotal === 0
        ? left
        : Math.round((discount * amount) / subtotal);
    left -= share;
    return amount - share;
  });
}

function sumTaxes(lineTaxes: TaxLine[][]): TaxLine[] {
  const totals = new Map<string, TaxLine>();

  for (const tax of lineTaxes.flat()) {
    const key = `${tax.tax_rate_details.tax_rate}:${tax.taxability_reason}`;
    const total = totals.get(key);
    totals.set(
      key,
      total
        ? {
            ...total,
            amount: total.amount + tax.amount,
            taxable_amount: total.taxable_amount + tax.taxable_amount,
          }
        : { ...tax },
    );
  }

  return [...totals.values()];
}

/**
 * Stripe Tax over the discounted line amounts of an invoice or quote for this
 * customer: per-line `taxes`, the aggregate `total_taxes`, and the status.
 */
export function computeTax(
  store: StripeStore,
  customer: CustomerRecord | undefined,
  currency: string,
  amounts: number[],
  enabled: boolean,
): TaxResult {
  const none = (status: AutomaticTaxStatus | null): TaxResult => ({
    status,
    lineTaxes: amounts.map(() => []),
    totalTaxes: [],
    exclusiveTax: 0,
    inclusiveTax: 0,
  });

  if (!enabled) {
    return none(null);
  }

  const country = customer?.address?.country;
  if (!customer || !country) {
    return none("requires_location_inputs");
  }

  const settings = store.taxSettings;
  const hasCrossBorderVatId = taxIdsFor(store, customer.id).some(
    (taxId) =>
      taxId.type === "eu_vat" &&
      isCrossBorderVatId(taxId.value, settings.headOffice),
  );
  const rule = ruleFor(settings, country, hasCrossBorderVatId);
  const behavior = behaviorFor(settings.defaultTaxBehavior, currency);
  const taxRate = `txr_fake${rule.jurisdiction}${String(rule.pct).replace(".", "")}`;

  const lineTaxes = amounts.map((amount): TaxLine[] => {
    const { tax, taxable } =
      rule.reason === "not_collecting"
        ? { tax: 0, taxable: 0 }
        : taxFor(amount, rule.pct, behavior);
    return [
      {
        amount: tax,
        tax_behavior: behavior,
        taxability_reason: rule.reason,
        taxable_amount: taxable,
        type: "tax_rate_details",
        tax_rate_details: { tax_rate: taxRate },
      },
    ];
  });
  const totalTaxes = sumTaxes(lineTaxes);
  const tax = totalTaxes.reduce((sum, entry) => sum + entry.amount, 0);

  return {
    status: "complete",
    lineTaxes,
    totalTaxes,
    exclusiveTax: behavior === "exclusive" ? tax : 0,
    inclusiveTax: behavior === "inclusive" ? tax : 0,
  };
}

/** The `automatic_tax` hash on an invoice or quote. */
export function serializeAutomaticTax(
  enabled: boolean,
  status: AutomaticTaxStatus | null,
): Record<string, unknown> {
  return {
    enabled,
    status,
    liability: enabled ? { type: "self" } : null,
    provider: enabled ? "stripe" : null,
  };
}
