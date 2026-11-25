import stripe from "@/lib/integrations/stripe";

export const retrieveProduct = async (productId: string) => {
  return await stripe.products.retrieve(productId);
};
