import type { Page } from "@playwright/test";
import {
  disconnectTestDb,
  prisma,
  seedOrganization,
  seedQuoteScenario,
  seedStripeCourse,
  UNIT_AMOUNT,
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

const holdServerActions = async (page: Page) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = 0;

  await page.route("**/dashboard/courses/*/order", async (route) => {
    if (route.request().headers()["next-action"]) {
      held += 1;
      await released;
    }
    await route.continue();
  });

  return { release, held: () => held };
};

test("Place Order and Enter are blocked while a quote is being created", async ({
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
  const actions = await holdServerActions(page);

  await page.getByRole("button", { name: "Get a quote" }).click();
  await expect.poll(actions.held).toBe(1);

  const placeOrder = page.getByRole("button", { name: "Place Order" });
  await expect.soft(placeOrder).toBeDisabled();
  await page.getByPlaceholder("A reference or PO number").press("Enter");
  await placeOrder.click({ force: true });

  actions.release();
  await expect(page).toHaveURL("/dashboard/organization/quotes");
  expect(actions.held()).toBe(1);
  expect(fake.stripe.listQuotes(customerId)).toHaveLength(1);
  expect(fake.stripe.listInvoices(customerId)).toEqual([]);
});

test("Get a quote is blocked while an order is being placed", async ({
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
  const actions = await holdServerActions(page);

  await page.getByRole("button", { name: "Place Order" }).click();
  await expect.poll(actions.held).toBe(1);

  const getQuote = page.getByRole("button", { name: "Get a quote" });
  await expect.soft(getQuote).toBeDisabled();
  await getQuote.click({ force: true });

  actions.release();
  await expect(page).toHaveURL(/\/order\/confirmation\//);
  expect(actions.held()).toBe(1);
  expect(fake.stripe.listQuotes(customerId)).toEqual([]);
});

test("the Quotes page summarizes every line of a quote", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, course, priceId } =
    await seedQuoteScenario(fake);
  const second = await seedStripeCourse(fake, {
    prices: [{ amount: UNIT_AMOUNT, currency: "eur" }],
  });
  const multiId = fake.stripe.seedQuote({
    customerId,
    lines: [
      { priceId, quantity: 3 },
      { priceId: second.priceIdIn("eur"), quantity: 2 },
    ],
    status: "open",
  });
  const emptyId = fake.stripe.seedQuote({ customerId, status: "open" });

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard/organization/quotes");

  const rowOf = (quoteId: string) =>
    page
      .getByRole("row")
      .filter({ hasText: fake.stripe.getQuote(quoteId)?.number ?? "" });
  await expect(rowOf(multiId)).toContainText(
    `3 × ${course.name}, 2 × ${second.course.name}`,
  );
  await expect(rowOf(emptyId)).toContainText("No lines");
  await expect(rowOf(emptyId)).not.toContainText("0 ×");
});
