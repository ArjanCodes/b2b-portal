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
  signUpEnabled: false,
  // This feature will only be enabled when the bulk unassign feature is requested by the client
  bulkUnassignEnabled: false,
};

const sendgridTemplateIds = {
  "change-email": "d-45534f7d678d46119d90ec71a3ee1e95",
  "organization-invitation": "d-91d7b4575f014c77a35ee536cc5daeac",
};

export const config = {
  ...envConfigs[environment],
  featureFlags,
  sendgridTemplateIds,
};
