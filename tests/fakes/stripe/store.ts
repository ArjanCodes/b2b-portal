import { randomUUID } from "node:crypto";
import { createCounter } from "../service";
import type { CustomerRecord, TaxIdRecord } from "./customers";
import type { CouponRecord, PromotionCodeRecord } from "./discounts";
import type { InvoiceItemRecord } from "./invoice-items";
import type { InvoiceRecord } from "./invoices";
import type { PriceRecord, ProductRecord } from "./products";
import type { QuoteRecord } from "./quotes";
import { DEFAULT_TAX_SETTINGS, type TaxSettings } from "./tax";

/**
 * Everything the Stripe fake remembers. The resource modules are stateless
 * functions over this store, which is what lets each of them own one family of
 * records while invoices still price a line from the products module.
 */
export interface StripeStore {
  readonly customers: Map<string, CustomerRecord>;
  readonly taxIds: Map<string, TaxIdRecord>;
  readonly products: Map<string, ProductRecord>;
  readonly prices: Map<string, PriceRecord>;
  readonly invoices: Map<string, InvoiceRecord>;
  readonly invoiceItems: Map<string, InvoiceItemRecord>;
  readonly quotes: Map<string, QuoteRecord>;
  readonly coupons: Map<string, CouponRecord>;
  readonly promotionCodes: Map<string, PromotionCodeRecord>;
  /** The account's Stripe Tax setup. A reset restores the default. */
  taxSettings: TaxSettings;
  /**
   * Stripe object ids: a prefix, then a long alphanumeric body. The body pairs
   * a per-test counter with a random segment, because the counter restarts with
   * every reset while the sandbox database does not: ids that repeat would
   * collide with rows an earlier spec left behind. The length and character set
   * match what the app validates against (the sys-admin organization form
   * rejects anything but `cus_` plus 14 or more alphanumerics).
   */
  nextId(prefix: string): string;
  /** Drops every record and restarts the id counters. */
  clear(): void;
}

export function createStore(): StripeStore {
  const records = {
    customers: new Map<string, CustomerRecord>(),
    taxIds: new Map<string, TaxIdRecord>(),
    products: new Map<string, ProductRecord>(),
    prices: new Map<string, PriceRecord>(),
    invoices: new Map<string, InvoiceRecord>(),
    invoiceItems: new Map<string, InvoiceItemRecord>(),
    quotes: new Map<string, QuoteRecord>(),
    coupons: new Map<string, CouponRecord>(),
    promotionCodes: new Map<string, PromotionCodeRecord>(),
  };

  let count = createCounter();

  const store: StripeStore = {
    ...records,
    taxSettings: DEFAULT_TAX_SETTINGS,
    nextId(prefix) {
      const unique = randomUUID().replace(/-/g, "").slice(0, 16);
      return `${prefix}_test${String(count(prefix)).padStart(4, "0")}${unique}`;
    },
    clear() {
      for (const map of Object.values(records)) {
        map.clear();
      }
      count = createCounter();
      store.taxSettings = DEFAULT_TAX_SETTINGS;
    },
  };

  return store;
}
