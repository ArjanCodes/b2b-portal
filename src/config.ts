export const environment = process.env?.APP_ENV || "development";

const envConfigs = {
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
  // This feature will only be enabled when the ordering feature is implemented
  signUpEnabled: true,
  // This feature will only be enabled when the ordering feature is implemented
  orderingEnabled: true,
  // This feature will only be enabled after the initial phase
  automaticallyFinalizeInvoice: false,

  onboardingEnabled: true,

  automaticAccountApproval: false,
};

export const config = {
  ...envConfigs[environment],
  featureFlags,
  supportEmail: "business@arjancodes.com",
};
