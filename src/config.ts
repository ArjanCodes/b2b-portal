const ENVIRONMENTS = ["development", "devserver", "production"] as const;
type Environment = (typeof ENVIRONMENTS)[number];

/**
 * Validates and returns the application environment from APP_ENV
 * @throws {Error} if APP_ENV is not a valid environment
 */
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
  // This feature will only be enabled after the initial phase
  automaticAccountApproval: false,
  automaticallyFinalizeInvoice: true,
  onboardingEnabled: true,
  promoCodeEnabled: true,
};

const SUPPORTED_PAYMENT_METHODS = [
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
] as const;

export const config = {
  ...envConfigs[environment],
  featureFlags,
  email: {
    main: "business@arjancodes.com",
    support: "support@arjancodes.com",
  },
  kitTags: {
    B2B_LEARNER: "4647073",
    B2B_ADMIN: "6108065",
  },
  stripe: {
    supportedPaymentMethods: SUPPORTED_PAYMENT_METHODS,
    paymentTermsDays: 30,
  },
  seats: {
    gracePeriodHours: 24,
  },
};
