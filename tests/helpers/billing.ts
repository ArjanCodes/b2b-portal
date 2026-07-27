/**
 * Billing identifiers and the one address every seeded organization starts
 * from.
 *
 * Kept in its own module rather than in `./organizations`, so specs that only
 * need the literals (and `./organizations` itself) can import them without
 * pulling in the seeding code or creating a cycle.
 */

import { randomUUID } from "node:crypto";

/**
 * A fake Stripe customer id, unique per call. No Stripe call is made: seeding
 * the matching customer in the fake server is a separate, deliberate step.
 */
export const mintStripeCustomerId = (): string =>
  `cus_test_${randomUUID().replace(/-/g, "")}`;

/** A fake Stripe product id, unique per call. Same deal as the customer id. */
export const mintStripeProductId = (): string =>
  `prod_test_${randomUUID().replace(/-/g, "")}`;

/** The billing address `seedOrganization` writes, in the app's own shape. */
export const TEST_BILLING_ADDRESS = {
  line1: "1 Test Street",
  city: "Amsterdam",
  postalCode: "1011AB",
  country: "NL",
} as const;

/**
 * The same address as Prisma reads it back: `billingAddress` is a composite
 * whose optional fields come back as null rather than absent, so this is what
 * an unchanged mirror must equal.
 */
export const STORED_TEST_BILLING_ADDRESS = {
  ...TEST_BILLING_ADDRESS,
  line2: null,
  state: null,
};

/** The same address in Stripe's shape, for `fake.stripe.seedCustomer`. */
export const TEST_STRIPE_ADDRESS = {
  line1: TEST_BILLING_ADDRESS.line1,
  city: TEST_BILLING_ADDRESS.city,
  postal_code: TEST_BILLING_ADDRESS.postalCode,
  country: TEST_BILLING_ADDRESS.country,
};

/** A valid Dutch VAT id, accepted by the signup form's format check. */
export const TEST_VAT_ID = "NL856597971B01";
