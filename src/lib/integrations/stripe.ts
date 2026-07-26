import Stripe from "stripe";

/**
 * Optional redirect of the SDK to another origin, used by tests to point it at
 * a fake Stripe server. When `STRIPE_API_BASE_URL` is unset (production and
 * development) no overrides are applied and the SDK uses its own defaults.
 */
function baseUrlOverrides(): Pick<
  Stripe.StripeConfig,
  "host" | "port" | "protocol"
> {
  const baseUrl = process.env.STRIPE_API_BASE_URL;

  if (!baseUrl) {
    return {};
  }

  const url = new URL(baseUrl);
  const protocol = url.protocol === "http:" ? "http" : "https";

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : protocol === "http" ? 80 : 443,
    protocol,
  };
}

const stripe = new Stripe(`${process.env.STRIPE_SECRET_KEY}`, {
  typescript: true,
  apiVersion: "2025-02-24.acacia",
  ...baseUrlOverrides(),
});

export default stripe;
