import z from "zod";

const testOnlyOverrides = [
  "STRIPE_API_BASE_URL",
  "KAJABI_API_BASE_URL",
  "SCALEWAY_API_BASE_URL",
] as const;

const envSchema = z
  .object({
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
    STRIPE_ACCOUNT_ID: z.string().trim().min(1),
    KAJABI_CLIENT_ID: z.string().trim().min(1),
    KAJABI_CLIENT_SECRET: z.string().trim().min(1),
    KAJABI_SITE_ID: z.string().trim().min(1),
    STRIPE_API_BASE_URL: z.url().optional(),
    KAJABI_API_BASE_URL: z.url().optional(),
    SCALEWAY_API_BASE_URL: z.url().optional(),
    TEAMS_WEBHOOK_URL: z.url().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.APP_ENV !== "production") {
      return;
    }

    for (const key of testOnlyOverrides) {
      if (env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is a test-only override and must be unset when APP_ENV is production.`,
        });
      }
    }
  });

export const validateEnv = () => envSchema.safeParse(process.env);

type EnvSchemaType = z.infer<typeof envSchema>;

declare global {
  namespace NodeJS {
    interface ProcessEnv extends EnvSchemaType {}
  }
}
