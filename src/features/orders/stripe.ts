import { cache } from "react";
import Stripe from "stripe";
import { getCustomerWithTaxIds } from "@/features/billing/stripe";
import stripe from "@/lib/integrations/stripe";

export const getProductWithDefaultPrice = async (productId: string) => {
  const product = await stripe.products.retrieve(productId, {
    expand: ["default_price"],
  });

  return product;
};

/**
 * Fetches the customer (with tax ids) and product (with default price) needed
 * to render the order page. Returns plain serializable objects since the data
 * is passed down to client components.
 */
export const getOrderStripeData = cache(
  async (customerId: string, productId: string) => {
    const customer = await getCustomerWithTaxIds(customerId);

    if (!customer) {
      return null;
    }

    const product = await getProductWithDefaultPrice(productId);

    if (!product) {
      return null;
    }

    // Sanitize since only plain objects can be serialized
    return {
      customer: JSON.parse(JSON.stringify(customer)) as Stripe.Customer,
      product: JSON.parse(JSON.stringify(product)) as Stripe.Product,
    };
  },
);

export const getInvoiceById = async (invoiceId: string) => {
  try {
    return await stripe.invoices.retrieve(invoiceId, {
      expand: ["lines.data"],
    });
  } catch (error) {
    // A missing invoice is an expected "not found" — surface it as null so the
    // caller can render a 404. Any other error (e.g. a Stripe outage) propagates
    // to the error boundary instead of being masked as a 404.
    if (
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.statusCode === 404
    ) {
      return null;
    }
    throw error;
  }
};
