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
 * Fetches the customer (with tax ids) needed to render the order page.
 * Returns a plain serializable object since it is passed down to client
 * components. The product is not needed here: the displayed price comes from
 * the course record, and product existence is validated at order time.
 */
export const getOrderCustomer = cache(async (customerId: string) => {
  const customer = await getCustomerWithTaxIds(customerId);

  if (!customer) {
    return null;
  }

  // Sanitize since only plain objects can be serialized
  return JSON.parse(JSON.stringify(customer)) as Stripe.Customer;
});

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
