export type Environment = "development" | "production";

export const environment: Environment =
  (process.env.NODE_ENV as Environment) || "development";

const envConfigs = {
  development: {
    api: "http://0.0.0.0:8000",
    app: "http://0.0.0.0:3000",
    domain: "0.0.0.0",
  },
  production: {
    api: "",
    app: "",
    domain: "",
  },
};

const featureFlags = {};

export const config = {
  ...envConfigs[environment],
  featureFlags,
};
