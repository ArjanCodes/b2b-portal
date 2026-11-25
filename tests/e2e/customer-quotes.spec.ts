import {
  disconnectTestDb,
  prisma,
  seedOrganization,
  seedQuoteScenario,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("a customer gets a quote from the order page and downloads its PDF", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, course } = await seedQuoteScenario(fake);
  await prisma.user.update({
    where: { id: organization.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/courses/${course.id}/order`);

  const placeOrder = page.getByRole("button", { name: "Place Order" });
  const getQuote = page.getByRole("button", { name: "Get a quote" });
  await expect(placeOrder).toHaveClass(/bg-primary/);
  await expect(getQuote).not.toHaveClass(/bg-primary/);

  await page.getByPlaceholder("Quantity").fill("10");
  await getQuote.click();

  await expect(page).toHaveURL("/dashboard/organization/quotes");
  const [quote] = fake.stripe.listQuotes(customerId);
  expect(quote.status).toBe("open");

  // 10 x EUR 500.00 minus the 15% volume tier, same as a direct order.
  const row = page.getByRole("row").filter({ hasText: quote.number ?? "" });
  await expect(row).toContainText(`10 × ${course.name}`);
  await expect(row).toContainText("€4,250.00");

  const download = page.waitForEvent("download");
  await row.getByRole("button", { name: /Download PDF/ }).click();
  expect((await download).suggestedFilename()).toBe(`${quote.number}.pdf`);
});

test("the Quotes page lists only the organization's own quotes", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  const ownId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const otherCustomerId = fake.stripe.seedCustomer();
  await seedOrganization({ stripeCustomerId: otherCustomerId });
  const otherId = fake.stripe.seedQuote({
    customerId: otherCustomerId,
    lines: [{ priceId, quantity: 4 }],
    status: "open",
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard/organization/quotes");

  await expect(
    page.getByText(fake.stripe.getQuote(ownId)?.number ?? ""),
  ).toBeVisible();
  await expect(
    page.getByText(fake.stripe.getQuote(otherId)?.number ?? ""),
  ).toHaveCount(0);
});
