import Stripe from "stripe";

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
  apiVersion: "2026-06-24.dahlia",
  ...baseUrlOverrides(),
});

export default stripe;
