import type { Currency } from "@prisma/client";
import type Stripe from "stripe";

type PaymentMethodType =
  Stripe.InvoiceCreateParams.PaymentSettings.PaymentMethodType;

const ENVIRONMENTS = ["development", "devserver", "production"] as const;
type Environment = (typeof ENVIRONMENTS)[number];

function getValidatedEnvironment(): Environment {
  const envValue = process?.env?.APP_ENV || "development";

  if (!ENVIRONMENTS.includes(envValue as Environment)) {
    throw new Error(
      `Invalid APP_ENV value: "${envValue}". Must be one of: ${ENVIRONMENTS.join(", ")}`,
    );
  }

  return envValue as Environment;
}

export const environment = getValidatedEnvironment();

const envConfigs: Record<Environment, { url: string }> = {
  development: {
    url: "http://localhost:3000",
  },
  devserver: {
    url: "https://dev-business.arjancodes.com",
  },
  production: {
    url: "https://business.arjancodes.com",
  },
};

const featureFlags = {
  signUpEnabled: true,
  automaticAccountApproval: false,
  automaticallyFinalizeInvoice: true,
  onboardingEnabled: true,
  promoCodeEnabled: false,
  quoteRequestEnabled: false,
};

const paymentMethodsByCurrency: Record<Currency, readonly PaymentMethodType[]> =
  {
    eur: [
      "card",
      "bancontact",
      "ideal",
      "sepa_debit",
      "customer_balance",
      "link",
      "revolut_pay",
      "eps",
      "giropay",
      "p24",
    ],
    usd: ["card", "link"],
  };

export const config = {
  ...envConfigs[environment],
  featureFlags,
  email: {
    main: "business@arjancodes.com",
    support: "support@arjancodes.com",
  },
  stripe: {
    paymentMethodsByCurrency,
    paymentTermsDays: 30,
  },
  seats: {
    gracePeriodHours: 24,
  },
  onboarding: {
    courseId: "66951fb942a33dd06c85e346",
  },
  portalOverviewVideo: {
    url: "https://youtu.be/DgGx5jfbm88",
    thumbnailUrl: "https://img.youtube.com/vi/DgGx5jfbm88/maxresdefault.jpg",
  },
};
