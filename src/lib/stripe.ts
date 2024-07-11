import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  typescript: true,
  apiVersion: "2024-06-20",
});

export const listProducts = async () => {
  const stripeProducts = await stripe.products.list({
    expand: ["data.default_price.currency_options"],
  });

  const products = stripeProducts.data.map((product) => {
    const price = product.default_price as Stripe.Price;
    const currencyOptions = price.currency_options as {
      eur: Stripe.Price.CurrencyOptions;
      usd: Stripe.Price.CurrencyOptions;
    };

    return {
      id: product.id,
      name: product.name,
      description: product.description,
      image: product.images[0],
      prices: {
        eur: (currencyOptions.eur?.unit_amount || 0) / 100,
        usd: (currencyOptions.usd?.unit_amount || 0) / 100,
      },
      metadata: product.metadata,
    };
  });

  return products;
};

export default stripe;
