/**
 * Billing-address sync between Stripe and the local organization.
 *
 * Stripe is the source of truth: billing details are routinely edited straight
 * in the Stripe dashboard, and the order page reads the live customer for its
 * tax country. The organization row is a mirror, and these specs pin both
 * directions of keeping it honest.
 *
 *   - Stripe to app: a `customer.updated` delivery rewrites the whole mirrored
 *     address, so a changed country lands, a field Stripe no longer has is
 *     cleared rather than left behind, and an address removed in Stripe empties
 *     the mirror instead of leaving a stale one that outranks Stripe.
 *   - App to Stripe: the in-app billing form writes to Stripe *and* mirrors the
 *     accepted values locally in the same request. Stripe took the change, so
 *     the mirror may reflect it at once; waiting for the `customer.updated` echo
 *     would leave the dashboard showing the old address for as long as the
 *     webhook takes to arrive (and forever if it is lost).
 *
 * The billing form is driven over HTTP as a Next server action rather than
 * through the browser, which keeps the assertions on the two stores rather than
 * on form widgets. See `tests/api/seat-assignment-race.spec.ts` for the same
 * technique.
 */

import type { APIRequestContext } from "@playwright/test";
import type { FakeServices } from "../fakes/fake-services";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  type SeededOrganization,
  seedOrganization,
  stripeCustomerUpdatedEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

/** Page whose client chunks carry the billing form's server action. */
const BILLING_PAGE = "/dashboard/organization/billing";

/** The address `seedOrganization` writes, which every spec here starts from. */
const SEEDED_ADDRESS = {
  line1: "1 Test Street",
  line2: null,
  city: "Amsterdam",
  state: null,
  postalCode: "1011AB",
  country: "NL",
};

/**
 * Seeds an organization whose Stripe customer actually exists in the fake, so
 * both the billing page and the webhook path can resolve it.
 */
async function seedBillingOrganization(
  fake: FakeServices,
): Promise<SeededOrganization> {
  const stripeCustomerId = fake.stripe.seedCustomer({
    address: {
      line1: SEEDED_ADDRESS.line1,
      city: SEEDED_ADDRESS.city,
      postal_code: SEEDED_ADDRESS.postalCode,
      country: SEEDED_ADDRESS.country,
    },
  });

  return seedOrganization({ stripeCustomerId });
}

/** The mirrored billing address currently stored for an organization. */
async function billingAddressOf(organizationId: string) {
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
  });

  return organization.billingAddress;
}

/**
 * Resolves the runtime id of a server action by export name. Next compiles the
 * reference down to `createServerReference("<hash>", …, "<exportName>")` in the
 * client chunk of the page that uses it, and the hash changes with every build.
 */
async function findServerActionId(
  request: APIRequestContext,
  pagePath: string,
  cookieHeader: string,
  exportName: string,
): Promise<string> {
  const page = await request.get(pagePath, {
    headers: { cookie: cookieHeader },
  });

  expect(page.status()).toBe(200);

  const html = await page.text();
  const chunks = new Set(
    [...html.matchAll(/\/_next\/static\/chunks\/[\w./-]+\.js/g)].map(
      (match) => match[0],
    ),
  );

  const reference = new RegExp(
    `createServerReference\\)?\\("([0-9a-f]+)"[^)]*"${exportName}"`,
  );

  for (const chunk of chunks) {
    const source = await (await request.get(chunk)).text();
    const match = source.match(reference);

    if (match) {
      return match[1];
    }
  }

  throw new Error(
    `Server action "${exportName}" not found in the ${chunks.size} chunks of ${pagePath}`,
  );
}

/** Submits the billing form's server action the way the browser runtime does. */
async function submitBillingForm(
  request: APIRequestContext,
  organization: SeededOrganization,
  input: Record<string, unknown>,
) {
  const actionId = await findServerActionId(
    request,
    BILLING_PAGE,
    organization.cookieHeader,
    "updateBillingInformationAction",
  );

  const response = await request.post(BILLING_PAGE, {
    headers: {
      cookie: organization.cookieHeader,
      "Next-Action": actionId,
      "Content-Type": "text/plain;charset=UTF-8",
    },
    data: JSON.stringify([input]),
  });

  expect(response.status()).toBe(200);
  return response.text();
}

test("customer.updated moves the mirrored billing country", async ({
  fake,
  request,
}) => {
  const seeded = await seedBillingOrganization(fake);

  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(seeded.stripeCustomerId, {
      address: {
        line1: "10 Rue de Rivoli",
        line2: "Batiment B",
        city: "Paris",
        state: "Ile-de-France",
        postal_code: "75001",
        country: "FR",
      },
    }),
  );

  expect(response.status()).toBe(200);

  expect(await billingAddressOf(seeded.organization.id)).toEqual({
    line1: "10 Rue de Rivoli",
    line2: "Batiment B",
    city: "Paris",
    state: "Ile-de-France",
    postalCode: "75001",
    country: "FR",
  });
});

