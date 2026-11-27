import type { Page } from "@playwright/test";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  disconnectTestDb,
  holdQuotePdf,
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

  const placeOrder = page.getByRole("button", { name: "Place order" });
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

test("the PDF download shows a loading state within a second", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number;
  if (!number) {
    throw new Error(`Seeded quote ${quoteId} has no number`);
  }
  const release = await holdQuotePdf(page);

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard/organization/quotes");

  const button = page.getByRole("button", {
    name: `Download PDF of quote ${number}`,
  });
  const download = page.waitForEvent("download");
  await button.click();

  await expect(page.getByText("Preparing the quote PDF")).toBeVisible({
    timeout: 1_000,
  });
  await expect(button).toHaveAttribute("aria-busy", "true", { timeout: 1_000 });

  release();
  expect((await download).suggestedFilename()).toBe(`${number}.pdf`);
  await expect(page.getByText("Quote PDF downloaded")).toBeVisible();
  await expect(button).not.toHaveAttribute("aria-busy");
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

test("Place order and Enter are blocked while a quote is being created", async ({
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

  const placeOrder = page.getByRole("button", { name: "Place order" });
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

  await page.getByRole("button", { name: "Place order" }).click();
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

test("a link opens the Accept confirmation, and only confirming accepts the quote", async ({
  context,
  fake,
  page,
}) => {
  const { admin, organization, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number ?? "";

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/organization/quotes?accept=${quoteId}`);

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`Accept quote ${number}`);
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  expect(fake.requestCount(STRIPE_ROUTES.acceptQuote)).toBe(0);

  await dialog.getByRole("button", { name: "Accept quote" }).click();

  await expect(page.getByText("Quote accepted")).toBeVisible();
  await expect(page).toHaveURL("/dashboard/organization/quotes");
  const row = page.getByRole("row").filter({ hasText: number });
  await expect(
    row.getByText("Accepted").filter({ visible: true }),
  ).toBeVisible();
  await expect(row.getByRole("button", { name: "Accept" })).toHaveCount(0);
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("accepted");

  await context.clearCookies();
  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: number.toUpperCase() })
      .getByText("Accepted", { exact: true }),
  ).toBeVisible();
});

test("a link opens the Decline confirmation, cancel keeps the quote, and Decline cancels it", async ({
  context,
  fake,
  page,
}) => {
  const { admin, organization, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number ?? "";

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/organization/quotes?decline=${quoteId}`);

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`Decline quote ${number}`);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL("/dashboard/organization/quotes");
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("open");
  expect(fake.requestCount(STRIPE_ROUTES.cancelQuote)).toBe(0);

  const row = page.getByRole("row").filter({ hasText: number });
  await row.getByRole("button", { name: "Decline" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Decline quote" })
    .click();

  await expect(page.getByText("Quote declined")).toBeVisible();
  await expect(
    row.getByText("Canceled").filter({ visible: true }),
  ).toBeVisible();
  expect(fake.stripe.getQuote(quoteId)?.status).toBe("canceled");

  await context.clearCookies();
  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: number.toUpperCase() })
      .getByText("Canceled", { exact: true }),
  ).toBeVisible();
});

test("a decision on a quote closed meanwhile shows why and refreshes the row", async ({
  context,
  fake,
  page,
}) => {
  const { organization, customerId, priceId } = await seedQuoteScenario(fake);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const number = fake.stripe.getQuote(quoteId)?.number ?? "";

  await context.addCookies([organization.sessionCookie]);
  await page.goto("/dashboard/organization/quotes");
  const row = page.getByRole("row").filter({ hasText: number });
  await row.getByRole("button", { name: "Accept" }).click();

  const quote = fake.stripe.getQuote(quoteId);
  if (quote) quote.status = "canceled";

  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Accept quote" })
    .click();

  await expect(page.getByText("This quote is no longer open")).toBeVisible();
  await expect(
    row.getByText("Canceled").filter({ visible: true }),
  ).toBeVisible();
  await expect(row.getByRole("button", { name: "Accept" })).toHaveCount(0);
  expect(fake.requestCount(STRIPE_ROUTES.acceptQuote)).toBe(0);
});

test("a link to another organization's quote opens nothing", async ({
  context,
  fake,
  page,
}) => {
  const { organization, priceId } = await seedQuoteScenario(fake);
  const otherCustomerId = fake.stripe.seedCustomer();
  await seedOrganization({ stripeCustomerId: otherCustomerId });
  const otherId = fake.stripe.seedQuote({
    customerId: otherCustomerId,
    lines: [{ priceId, quantity: 4 }],
    status: "open",
  });

  await context.addCookies([organization.sessionCookie]);
  await page.goto(`/dashboard/organization/quotes?accept=${otherId}`);

  await expect(page.getByRole("heading", { name: "Quotes" })).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(fake.stripe.getQuote(otherId)?.status).toBe("open");
});
