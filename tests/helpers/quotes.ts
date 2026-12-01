/**
 * The scenario every admin-quotes spec starts from, shared by the `api` and
 * `browser` projects.
 *
 * A quote only means anything when the database and the fake Stripe server
 * agree: the organization's `stripeCustomerId` is a customer the fake knows,
 * and the course's product is a product the fake can price. `seedQuoteScenario`
 * wires both and hands back the ids a spec needs, including the admin page the
 * Quotes tab lives on.
 *
 * ```ts
 * const { admin, customerId, priceId, adminPagePath } =
 *   await seedQuoteScenario(fake);
 * ```
 */

import type { Page } from "@playwright/test";
import type { Course, Currency } from "@prisma/client";
import type { FakeServices, StripeCustomerSeed } from "../fakes/fake-services";
import { type SeedPrice, seedStripeCourse } from "./courses";
import { prisma } from "./db";
import { type SeededOrganization, seedOrganization } from "./organizations";
import { seedSysAdmin } from "./sysadmin";

/** EUR 500.00 per seat; 10 seats hit the 15% tier with exact cents. */
export const UNIT_AMOUNT = 50_000;

export type QuoteScenario = {
  admin: SeededOrganization;
  organization: SeededOrganization;
  customerId: string;
  course: Course;
  priceId: string;
  adminPagePath: string;
};

export type QuoteScenarioOptions = {
  currency?: Currency;
  prices?: [SeedPrice, ...SeedPrice[]];
  customer?: StripeCustomerSeed;
};

/**
 * A sysadmin, a customer organization known to the fake Stripe server, and a
 * course whose product the fake can price.
 */
export async function seedQuoteScenario(
  fake: FakeServices,
  options: QuoteScenarioOptions = {},
): Promise<QuoteScenario> {
  const {
    currency = "eur",
    prices = [{ amount: UNIT_AMOUNT, currency: "eur" }],
    customer,
  } = options;
  const admin = await seedSysAdmin();
  const customerId = fake.stripe.seedCustomer(customer);
  const organization = await seedOrganization({
    stripeCustomerId: customerId,
    seatAccessPolicy: "INVOICE_FINALIZED",
    currency,
  });
  // Accepted quotes should finalize the generated invoice; the schema default
  // is MANUAL, and the manual-policy spec overrides this back.
  await prisma.organization.update({
    where: { id: organization.organization.id },
    data: { invoiceFinalizationPolicy: "AUTOMATIC" },
  });
  const { course, priceIdIn } = await seedStripeCourse(fake, { prices });
  const priceId = priceIdIn(currency);

  return {
    admin,
    organization,
    customerId,
    course,
    priceId,
    adminPagePath: `/admin/organizations/${organization.organization.id}`,
  };
}

/**
 * Holds the browser's quote PDF request until `release()` runs, the way
 * Stripe keeps it open for seconds while it renders the PDF.
 */
export async function holdQuotePdf(page: Page): Promise<() => void> {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/quotes/*/pdf", async (route) => {
    await held;
    await route.continue();
  });
  return release;
}
