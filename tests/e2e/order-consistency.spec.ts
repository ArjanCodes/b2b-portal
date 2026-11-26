import { disconnectTestDb, seedQuoteScenario } from "../helpers";
import { expect, test } from "../helpers/fixtures";

const SHARED_DATE_FORMAT = /^\d{1,2} [A-Z][a-z]{2} \d{4}$/;

test.afterAll(disconnectTestDb);

test("an empty billing history shows no pagination controls", async ({
  context,
  fake,
  page,
}) => {
  const { organization } = await seedQuoteScenario(fake);
  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/organization/billing-history");

  await expect(page.getByText("No invoices found")).toBeVisible();
  await expect(page.getByText("Rows per page")).toHaveCount(0);
  await expect(page.getByText(/Page \d+ of \d+/)).toHaveCount(0);
});

test("billing history and quotes use customer status names and the shared date format", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  const line = { priceId, quantity: 2 };
  fake.stripe.seedInvoice(customerId, [line]);
  fake.stripe.seedInvoice(customerId, [line], { status: "paid" });
  fake.stripe.seedQuote({ customerId, lines: [line], status: "open" });
  await context.addCookies([organization.sessionCookie]);

  await page.goto("/dashboard/organization/billing-history");
  const rows = page.getByRole("row");

  await expect(rows.filter({ hasText: "In review" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Paid" })).toHaveCount(1);
  await expect(page.getByText("Draft", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Rows per page")).toBeVisible();
  await expect(
    rows.filter({ hasText: "In review" }).getByRole("cell").nth(2),
  ).toHaveText(SHARED_DATE_FORMAT);

  await page.goto("/dashboard/organization/quotes");
  await expect(
    page.getByRole("row").filter({ hasText: "Open" }).getByRole("cell").nth(2),
  ).toHaveText(SHARED_DATE_FORMAT);
});
