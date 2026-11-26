import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import {
  finalizeAndSendInvoiceIfNeeded,
  findApplicableCoupon,
  orderInvoiceSettings,
  paymentTermDaysFor,
  summarizeLines,
} from "@/features/billing/core";
import { updateDraftInvoice } from "@/features/billing/stripe";
import {
  acceptQuote,
  cancelQuote,
  createQuote,
  finalizeQuote,
  retrieveQuote,
} from "@/features/quotes/stripe";
import { DomainError } from "@/lib/errors";
import { bestEffort } from "@/lib/helpers/best-effort";

const DAY_SECONDS = 24 * 60 * 60;
const DEFAULT_EXPIRES_IN_DAYS = 30;

export type BuildQuoteParamsInput = {
  organization: Organization;
  priceId: string;
  quantity: number;
  reference?: string;
  promoDiscountPct?: number;
  expiresInDays?: number;
};

export type QuoteStatusLabel =
  | "Draft"
  | "Open"
  | "Accepted"
  | "Canceled"
  | "Expired";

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

export async function createFinalizedQuote(
  params: Stripe.QuoteCreateParams,
): Promise<Stripe.Quote> {
  const quote = await createQuote(params);

  try {
    return await finalizeQuote(quote.id);
  } catch (error) {
    // A leftover draft locks the Stripe customer's currency.
    await bestEffort(
      `cancel draft quote ${quote.id} after finalize failed`,
      () => cancelQuote(quote.id),
    );
    throw error;
  }
}

const STATUS_LABELS: Record<Stripe.Quote.Status, QuoteStatusLabel> = {
  draft: "Draft",
  open: "Open",
  accepted: "Accepted",
  canceled: "Canceled",
};

export function toQuoteView(quote: Stripe.Quote): QuoteView {
  const { currency } = quote;
  const lines = quote.line_items?.data ?? [];

  if (!currency) {
    throw new DomainError(`Quote ${quote.id} has no currency`);
  }

  const isExpired = quote.status === "open" && !isOpenQuote(quote);

  return {
    id: quote.id,
    number: quote.number ?? "",
    statusLabel: isExpired ? "Expired" : STATUS_LABELS[quote.status],
    amountTotal: quote.amount_total,
    currency,
    expiresAt: quote.expires_at,
    createdAt: quote.created,
    lineSummary: summarizeLines(lines),
    customerId: customerIdOf(quote),
    hasPdf: quote.status_transitions.finalized_at !== null,
  };
}

export function customerIdOf(quote: Stripe.Quote): string | null {
  const { customer } = quote;

  return typeof customer === "string" ? customer : (customer?.id ?? null);
}

export function generatedInvoiceOf(quote: Stripe.Quote): Stripe.Invoice {
  const { invoice } = quote;

  if (!invoice || typeof invoice === "string" || invoice.deleted) {
    throw new DomainError(`Quote ${quote.id} has no generated invoice`);
  }

  return invoice;
}

export function isOpenQuote(quote: Stripe.Quote): boolean {
  return quote.status === "open" && quote.expires_at * 1000 >= Date.now();
}

export async function acceptQuoteIntoInvoice(
  quoteId: string,
  organization: Organization,
): Promise<Stripe.Invoice> {
  return invoiceAcceptedQuote(await acceptQuote(quoteId), organization);
}

export async function invoiceAcceptedQuote(
  quote: Stripe.Quote,
  organization: Organization,
): Promise<Stripe.Invoice> {
  const lines = (quote.line_items?.data ?? []).map((line) => ({
    quantity: line.quantity ?? 1,
    productName: line.description ?? "",
  }));
  const invoice = await updateDraftInvoice(
    generatedInvoiceOf(quote).id,
    orderInvoiceSettings(organization, lines, quote.metadata?.reference),
  );

  await finalizeAndSendInvoiceIfNeeded(invoice, organization);

  return invoice;
}

export async function retrieveOpenQuoteOf(
  organization: Organization,
  quoteId: string,
): Promise<Stripe.Quote> {
  const { stripeCustomerId } = organization;
  const quote = stripeCustomerId ? await retrieveQuote(quoteId) : null;

  if (!quote || customerIdOf(quote) !== stripeCustomerId) {
    throw new DomainError("Quote not found");
  }

  if (!isOpenQuote(quote)) {
    throw new DomainError("This quote is no longer open");
  }

  return quote;
}

export async function decideOpenQuoteOf(
  organization: Organization,
  quoteId: string,
  decide: (quoteId: string) => Promise<Stripe.Quote>,
): Promise<Stripe.Quote> {
  await retrieveOpenQuoteOf(organization, quoteId);

  try {
    return await decide(quoteId);
  } catch (error) {
    await retrieveOpenQuoteOf(organization, quoteId);
    throw error;
  }
}
