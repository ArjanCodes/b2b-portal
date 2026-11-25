/**
 * Seeding an organization with a ready-to-use identity.
 *
 * `seedOrganization()` writes the rows that self-serve signup would write
 * (organization, admin user, session), using the very same argon2 helpers the
 * app uses, and hands back both ways of authenticating against the app:
 *
 *   - `sessionCookie` for browser specs, `cookieHeader` for request contexts;
 *   - `apiHeaders` for the public `/api/v0` surface.
 *
 * Going through the signup UI is deliberately not an option here: it would call
 * Stripe. `stripeCustomerId` is filled with a fake `cus_test_…` string instead,
 * which is all any test that does not touch billing needs.
 */

import { randomUUID } from "node:crypto";
import type {
  Currency,
  Organization,
  Role,
  SeatAccessPolicy,
  User,
} from "@prisma/client";
import type { Adapter } from "@/lib/auth/adapter";
import { Authenticator } from "@/lib/auth/core";
import { randomToken } from "@/lib/auth/crypto";
import { hashPassword } from "@/lib/auth/password";
import type { FakeServices } from "../fakes/fake-services";
import { BASE_URL } from "../setup/sandbox";
import { hashApiKey } from "./api-key";
import {
  mintStripeCustomerId,
  TEST_BILLING_ADDRESS,
  TEST_STRIPE_ADDRESS,
} from "./billing";
import { prisma } from "./db";

/**
 * The app's own session defaults, read off an `Authenticator` instead of being
 * copied here. `src/lib/authenticator` (the configured instance) cannot be
 * imported: it pulls in the app's database client and env parsing. Its
 * constructor arguments can be, though, and it overrides neither the cookie
 * name nor the session lifetime, so a throwaway instance reports both. The
 * constructor only stores the adapter, so it is never called.
 */
const referenceAuth = new Authenticator({} as Adapter);

/** Name of the app's session cookie (`auth_session`). */
export const SESSION_COOKIE_NAME = referenceAuth.sessionCookieName;

/** How long a session lives (30 days), as the app itself computes it. */
const SESSION_TTL_MS =
  (referenceAuth.createSessionCookie("probe").attributes.maxAge ?? 0) * 1000;

/** Password given to every seeded admin unless a spec asks for another one. */
export const DEFAULT_ADMIN_PASSWORD = "Sandbox-Passw0rd!";

export type SeedOrganizationOptions = {
  /**
   * Whether the organization has been approved. `false` seeds the
   * pending-approval state that blocks both the dashboard and the API.
   * Defaults to `true`.
   */
  approved?: boolean;
  /** Organization name. Defaults to a unique `Test Org <uuid>`. */
  name?: string;
  /** Admin email. Defaults to a unique `<uuid>@example.com`. Lowercased, as signup does. */
  adminEmail?: string;
  /** Admin display name. Defaults to `Test Admin`. */
  adminName?: string;
  /** Admin plaintext password. Defaults to `DEFAULT_ADMIN_PASSWORD`. */
  password?: string;
  /**
   * Whether the admin's email counts as verified. Defaults to `true` so the
   * seeded session can act immediately; pass `false` for verification journeys.
   */
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string | null;
  twoFactorVerified?: boolean;
  /** Admin role. Defaults to `ADMIN`. */
  role?: Role;
  /**
   * When seats become available: on invoice finalization or on payment.
   * Defaults to `INVOICE_FINALIZED`, as the schema does.
   */
  seatAccessPolicy?: SeatAccessPolicy;
  /**
   * Stripe customer id to store on the organization. Defaults to a unique fake
   * `cus_test_…` string. Pass the id of a customer seeded in the fake Stripe
   * server when a spec drives a billing path that must resolve this
   * organization from its customer.
   */
  stripeCustomerId?: string;
  currency?: Currency;
};

/** A cookie in the shape `BrowserContext.addCookies` accepts. */
export type SessionCookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "Lax";
};

/** Credential headers for the public API, ready to pass as `{ headers }`. */
export type ApiHeaders = {
  "X-APP-ID": string;
  "X-API-KEY": string;
};

export type SeededOrganization = SeededSession & {
  organization: Organization;
  /** The admin user created alongside the organization. */
  admin: User;
  /** The admin's plaintext password, for specs that drive the login form. */
  password: string;
  /** Pass as `{ headers: seeded.apiHeaders }` on any `/api/v0` request. */
  apiHeaders: ApiHeaders;
  /** The organization's public app id (`X-APP-ID`). */
  appId: string;
  /** The organization's plaintext API key (`X-API-KEY`); only ever readable here. */
  apiKey: string;
  /** The Stripe customer id stored on the organization, never null. */
  stripeCustomerId: string;
};

