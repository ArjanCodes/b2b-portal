import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import {
  findApplicableCoupon,
  paymentTermDaysFor,
  summarizeLines,
} from "@/features/billing/core";
import { DomainError } from "@/lib/errors";

/**
 * Surface-agnostic quote logic. Must not call `revalidatePath`, `cookies()`,
 * or the raw `stripe.*` client, and throws `DomainError` (not `ActionError`).
 * Calling `findApplicableCoupon` (which goes through `billing/stripe.ts`
 * wrappers) is fine; that matches the `billing/core.ts` convention.
 */

const DAY_SECONDS = 24 * 60 * 60;
const DEFAULT_EXPIRES_IN_DAYS = 30;

export type BuildQuoteParamsInput = {
  organization: Organization;
  /** The course's Stripe price in the organization's currency. */
  priceId: string;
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

/**
 * Plain serializable row for the admin quotes table. Amounts stay in cents;
 * timestamps stay in unix seconds as Stripe returns them, matching the
 * invoices tab and `formatUnixDateLong`.
 */
export type QuoteView = {
  id: string;
  number: string;
  statusLabel: QuoteStatusLabel;
  amountTotal: number;
  currency: string;
  expiresAt: number;
  createdAt: number;
  lineSummary: string;
  customerId: string | null;
  /** True once the quote left draft; only then does Stripe have a PDF. */
  hasPdf: boolean;
};

export async function buildQuoteParams(
  input: BuildQuoteParamsInput,
): Promise<Stripe.QuoteCreateParams> {
  const {
    organization,
    priceId,
    quantity,
    reference,
    promoDiscountPct = 0,
    expiresInDays = DEFAULT_EXPIRES_IN_DAYS,
  } = input;

  if (!organization.stripeCustomerId) {
    throw new DomainError(
      `Organization ${organization.id} has no Stripe customer ID`,
    );
  }

  const params: Stripe.QuoteCreateParams = {
    customer: organization.stripeCustomerId,
    line_items: [{ price: priceId, quantity }],
    collection_method: "send_invoice",
    automatic_tax: { enabled: true },
    invoice_settings: {
      days_until_due: paymentTermDaysFor(organization),
    },
    expires_at: Math.floor(Date.now() / 1000) + expiresInDays * DAY_SECONDS,
  };

  const coupon = await findApplicableCoupon(
    organization,
    quantity,
    promoDiscountPct,
  );

  if (coupon) {
    params.discounts = [{ coupon: coupon.id }];
  }

  if (reference) {
    params.description = reference;
    params.metadata = { reference };
  }

  return params;
}

const STATUS_LABELS: Record<Stripe.Quote.Status, QuoteStatusLabel> = {
  draft: "Draft",
  open: "Open",
  accepted: "Accepted",
  canceled: "Canceled",
};

export function toQuoteView(quote: Stripe.Quote): QuoteView {
  const { customer, currency } = quote;

  if (!currency) {
    throw new DomainError(`Quote ${quote.id} has no currency`);
  }

  const isExpired =
    quote.status === "open" && quote.expires_at * 1000 < Date.now();

  return {
    id: quote.id,
    number: quote.number ?? "",
    statusLabel: isExpired ? "Expired" : STATUS_LABELS[quote.status],
    amountTotal: quote.amount_total,
    currency,
    expiresAt: quote.expires_at,
    createdAt: quote.created,
    lineSummary: summarizeLines(quote.line_items?.data ?? []),
    customerId:
      typeof customer === "string" ? customer : (customer?.id ?? null),
    hasPdf: quote.status_transitions.finalized_at !== null,
  };
}

/**
 * The invoice Stripe generated when the quote was accepted. Throws
 * `DomainError` when the quote has no usable invoice (missing, deleted, or
 * not expanded).
 */
export function generatedInvoiceOf(quote: Stripe.Quote): Stripe.Invoice {
  const { invoice } = quote;

  if (!invoice || typeof invoice === "string" || invoice.deleted) {
    throw new DomainError(`Quote ${quote.id} has no generated invoice`);
  }

  return invoice;
}
