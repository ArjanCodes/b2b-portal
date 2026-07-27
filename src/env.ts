import z from "zod";

/** The base URL overrides below, which only ever belong to a test sandbox. */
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
    NEXT_PUBLIC_STRIPE_ACCOUNT_ID: z.string().trim().min(1),
    KAJABI_CLIENT_ID: z.string().trim().min(1),
    KAJABI_CLIENT_SECRET: z.string().trim().min(1),
    KAJABI_SITE_ID: z.string().trim().min(1),
    // Optional integration base URL overrides. Unset everywhere except in tests,
    // where they point the clients at the in-process fake server.
    STRIPE_API_BASE_URL: z.url().optional(),
    KAJABI_API_BASE_URL: z.url().optional(),
    SCALEWAY_API_BASE_URL: z.url().optional(),
  })
  // Setting an override in production would silently send live payment,
  // enrolment or email traffic to whatever host it names, so refuse to start
  // rather than run a portal that only looks like it is talking to the real
  // services. Dev and the test sandbox are free to set them.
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
