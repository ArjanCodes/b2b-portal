import type { FakeServices } from "../fakes/fake-services";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  holdQuotePdf,
  prisma,
  seatsFor,
  seedCourse,
  seedQuoteScenario,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
  UNIT_AMOUNT,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

test.afterAll(disconnectTestDb);

test("sysadmin creates a quote from the Quotes tab and sees it listed as Open", async ({
  context,
  fake,
  page,
}) => {
  const { admin, course, adminPagePath } = await seedQuoteScenario(fake, {
    customer: { address: TEST_STRIPE_ADDRESS },
  });
  const { course: archivedCourse } = await seedCourse({
    prices: [{ amount: UNIT_AMOUNT, currency: "eur" }],
  });
  await prisma.course.update({
    where: { id: archivedCourse.id },
    data: { archived: true },
  });

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();

  // The promo code field hides behind the (off) promo flag, and archived
  // courses are not offered.
  await expect(page.getByLabel("Promo code (optional)")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Course" }).click();
  await expect(
    page.getByRole("option", { name: archivedCourse.name }),
  ).toHaveCount(0);
  await page.getByRole("option", { name: course.name }).click();
  await page.getByLabel("Seats").fill("10");
  // 10 x EUR 500.00 minus the 15% volume tier, plus 21% Dutch VAT, as Stripe Tax charges it.
  await expect(page.getByText("Total €5,142.50")).toBeVisible();
  await expect(page.getByText("Tax (21%) €892.50")).toBeVisible();
  await page.getByRole("button", { name: "Create quote" }).click();

  const row = page.getByRole("listitem").filter({ hasText: "€5,142.50" });
  await expect(row).toBeVisible();
  await expect(row.getByText("Open", { exact: true })).toBeVisible();
});

test("a failed quote finalize shows Stripe's message and leaves no draft behind", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, course, adminPagePath } =
    await seedQuoteScenario(fake);
  const stripeMessage =
    "To use quotes in livemode with one-time prices, you'll need to upgrade to Invoicing Plus.";
  fake.failNext(STRIPE_ROUTES.finalizeQuote, 1, 400, stripeMessage);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();
  await page.getByRole("combobox", { name: "Course" }).click();
  await page.getByRole("option", { name: course.name }).click();
  await page.getByLabel("Seats").fill("10");
  await page.getByRole("button", { name: "Create quote" }).click();

  await expect(page.getByText(stripeMessage)).toBeVisible();

  const quotes = fake.stripe.listQuotes(customerId);
  expect(quotes).toHaveLength(1);
  expect(quotes[0]?.status).toBe("canceled");
});

test("sysadmin records acceptance and the generated invoice fulfills seats", async ({
  context,
  fake,
  page,
  request,
}) => {
  const scenario = await seedQuoteScenario(fake);
  const { admin, organization, customerId, course, priceId, adminPagePath } =
    scenario;

  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  const quoteNumber = fake.stripe.getQuote(quoteId)?.number;
  if (!quoteNumber) {
    throw new Error(`Seeded quote ${quoteId} has no number`);
  }

  await page.getByRole("button", { name: "Accept" }).click();

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(quoteNumber.toUpperCase());
  await expect(dialog).toContainText(organization.organization.name);
  await dialog.getByRole("button", { name: "Accept quote" }).click();

  const row = page.getByRole("listitem").filter({ hasText: quoteNumber });
  await expect(row).toContainText("Accepted");

  // Acceptance generated an invoice and the app finalized it; the finalized
  // webhook then walks the existing fulfillment pipeline into seats.
  const invoiceId = fake.stripe.getQuote(quoteId)?.invoice;
  expect(invoiceId).toBeTruthy();

  const webhook = await deliverStripeWebhook(
    request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoiceId as string,
      customerId,
      lines: [{ priceId, productId: course.stripeProductId, quantity: 3 }],
    }),
  );
  expect(webhook.status()).toBe(200);

  const seats = await seatsFor(organization.organization.id, course.id);
  expect(seats).toHaveLength(3);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoiceId);
  }
});

const USD_UNIT_AMOUNT = 149_900;

const seedUsdQuoteScenario = (fake: FakeServices) =>
  seedQuoteScenario(fake, {
    currency: "usd",
    prices: [
      { amount: UNIT_AMOUNT, currency: "eur" },
      { amount: USD_UNIT_AMOUNT, currency: "usd" },
    ],
  });

