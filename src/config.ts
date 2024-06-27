import z from "zod";
import { logger } from "./lib/logger";

const envSchema = z.object({
  APP_ENV: z
    .enum(["development", "devserver", "production"])
    .default("development"),
  PORT: z.string().default("80"),
  DATABASE_URL: z.string().trim().min(1),
  SENDGRID_API_KEY: z.string().trim().min(1),
  SENDGRID_FROM_EMAIL: z.string().trim().email().min(1),
});

const vars = envSchema.safeParse(process.env);

if (!vars.success) {
  logger.error({
    message: "Invalid environment variables",
    errors: vars.error.errors,
  });
  process.exit(1);
}

export const env = vars.data;

type EnvSchemaType = z.infer<typeof envSchema>;

declare global {
  namespace NodeJS {
    interface ProcessEnv extends EnvSchemaType {}
  }
}

export const environment = env?.APP_ENV || "development";

const envConfigs = {
  development: {
    url: "http://0.0.0.0:3000",
  },
  devserver: {
    url: "https://dev-business.arjancodes.com",
  },
  production: {
    url: "https://business.arjancodes.com",
  },
};

const featureFlags = {};

export const config = {
  ...envConfigs[environment],
  featureFlags,
};
