import { cache } from "react";
import type { Stripe } from "stripe";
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
  const invoice = await stripe.invoices.retrieve(invoiceId, {
    expand: ["lines.data"],
  });

  return invoice;
};