test("sysadmin creates a USD quote for a USD organization", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, course, priceId, adminPagePath } =
    await seedUsdQuoteScenario(fake);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();
  await page.getByRole("combobox", { name: "Course" }).click();
  await page
    .getByRole("option", { name: `${course.name} · $1,499.00` })
    .click();
  await expect(page.getByRole("combobox", { name: "Course" })).toContainText(
    "$1,499.00",
  );
  await page.getByLabel("Seats").fill("10");
  await page.getByRole("button", { name: "Create quote" }).click();

  const row = page.getByRole("listitem").filter({ hasText: "$12,741.50" });
  await expect(row).toBeVisible();
  await expect(row.getByText("Open", { exact: true })).toBeVisible();

  const quotes = fake.stripe.listQuotes(customerId);
  expect(quotes).toHaveLength(1);
  expect(quotes[0].currency).toBe("usd");
  expect(quotes[0].lines.map((line) => line.price)).toEqual([priceId]);
});

test("accepting a USD quote yields a USD invoice", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, priceId, adminPagePath } =
    await seedUsdQuoteScenario(fake);

  const quoteId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const quoteNumber = fake.stripe.getQuote(quoteId)?.number;
  if (!quoteNumber) {
    throw new Error(`Seeded quote ${quoteId} has no number`);
  }

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  const row = page.getByRole("listitem").filter({ hasText: quoteNumber });
  await expect(row).toContainText("$4,497.00");

  await page.getByRole("button", { name: "Accept" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Accept quote" })
    .click();
  await expect(row).toContainText("Accepted");

  const invoiceId = fake.stripe.getQuote(quoteId)?.invoice;
  if (!invoiceId) {
    throw new Error(`Accepted quote ${quoteId} has no invoice`);
  }

  const invoice = fake.stripe.getInvoice(invoiceId);
  expect(invoice?.currency).toBe("usd");
  expect(invoice?.lines.map((line) => [line.price, line.quantity])).toEqual([
    [priceId, 3],
  ]);
});

test("sysadmin switches the quote currency from the dialog", async ({
  context,
  fake,
  page,
}) => {
  const { admin, organization, course, adminPagePath } =
    await seedQuoteScenario(fake, {
      prices: [
        { amount: UNIT_AMOUNT, currency: "eur" },
        { amount: USD_UNIT_AMOUNT, currency: "usd" },
      ],
    });
  await seedCourse({
    name: `AAA First Course ${organization.organization.id}`,
    prices: [
      { amount: UNIT_AMOUNT, currency: "eur" },
      { amount: USD_UNIT_AMOUNT, currency: "usd" },
    ],
  });

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();
  const courseSelect = page.getByRole("combobox", { name: "Course" });
  await courseSelect.click();
  await page.getByRole("option", { name: course.name }).click();
  await expect(courseSelect).toContainText(course.name);

  const currency = page.getByRole("radiogroup", { name: "Billing currency" });
  const usd = currency.getByRole("radio", { name: /USD/ });
  await expect(usd).toBeEnabled();
  await usd.click();
  await expect(usd).toHaveAttribute("aria-checked", "true");

  await expect(courseSelect).toContainText("$1,499.00");
  await expect(courseSelect).toContainText(course.name);
  await courseSelect.click();
  await expect(
    page.getByRole("option", { name: `${course.name} · $1,499.00` }),
  ).toBeVisible();

  await expect
    .poll(async () => {
      const updated = await prisma.organization.findUniqueOrThrow({
        where: { id: organization.organization.id },
      });
      return updated.currency;
    })
    .toBe("usd");
});

test("the quote dialog shows why the currency is locked", async ({
  context,
  fake,
  page,
}) => {
  const { admin, course, adminPagePath } = await seedQuoteScenario(fake);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();
  await page.getByRole("combobox", { name: "Course" }).click();
  await page.getByRole("option", { name: course.name }).click();
  await page.getByLabel("Seats").fill("10");
  await page.getByRole("button", { name: "Create quote" }).click();

  const row = page.getByRole("listitem").filter({ hasText: "€4,250.00" });
  await expect(row).toBeVisible();

  await page.getByRole("button", { name: "New quote" }).click();
  await expect(page.getByText("Locked to EUR by an open quote.")).toBeVisible();
  await expect(page.getByRole("link", { name: "View quote" })).toHaveAttribute(
    "href",
    /\/quotes\/.+/,
  );
  await expect(
    page
      .getByRole("radiogroup", { name: "Billing currency" })
      .getByRole("radio", { name: /USD/ }),
  ).toBeDisabled();
});

