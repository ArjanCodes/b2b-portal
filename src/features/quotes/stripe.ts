import type Stripe from "stripe";
import stripe from "@/lib/integrations/stripe";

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

export const listQuotes = async (params: Stripe.QuoteListParams) => {
  return await stripe.quotes.list(params);
};

export const listOpenQuotes = async () => {
  const { data } = await stripe.quotes.list({
    status: "open",
    limit: 100,
    expand: ["data.line_items"],
  });

  return data;
};

export const retrieveQuote = async (quoteId: string) => {
  return await stripe.quotes.retrieve(quoteId);
};
