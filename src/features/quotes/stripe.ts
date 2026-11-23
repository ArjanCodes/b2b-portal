import type Stripe from "stripe";
import stripe from "@/lib/integrations/stripe";
import {
  collectPages,
  STRIPE_PAGE_SIZE,
} from "@/lib/integrations/stripe-pagination";

/**
 * Thin wrappers over the Stripe quotes API, so feature code and tests depend
 * on this module instead of the raw SDK (same reason `billing/stripe.ts`
 * exists).
 */

export const createQuote = async (params: Stripe.QuoteCreateParams) => {
  return await stripe.quotes.create(params);
};

export const finalizeQuote = async (quoteId: string) => {
  return await stripe.quotes.finalizeQuote(quoteId);
};

// Expands the generated invoice: the accept action finalizes it immediately,
// so it needs the invoice object, not just its id.
export const acceptQuote = async (quoteId: string) => {
  return await stripe.quotes.accept(quoteId, { expand: ["invoice"] });
};

export const cancelQuote = async (quoteId: string) => {
  return await stripe.quotes.cancel(quoteId);
};

export const listQuotes = async (
  filter: { status?: Stripe.QuoteListParams.Status; customerId?: string } = {},
) => {
  return await collectPages((startingAfter) =>
    stripe.quotes.list({
      status: filter.status,
      customer: filter.customerId,
      limit: STRIPE_PAGE_SIZE,
      starting_after: startingAfter,
      expand: ["data.line_items"],
    }),
  );
};

export const downloadQuotePdf = async (quoteId: string) => {
  return await stripe.quotes.pdf(quoteId);
};

export const retrieveQuote = async (quoteId: string) => {
  return await stripe.quotes.retrieve(quoteId);
};