test("a one-time discount shows in the quote summary", async ({
  context,
  fake,
  page,
}) => {
  const { admin, course, adminPagePath } = await seedQuoteScenario(fake);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  await page.getByRole("button", { name: "New quote" }).click();
  await page.getByRole("combobox", { name: "Course" }).click();
  await page.getByRole("option", { name: course.name }).click();
  await expect(page.getByText(/^Total /)).toBeVisible();

  await page.getByLabel("Discount").fill("10");

  await expect(page.getByText(/10% one-time discount/)).toBeVisible();
});

test("finalized quotes offer a PDF download and drafts do not", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const lines = [{ priceId, quantity: 3 }];
  const openId = fake.stripe.seedQuote({ customerId, lines, status: "open" });
  fake.stripe.seedQuote({ customerId, lines, status: "draft" });
  const openNumber = fake.stripe.getQuote(openId)?.number;
  if (!openNumber) {
    throw new Error(`Seeded quote ${openId} has no number`);
  }

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes?status=all`);

  const openRow = page.getByRole("listitem").filter({ hasText: openNumber });
  const button = openRow.getByRole("button", { name: "Download PDF" });

  const draftRow = page.getByRole("listitem").filter({ hasText: "Draft" });
  await expect(draftRow).toHaveCount(1);
  await expect(
    draftRow.getByRole("button", { name: "Download PDF" }),
  ).toHaveCount(0);

  const downloadPromise = page.waitForEvent("download");
  await button.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`${openNumber}.pdf`);
  expect(fake.requestCount(STRIPE_ROUTES.getQuotePdf)).toBe(1);
});

test("the PDF download shows a loading state within a second", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const openId = fake.stripe.seedQuote({
    customerId,
    lines: [{ priceId, quantity: 3 }],
    status: "open",
  });
  const openNumber = fake.stripe.getQuote(openId)?.number;
  if (!openNumber) {
    throw new Error(`Seeded quote ${openId} has no number`);
  }
  const release = await holdQuotePdf(page);

  await context.addCookies([admin.sessionCookie]);
  await page.goto(`${adminPagePath}/quotes`);

  const button = page
    .getByRole("listitem")
    .filter({ hasText: openNumber })
    .getByRole("button", { name: "Download PDF" });
  const download = page.waitForEvent("download");
  await button.click();

  await expect(page.getByText("Preparing the quote PDF")).toBeVisible({
    timeout: 1_000,
  });
  await expect(button).toHaveAttribute("aria-busy", "true", { timeout: 1_000 });

  release();
  expect((await download).suggestedFilename()).toBe(`${openNumber}.pdf`);
  await expect(page.getByText("Quote PDF downloaded")).toBeVisible();
  await expect(button).not.toHaveAttribute("aria-busy");
});

test("a failed PDF download shows the Stripe error and stays on the list", async ({
  context,
  fake,
  page,
}) => {
  const { admin, customerId, priceId, adminPagePath } =
    await seedQuoteScenario(fake);
  const lines = [{ priceId, quantity: 3 }];
  const openId = fake.stripe.seedQuote({ customerId, lines, status: "open" });
  const openNumber = fake.stripe.getQuote(openId)?.number;
  if (!openNumber) {
    throw new Error(`Seeded quote ${openId} has no number`);
  }
  fake.failNext(STRIPE_ROUTES.getQuotePdf, 1, 400, "Stripe is unavailable.");

  await context.addCookies([admin.sessionCookie]);
  const listPath = `${adminPagePath}/quotes`;
  await page.goto(listPath);

  let downloaded = false;
  page.on("download", () => {
    downloaded = true;
  });
  await page
    .getByRole("listitem")
    .filter({ hasText: openNumber })
    .getByRole("button", { name: "Download PDF" })
    .click();

  await expect(
    page.getByText("Could not download the quote PDF: Stripe is unavailable."),
  ).toBeVisible();
  expect(downloaded).toBe(false);
  expect(new URL(page.url()).pathname).toBe(listPath);
  expect(context.pages()).toHaveLength(1);
});
