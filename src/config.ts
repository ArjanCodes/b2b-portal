import z from "zod";

const envSchema = z.object({
  APP_ENV: z
    .enum(["development", "devserver", "production"])
    .default("development"),
  PORT: z.string().default("80"),
  DATABASE_URL: z.string().trim().min(1),
  SENDGRID_API_KEY: z.string().trim().min(1),
  SENDGRID_FROM_EMAIL: z.string().trim().email().min(1),
  STRIPE_SECRET_KEY: z.string().trim().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().trim().min(1),
});

const vars = envSchema.safeParse(process.env);

if (!vars.success) {
  throw new Error(vars.error.message);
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

export const config = {
  ...envConfigs[environment],
  featureFlags,
};
