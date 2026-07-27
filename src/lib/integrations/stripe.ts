import Stripe from "stripe";

/**
 * Optional redirect of the SDK to another origin, used by tests to point it at
 * a fake Stripe server. When `STRIPE_API_BASE_URL` is unset (production and
 * development) no overrides are applied and the SDK uses its own defaults.
 *
 * Unlike the Kajabi and Scaleway clients, which resolve their override lazily,
 * this one is read once at module evaluation: the SDK fixes its origin when the
 * instance below is constructed, and that instance is the module's export.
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
  const protocol = url.protocol.replace(/:$/, "");

  // The SDK only speaks http and https, and quietly treating anything else as
  // https would hide a misconfigured override behind a connection error.
  if (protocol !== "http" && protocol !== "https") {
    throw new Error(
      `STRIPE_API_BASE_URL must be an http or https URL, got "${baseUrl}".`,
    );
  }

  const defaultPort = protocol === "http" ? 80 : 443;

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : defaultPort,
    protocol,
  };
}

const stripe = new Stripe(`${process.env.STRIPE_SECRET_KEY}`, {
  typescript: true,
  apiVersion: "2025-02-24.acacia",
  ...baseUrlOverrides(),
});

export default stripe;
