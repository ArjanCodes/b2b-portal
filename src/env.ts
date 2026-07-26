import z from "zod";

const envSchema = z.object({
  APP_ENV: z
    .enum(["development", "devserver", "production"])
    .default("development"),
  PORT: z.string().default("80"),
  DATABASE_URL: z.string().trim().min(1),
  SCALEWAY_ACCESS_KEY: z.string().trim().min(1),
  SCALEWAY_SECRET_KEY: z.string().trim().min(1),
  SCALEWAY_PROJECT_ID: z.string().trim().min(1),
  SCALEWAY_ORGANIZATION_ID: z.string().trim().min(1),
  STRIPE_SECRET_KEY: z.string().trim().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().trim().min(1),
  NEXT_PUBLIC_STRIPE_ACCOUNT_ID: z.string().trim().min(1),
  KAJABI_CLIENT_ID: z.string().trim().min(1),
  KAJABI_CLIENT_SECRET: z.string().trim().min(1),
  KAJABI_SITE_ID: z.string().trim().min(1),
  // Optional integration base URL overrides. Unset everywhere except in tests,
  // where they point the clients at the in-process fake server.
  STRIPE_API_BASE_URL: z.url().optional(),
  KAJABI_API_BASE_URL: z.url().optional(),
  SCALEWAY_API_BASE_URL: z.url().optional(),
});

export const validateEnv = () => envSchema.safeParse(process.env);

type EnvSchemaType = z.infer<typeof envSchema>;

declare global {
  namespace NodeJS {
    interface ProcessEnv extends EnvSchemaType {}
  }
}