export type SeededSession = {
  /** Id of the session row; also the value carried by the session cookie. */
  sessionId: string;
  /** Pass to `context.addCookies([seeded.sessionCookie])` in browser specs. */
  sessionCookie: SessionCookie;
  /** `auth_session=<id>`; pass as the `cookie` header from a request context. */
  cookieHeader: string;
};

/** Seeds an active session for an existing user, as a successful login would. */
export async function seedSession(
  userId: string,
  options?: { twoFactorVerified?: boolean },
): Promise<SeededSession> {
  const session = await prisma.session.create({
    data: {
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      twoFactorVerified: options?.twoFactorVerified ?? false,
    },
  });

  return {
    sessionId: session.id,
    sessionCookie: {
      name: SESSION_COOKIE_NAME,
      value: session.id,
      domain: new URL(BASE_URL).hostname,
      path: "/",
      httpOnly: true,
      // The sandbox runs with `APP_ENV=development`, where the app itself
      // issues a non-secure cookie, so a plain-http request carries it back.
      secure: false,
      sameSite: "Lax",
    },
    cookieHeader: `${SESSION_COOKIE_NAME}=${session.id}`,
  };
}

/**
 * Seeds an approved organization, its admin user, an active session and a set
 * of API credentials, in one call.
 *
 * ```ts
 * const org = await seedOrganization();
 *
 * // browser spec
 * await context.addCookies([org.sessionCookie]);
 *
 * // api spec
 * const res = await request.get("/api/v0/learners", { headers: org.apiHeaders });
 * ```
 *
 * Everything that must be unique (organization name, admin email, app id, API
 * key) is generated per call, so specs sharing the run's database never collide
 * with one another or with an earlier spec's leftovers.
 */
export async function seedOrganization(
  options: SeedOrganizationOptions = {},
): Promise<SeededOrganization> {
  const {
    approved = true,
    name = `Test Org ${randomUUID()}`,
    adminEmail = `${randomUUID()}@example.com`,
    adminName = "Test Admin",
    password = DEFAULT_ADMIN_PASSWORD,
    emailVerified = true,
    twoFactorEnabled = false,
    twoFactorSecret = null,
    twoFactorVerified = false,
    role = "ADMIN",
    seatAccessPolicy = "INVOICE_FINALIZED",
    stripeCustomerId = mintStripeCustomerId(),
    currency,
  } = options;

  const email = adminEmail.toLowerCase();
  const appId = randomToken();
  const apiKey = randomToken(64);

  const [passwordHash, apiKeyHash] = await Promise.all([
    hashPassword(password),
    hashApiKey(apiKey),
  ]);

  const organization = await prisma.organization.create({
    data: {
      name,
      appId,
      apiKey: apiKeyHash,
      status: approved ? "ACTIVE" : "PENDING",
      billingEmail: email,
      stripeCustomerId,
      seatAccessPolicy,
      currency,
      billingAddress: TEST_BILLING_ADDRESS,
    },
  });

  const admin = await prisma.user.create({
    data: {
      name: adminName,
      email,
      emailVerified,
      twoFactorEnabled,
      twoFactorSecret,
      role,
      passwordHash,
      organizationId: organization.id,
    },
  });

  const session = await seedSession(admin.id, { twoFactorVerified });

  return {
    organization,
    admin,
    password,
    ...session,
    apiHeaders: { "X-APP-ID": appId, "X-API-KEY": apiKey },
    appId,
    apiKey,
    stripeCustomerId,
  };
}

/**
 * Seeds an organization that has *not* been approved yet, for pending-approval
 * scenarios. Identical to `seedOrganization({ approved: false })`; its session
 * and API credentials are valid, but every guarded surface answers `403` with
 * `ORGANIZATION_NOT_ACTIVE_MESSAGE` (see `src/lib/auth/policy`).
 */
export function seedPendingOrganization(
  options: Omit<SeedOrganizationOptions, "approved"> = {},
): Promise<SeededOrganization> {
  return seedOrganization({ ...options, approved: false });
}

/**
 * Seeds the fake Stripe customer behind a seeded organization, under the same
 * id, name, email and address. Pages that read the customer (the dashboard
 * home among them) answer `500` without it.
 */
export function seedOrganizationCustomer(
  fake: FakeServices,
  seeded: SeededOrganization,
): void {
  fake.stripe.seedCustomer({
    id: seeded.stripeCustomerId,
    name: seeded.organization.name,
    email: seeded.organization.billingEmail,
    address: TEST_STRIPE_ADDRESS,
  });
}
