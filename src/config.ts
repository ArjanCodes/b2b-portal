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

  onboardingEnabled: false,

  automaticAccountApproval: false,
};

const sendgridTemplateIds = {
  "change-email": "d-45534f7d678d46119d90ec71a3ee1e95",
  "verify-email-change": "d-54cafabfccf44f8a851b0d6fb6a9f83e",
  "organization-invitation": "d-91d7b4575f014c77a35ee536cc5daeac",
  "email-verification": "d-3e9096315500450a8d978afa7d6c3e18",
  signup: "d-ab29462f0f4d41ddbed4d10cd218fcc4",
  "reset-password": "d-baee59ba34254b75b4525c0f1eb8e809",
  "account-in-review": "d-c1402058ef67420b8bbd0ed68fb736df",
} as const;

export const config = {
  ...envConfigs[environment],
  featureFlags,
  sendgridTemplateIds,
  supportEmail: "business@arjancodes.com",
};
