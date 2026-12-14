import type { Organization } from "@prisma/client";
import { render } from "react-email";
import type Stripe from "stripe";
import { config } from "@/config";
import QuoteCreatedMail from "@/emails/quote-created";
import { getUsersByOrganization } from "@/features/auth/db";
import {
  finalizeAndSendInvoiceIfNeeded,
  findApplicableCoupon,
  orderInvoiceSettings,
  paymentTermDaysFor,
  summarizeLines,
} from "@/features/billing/core";
import { updateDraftInvoice } from "@/features/billing/stripe";
import { recordEvent } from "@/features/events/core";
import {
  CUSTOMER_QUOTES_PATH,
  quoteDecisionPath,
} from "@/features/quotes/decision-link";
import {
  acceptQuote,
  cancelQuote,
  createQuote,
  finalizeQuote,
  retrieveQuote,
} from "@/features/quotes/stripe";
import { withReturnPath } from "@/lib/auth/policy";
import { DomainError } from "@/lib/errors";
import { bestEffort } from "@/lib/helpers/best-effort";
import { formatUnixDate } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { sendMail } from "@/lib/integrations/scaleway";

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
  actorUserId?: string,
): Promise<Stripe.Invoice> {
  return invoiceAcceptedQuote(
    await acceptQuote(quoteId),
    organization,
    actorUserId,
  );
}

export async function invoiceAcceptedQuote(
  quote: Stripe.Quote,
  organization: Organization,
  actorUserId?: string,
): Promise<Stripe.Invoice> {
  await recordEvent({
    organizationId: organization.id,
    actorUserId,
    dedupeKey: `quote_accepted:${quote.id}`,
    payload: {
      type: "quote_accepted",
      organizationName: organization.name,
      quoteId: quote.id,
      quoteNumber: quote.number,
      amountTotal: quote.amount_total,
      currency: quote.currency ?? organization.currency,
    },
  });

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

// The statuses are what the public API answers with; the actions show only the message.
class QuoteNotFoundError extends DomainError {
  readonly status = 404;
  constructor() {
    super("Quote not found");
  }
}

class QuoteNotOpenError extends DomainError {
  readonly status = 409;
  constructor() {
    super("This quote is no longer open");
  }
}

export async function retrieveQuoteOf(
  organization: Organization,
  quoteId: string,
): Promise<Stripe.Quote> {
  const { stripeCustomerId } = organization;
  const quote = stripeCustomerId ? await retrieveQuote(quoteId) : null;

  if (!quote || customerIdOf(quote) !== stripeCustomerId) {
    throw new QuoteNotFoundError();
  }

  return quote;
}

export async function retrieveOpenQuoteOf(
  organization: Organization,
  quoteId: string,
): Promise<Stripe.Quote> {
  const quote = await retrieveQuoteOf(organization, quoteId);

  if (!isOpenQuote(quote)) {
    throw new QuoteNotOpenError();
  }

  return quote;
}

const portalUrl = (path: string) =>
  `${config.url}${withReturnPath("/auth/login", path)}`;

export async function emailQuoteToAdmins(
  organization: Organization,
  quote: Stripe.Quote,
  line: { courseName: string; seats: number },
): Promise<void> {
  const { currency, number } = quote;

  if (!currency || !number) {
    throw new DomainError(`Quote ${quote.id} has no currency or number`);
  }

  const admins = (await getUsersByOrganization(organization.id)).filter(
    (user) => user.role === "ADMIN",
  );

  if (admins.length === 0) {
    return;
  }

  const html = await render(
    QuoteCreatedMail({
      organizationName: organization.name,
      quoteNumber: number,
      courseName: line.courseName,
      seats: line.seats,
      total: formatCurrencyFromCents(quote.amount_total, currency),
      expiresOn: formatUnixDate(quote.expires_at),
      quotesUrl: portalUrl(CUSTOMER_QUOTES_PATH),
      acceptUrl: portalUrl(
        quoteDecisionPath({ quoteId: quote.id, kind: "accept" }),
      ),
      declineUrl: portalUrl(
        quoteDecisionPath({ quoteId: quote.id, kind: "decline" }),
      ),
    }),
  );

  for (const admin of admins) {
    await sendMail({
      to: admin.email,
      subject: `Quote ${number} is ready for you to review`,
      html,
      cc: [config.email.main],
    });
  }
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
