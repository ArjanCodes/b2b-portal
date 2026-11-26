import type { STRIPE_ROUTES } from "../routes";
import {
  type FakeReply,
  type FakeRequest,
  type FakeService,
  hasBearerToken,
  type RouteHandlers,
} from "../service";
import {
  type CustomerRecord,
  customerRoutes,
  type StripeCustomerSeed,
  seedCustomer,
  type TaxIdRecord,
  taxIdsFor,
} from "./customers";
import {
  type CouponRecord,
  discountRoutes,
  type StripeCouponSeed,
  type StripePromotionCodeSeed,
  seedCoupon,
  seedPromotionCode,
} from "./discounts";
import { invoiceItemRoutes, seedInvoiceItem } from "./invoice-items";
import {
  type InvoiceRecord,
  invoiceRoutes,
  invoicesFor,
  type StripeInvoiceSeedOptions,
  seedInvoice,
} from "./invoices";
import {
  productRoutes,
  type SeededProduct,
  type StripeProductSeed,
  seedProduct,
} from "./products";
import {
  type QuoteRecord,
  quoteRoutes,
  quotesFor,
  type StripeQuoteSeed,
  seedQuote,
} from "./quotes";
import { stripeError } from "./shared";
import { createStore } from "./store";
import type { TaxSettings } from "./tax";

/**
 * Stateful emulation of the slice of the Stripe REST API this app uses,
 * assembled from one module per resource family.
 *
 * Responses carry the fields the app actually reads plus the ids and `object`
 * discriminators the SDK needs to deserialize them.
 */

export type { StripeCustomerSeed } from "./customers";
export type { StripeCouponSeed, StripePromotionCodeSeed } from "./discounts";
export type { StripeInvoiceSeedOptions } from "./invoices";
export type {
  SeededProduct,
  StripeProductSeed,
} from "./products";
export type { QuoteRecord, StripeQuoteSeed } from "./quotes";
export {
  DEFAULT_TAX_SETTINGS,
  type TaxRegistration,
  type TaxSettings,
} from "./tax";

type StripeRouteKey = (typeof STRIPE_ROUTES)[keyof typeof STRIPE_ROUTES];

export class StripeFake implements FakeService {
  readonly name = "stripe";
  /** Every Stripe path is versioned; the SDK appends `/v1` to its base URL. */
  readonly prefix = "/v1";

  private readonly store = createStore();

  readonly routes = {
    ...customerRoutes(this.store),
    ...productRoutes(this.store),
    ...invoiceRoutes(this.store),
    ...invoiceItemRoutes(this.store),
    ...quoteRoutes(this.store),
    ...discountRoutes(this.store),
  } satisfies RouteHandlers<StripeRouteKey>;

  reset(): void {
    this.store.clear();
  }

  /**
   * Rejects unauthenticated calls the way Stripe does, which keeps a missing or
   * empty `STRIPE_SECRET_KEY` from silently looking like a working integration.
   */
  authenticate(request: FakeRequest): FakeReply | null {
    return hasBearerToken(request)
      ? null
      : stripeError(
          401,
          "invalid_request_error",
          "You did not provide an API key.",
        );
  }

  errorEnvelope(status: number, message: string): FakeReply {
    return stripeError(
      status,
      status >= 500 ? "api_error" : "invalid_request_error",
      message,
    );
  }

  seedCustomer(seed: StripeCustomerSeed = {}): string {
    return seedCustomer(this.store, seed);
  }

  seedProduct(seed: StripeProductSeed = {}): SeededProduct {
    return seedProduct(this.store, seed);
  }

  seedCoupon(seed: StripeCouponSeed = {}): string {
    return seedCoupon(this.store, seed);
  }

  seedPromotionCode(seed: StripePromotionCodeSeed): string {
    return seedPromotionCode(this.store, seed);
  }

  seedInvoice(
    customerId: string,
    lines: { priceId: string; quantity: number }[] = [],
    options: StripeInvoiceSeedOptions = {},
  ): string {
    return seedInvoice(this.store, customerId, lines, options);
  }

  seedInvoiceItem(customerId: string, priceId: string, quantity = 1): string {
    return seedInvoiceItem(this.store, customerId, priceId, quantity);
  }

  getCustomer(id: string): CustomerRecord | undefined {
    return this.store.customers.get(id);
  }

  isCustomerDeleted(id: string): boolean {
    return this.store.customers.get(id)?.deleted ?? false;
  }

  listTaxIds(customerId: string): TaxIdRecord[] {
    return taxIdsFor(this.store, customerId);
  }

  getInvoice(id: string): InvoiceRecord | undefined {
    return this.store.invoices.get(id);
  }

  listInvoices(customerId?: string): InvoiceRecord[] {
    return invoicesFor(this.store, customerId);
  }

  seedQuote(seed: StripeQuoteSeed): string {
    return seedQuote(this.store, seed);
  }

  getQuote(id: string): QuoteRecord | undefined {
    return this.store.quotes.get(id);
  }

  listQuotes(customerId?: string): QuoteRecord[] {
    return quotesFor(this.store, customerId);
  }

  /** Replaces the account's Stripe Tax setup until the next reset. */
  configureTax(settings: Partial<TaxSettings>): void {
    this.store.taxSettings = { ...this.store.taxSettings, ...settings };
  }

  getCoupon(id: string): CouponRecord | undefined {
    return this.store.coupons.get(id);
  }
}
