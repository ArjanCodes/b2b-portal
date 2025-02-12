export const environment = process?.env?.APP_ENV || "development";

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
  signUpEnabled: true,
  // This feature will only be enabled after the initial phase
  automaticAccountApproval: false,
  automaticallyFinalizeInvoice: false,

  onboardingEnabled: true,

  seatDiscountTiersEnabled: false,
};

export const config = {
  ...envConfigs[environment],
  featureFlags,
  supportEmail: "support@arjancodes.com",
  kitTags: {
    B2B_LEARNER: "4647073",
  },
};