test("customer.updated with a partial address clears the fields Stripe dropped", async ({
  fake,
  request,
}) => {
  const stripeCustomerId = fake.stripe.seedCustomer({
    address: {
      line1: "1 Test Street",
      line2: "Floor 3",
      city: "Amsterdam",
      state: "NH",
      postal_code: "1011AB",
      country: "NL",
    },
  });
  const seeded = await seedOrganization({ stripeCustomerId });

  // Give the mirror the fuller address first, so the partial delivery has
  // something to clear rather than something already empty.
  await prisma.organization.update({
    where: { id: seeded.organization.id },
    data: {
      billingAddress: {
        line1: "1 Test Street",
        line2: "Floor 3",
        city: "Amsterdam",
        state: "NH",
        postalCode: "1011AB",
        country: "NL",
      },
    },
  });

  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(seeded.stripeCustomerId, {
      // What Stripe sends once line2 and state are emptied in its dashboard.
      address: {
        line1: "1 Test Street",
        line2: null,
        city: "Amsterdam",
        state: null,
        postal_code: "1011AB",
        country: "BE",
      },
    }),
  );

  expect(response.status()).toBe(200);

  // The address is mirrored as a whole, never merged: fields Stripe no longer
  // carries must not survive locally, or the mirror would outrank Stripe.
  expect(await billingAddressOf(seeded.organization.id)).toEqual({
    line1: "1 Test Street",
    line2: null,
    city: "Amsterdam",
    state: null,
    postalCode: "1011AB",
    country: "BE",
  });
});

test("customer.updated with the address removed empties the mirror", async ({
  fake,
  request,
}) => {
  const seeded = await seedBillingOrganization(fake);

  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(seeded.stripeCustomerId, { address: null }),
  );

  expect(response.status()).toBe(200);

  // `billingAddress` is a required composite, so "no address" is the empty one
  // a freshly provisioned organization carries, not a null column.
  expect(await billingAddressOf(seeded.organization.id)).toEqual({
    line1: "",
    line2: null,
    city: "",
    state: null,
    postalCode: "",
    country: "",
  });
});

test("customer.updated that says nothing about the address leaves it alone", async ({
  fake,
  request,
}) => {
  const seeded = await seedBillingOrganization(fake);

  // A payload without the key is not Stripe saying "no address"; only an
  // explicit null is. Anything else would let a name-only event wipe the
  // address.
  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(seeded.stripeCustomerId, {
      name: "Renamed Org",
    }),
  );

  expect(response.status()).toBe(200);
  expect(await billingAddressOf(seeded.organization.id)).toEqual(
    SEEDED_ADDRESS,
  );
});

test("the billing form writes the country to Stripe and mirrors it locally", async ({
  fake,
  request,
}) => {
  const seeded = await seedBillingOrganization(fake);

  await submitBillingForm(request, seeded, {
    stripeCustomerId: seeded.stripeCustomerId,
    name: "Acme Belgium",
    billingEmail: "billing@acme.test",
    // Unchanged, so the tax-id branch stays out of this.
    taxId: "",
    address: {
      line1: "12 Grote Markt",
      line2: "",
      city: "Brussels",
      state: "",
      postal_code: "1000",
      country: "BE",
    },
  });

  // Stripe took the change.
  expect(fake.stripe.getCustomer(seeded.stripeCustomerId)?.address).toEqual({
    line1: "12 Grote Markt",
    line2: "",
    city: "Brussels",
    state: "",
    postal_code: "1000",
    country: "BE",
  });

  // And the mirror matches in the same request, without waiting for the
  // `customer.updated` echo, which no webhook has delivered here.
  expect(await billingAddressOf(seeded.organization.id)).toEqual({
    line1: "12 Grote Markt",
    line2: "",
    city: "Brussels",
    state: "",
    postalCode: "1000",
    country: "BE",
  });

  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: seeded.organization.id },
  });
  expect(organization.name).toBe("Acme Belgium");
  expect(organization.billingEmail).toBe("billing@acme.test");
});

test("the echo of a form update is idempotent", async ({ fake, request }) => {
  const seeded = await seedBillingOrganization(fake);

  await submitBillingForm(request, seeded, {
    stripeCustomerId: seeded.stripeCustomerId,
    name: "Acme Belgium",
    billingEmail: "billing@acme.test",
    taxId: "",
    address: {
      line1: "12 Grote Markt",
      line2: "",
      city: "Brussels",
      state: "",
      postal_code: "1000",
      country: "BE",
    },
  });

  const afterForm = await billingAddressOf(seeded.organization.id);

  // Stripe echoes the accepted customer back moments later. The write-through
  // must not disagree with it, or the two paths would fight over the mirror.
  const customer = fake.stripe.getCustomer(seeded.stripeCustomerId);
  const response = await deliverStripeWebhook(
    request,
    stripeCustomerUpdatedEvent(seeded.stripeCustomerId, {
      name: customer?.name,
      email: customer?.email,
      address: customer?.address,
    }),
  );

  expect(response.status()).toBe(200);
  expect(await billingAddressOf(seeded.organization.id)).toEqual(afterForm);
});
