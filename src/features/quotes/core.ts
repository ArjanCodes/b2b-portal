import type { Organization } from "@prisma/client";
import type Stripe from "stripe";

/**
 * Surface-agnostic quote logic. Must not call `revalidatePath`, `cookies()`,
 * or the raw `stripe.*` client, and throws `DomainError` (not `ActionError`).
 * Calling `findApplicableCoupon` (which goes through `billing/stripe.ts`
 * wrappers) is fine; that matches the `billing/core.ts` convention.
 *
 * Contract is pinned by `core.test.ts`; implementation pending.
 */

export type BuildQuoteParamsInput = {
  organization: Organization;
  /** The course's Stripe default price id, same pricing basis as orders. */
  defaultPriceId: string;
  quantity: number;
  /** Customer PO reference; carried on the quote PDF and its metadata. */
  reference?: string;
  /** Already-resolved promo discount percentage; defaults to 0. */
  promoDiscountPct?: number;
  /** Days until the quote expires; defaults to 30. */
  expiresInDays?: number;
};

export type QuoteStatusLabel =
  | "Draft"
  | "Open"
  | "Accepted"
  | "Canceled"
  | "Expired";

/** Plain serializable row for the admin quotes table. Amounts stay in cents. */
export type QuoteView = {
  id: string;
  number: string | null;
  statusLabel: QuoteStatusLabel;
  status: Stripe.Quote.Status;
  amountTotal: number;
  currency: string;
  expiresAt: Date;
  createdAt: Date;
};

export async function buildQuoteParams(
  input: BuildQuoteParamsInput,
): Promise<Stripe.QuoteCreateParams> {
  void input;
  throw new Error("Not implemented");
}

export function toQuoteView(quote: Stripe.Quote): QuoteView {
  void quote;
  throw new Error("Not implemented");
}

/**
 * The invoice Stripe generated when the quote was accepted. Throws
 * `DomainError` when the quote has no usable invoice (missing, deleted, or
 * not expanded).
 */
export function generatedInvoiceOf(quote: Stripe.Quote): Stripe.Invoice {
  void quote;
  throw new Error("Not implemented");
}
