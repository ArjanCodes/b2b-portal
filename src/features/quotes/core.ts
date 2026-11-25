import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import {
  findApplicableCoupon,
  paymentTermDaysFor,
  summarizeLines,
} from "@/features/billing/core";
import { DomainError } from "@/lib/errors";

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

export function generatedInvoiceOf(quote: Stripe.Quote): Stripe.Invoice {
  const { invoice } = quote;

  if (!invoice || typeof invoice === "string" || invoice.deleted) {
    throw new DomainError(`Quote ${quote.id} has no generated invoice`);
  }

  return invoice;
}
