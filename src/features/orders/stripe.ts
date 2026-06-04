import stripe from "@/lib/integrations/stripe";

export const getProductWithDefaultPrice = async (productId: string) => {
  const product = await stripe.products.retrieve(productId, {
    expand: ["default_price"],
  });

  return product;
};

export const getInvoiceById = async (invoiceId: string) => {
  const invoice = await stripe.invoices.retrieve(invoiceId, {
    expand: ["lines.data"],
  });

  return invoice;
};
