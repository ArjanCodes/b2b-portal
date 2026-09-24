/**
 * Stripe dashboard links from the admin portal (issue #142).
 *
 * The account id is a runtime-only server secret, so every dashboard URL is
 * built on the server and handed to the browser finished. The sandbox sets
 * `STRIPE_ACCOUNT_ID` to `acct_sandbox`; a link without that segment would send
 * Stripe to whichever account the admin last had open.
 */

import { disconnectTestDb, seedQuoteScenario } from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test.beforeEach(async ({ context }) => {
  await context.route(
    (url) => url.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
});

test("invoice and customer links carry the configured Stripe account", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const invoiceId = fake.stripe.seedInvoice(customerId, [
    { priceId, quantity: 1 },
  ]);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/details`);

  await expect(
    page.getByRole("link", { name: "Stripe customer ID" }),
  ).toHaveAttribute(
    "href",
    `https://dashboard.stripe.com/acct_sandbox/customers/${customerId}`,
  );

  await page.goto(`${adminPagePath}/invoices`);

  await expect(
    page.locator(`a[href$="/invoices/${invoiceId}"]`),
  ).toHaveAttribute(
    "href",
    `https://dashboard.stripe.com/acct_sandbox/invoices/${invoiceId}`,
  );
});
