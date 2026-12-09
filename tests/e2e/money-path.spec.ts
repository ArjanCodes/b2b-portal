import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import type { Currency, SeatAccessPolicy } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import { STRIPE_ROUTES } from "../fakes/routes";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  mintStripeCustomerId,
  prisma,
  type SeedPrice,
  seatsFor,
  seedOrganization,
  seedStripeCourse,
  stripeInvoiceEvent,
  TEST_STRIPE_ADDRESS,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

// Amounts are literal strings, not recomputed with the app's pricing helpers:
// a spec that imported them would agree with any refactor, including a wrong
// one. The order page reads the billing country from the Stripe customer, not
// the organization, so the tax regime is seeded on the fake customer.

test.afterAll(disconnectTestDb);

// Every tier's amounts stay exact in cents at this price.
const UNIT_PRICE_CENTS = 25_000;

async function seedOrderableCourse(
  fake: FakeServices,
  options: {
    country: string;
    vatId?: string;
    seatAccessPolicy?: SeatAccessPolicy;
    currency?: Currency;
    prices?: [SeedPrice, ...SeedPrice[]];
  },
) {
  const {
    currency = "eur",
    prices = [{ amount: UNIT_PRICE_CENTS, currency: "eur" }],
  } = options;
  const stripeCustomerId = mintStripeCustomerId();

  const seeded = await seedOrganization({
    stripeCustomerId,
    seatAccessPolicy: options.seatAccessPolicy ?? "INVOICE_FINALIZED",
    currency,
  });

  // The catalog and seats pages open the onboarding tour for an admin who has
  // never seen it, and its overlay swallows clicks. This journey is about the
  // money path, not about onboarding, so the admin arrives having taken both
  // tours already.
  await prisma.user.update({
    where: { id: seeded.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  const { course, priceIdIn } = await seedStripeCourse(fake, { prices });

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: seeded.organization.name,
    email: seeded.organization.billingEmail,
    address: { ...TEST_STRIPE_ADDRESS, country: options.country },
  });
  if (options.vatId) {
    const response = await fetch(
      `${fake.stripeUrl}/v1/customers/${stripeCustomerId}/tax_ids`,
      {
        method: "POST",
        headers: { Authorization: "Bearer sk_test_fake" },
        body: new URLSearchParams({ type: "eu_vat", value: options.vatId }),
      },
    );
    expect(response.ok).toBe(true);
  }

  return {
    ...seeded,
    course,
    priceId: priceIdIn(currency),
    priceIdIn,
    productId: course.stripeProductId,
    orderUrl: `/dashboard/courses/${course.id}/order`,
    seatsUrl: `/dashboard/courses/${course.id}/seats`,
  };
}

function breakdownRows(page: Page, courseId: string): Locator {
  return page.locator(
    `#purchase_${courseId}_breakdown > li:not([aria-hidden])`,
  );
}

async function expectRow(row: Locator, label: string, amount: string) {
  await expect(row.locator("span").first()).toHaveText(label);
  await expect(row.locator("span").last()).toHaveText(amount);
}

type BreakdownExpectation = {
  lineItemLabel: string;
  lineItem: string;
  /** Left out when no discount applies: the row is then hidden. */
  discount?: { label: string; amount: string };
  subtotal: string;
  taxLabel: string;
  tax: string;
  total: string;
};

async function expectBreakdown(
  page: Page,
  courseId: string,
  expected: BreakdownExpectation,
) {
  const rows = breakdownRows(page, courseId);
  const amounts = [
    [expected.lineItemLabel, expected.lineItem],
    ...(expected.discount
      ? [[expected.discount.label, expected.discount.amount]]
      : []),
    ["Subtotal", expected.subtotal],
    [expected.taxLabel, expected.tax],
    ["Total", expected.total],
  ];

  await expect(rows).toHaveCount(amounts.length + 1);
  for (const [index, [label, amount]] of amounts.entries()) {
    await expectRow(rows.nth(index + 1), label, amount);
  }
}

async function setQuantity(page: Page, quantity: number) {
  await page.getByLabel("Number of seats").fill(String(quantity));
}

test("an approved admin orders seats, is invoiced, and gets the seats on fulfillment", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, { country: "NL" });
  const reference = `PO-${randomUUID().slice(0, 8)}`;

  await context.addCookies([seeded.sessionCookie]);

  await page.goto("/dashboard/courses");
  await page.locator(`#purchase_${seeded.course.id}`).click();
  await expect(page).toHaveURL(seeded.orderUrl);
  await expect(
    page.getByRole("heading", { name: seeded.course.name }),
  ).toBeVisible();

  await page.getByRole("button", { name: "5", exact: true }).click();
  await expect(page.getByLabel("Number of seats")).toHaveValue("5");
  await expect(page.getByText("You save €25.00 per seat!")).toBeVisible();

  await page.getByLabel("Reference").fill(reference);
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Order created successfully")).toBeVisible();

  const invoices = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoices).toHaveLength(1);

  const invoice = invoices[0];
  expect(invoice.status).toBe("draft");
  expect(invoice.auto_advance).toBe(false);
  expect(invoice.description).toBe(`5 x ${seeded.course.name}`);
  expect(invoice.custom_fields).toEqual([
    { name: "Reference", value: reference },
  ]);
  expect(invoice.automatic_tax).toBe(true);
  expect(invoice.lines).toHaveLength(1);
  expect(invoice.lines[0].quantity).toBe(5);
  expect(invoice.lines[0].unit_amount).toBe(UNIT_PRICE_CENTS);
  expect(invoice.lines[0].currency).toBe("eur");

  expect(fake.requestCount(STRIPE_ROUTES.createInvoice)).toBe(1);
  expect(fake.requestCount(STRIPE_ROUTES.addInvoiceLines)).toBe(1);

  // The server picked the discount independently of the preview; the coupon it
  // attached is what pins the two implementations to the same 10%.
  expect(invoice.coupon).toBe("org-discount-10");
  expect(fake.stripe.getCoupon("org-discount-10")?.percent_off).toBe(10);

  await expect(page).toHaveURL(
    `${seeded.orderUrl}/confirmation/${invoice.id.replace("in_", "")}`,
  );
  await expect(
    page.getByRole("heading", { name: "Order received" }),
  ).toBeVisible();
  await expect(page.getByText("In review", { exact: true })).toBeVisible();

  // The invoice is left as a draft (`invoiceFinalizationPolicy: MANUAL`), so
  // Stripe has not assigned a number yet: the row is hidden.
  expect(invoice.number).toBeNull();
  await expect(page.getByText("Order number:", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "View billing history" }),
  ).toBeVisible();

  // The description is Stripe's, not the app's; only the quantity and the
  // amount are the app's contract here.
  const items = page
    .getByRole("heading", { name: "Items:" })
    .locator("xpath=following-sibling::ul");

  const itemRow = items.locator("li").filter({ hasText: seeded.course.name });
  await expect(itemRow).toContainText("x 5");
  await expect(itemRow.locator("span").last()).toHaveText("€1,250.00");

  const discountRow = items.locator("li").filter({ hasText: "Discount" });
  await expect(discountRow.locator("span").last()).toHaveText("- €125.00");

  const taxRow = items.locator("li").filter({ hasText: "Tax" });
  await expect(taxRow.locator("span").last()).toHaveText("€236.25");

  await expect(
    page
      .getByText("Total:", { exact: true })
      .locator("xpath=following-sibling::span"),
  ).toHaveText("€1,361.25");

  const response = await deliverStripeWebhook(
    page.request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoice.id,
      customerId: seeded.stripeCustomerId,
      lines: [
        { priceId: seeded.priceId, productId: seeded.productId, quantity: 5 },
      ],
    }),
  );
  expect(response.status()).toBe(200);

  const seats = await seatsFor(seeded.organization.id, seeded.course.id);
  expect(seats).toHaveLength(5);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoice.id);
  }

  await page.goto(seeded.seatsUrl);
  await expect(page.getByText("5 of 5 seats free")).toBeVisible();
});

/**
 * The tier boundaries belong to the unit tests of the pricing rules. These two
 * rows only prove the preview recomputes as the quantity changes.
 */
const VOLUME_TIER_CASES: ({ quantity: number } & BreakdownExpectation)[] = [
  {
    quantity: 4,
    lineItemLabel: ", 4 seats (excl. tax)",
    lineItem: "€1,000.00",
    subtotal: "€1,000.00",
    taxLabel: "Tax (21%)",
    tax: "€210.00",
    total: "€1,210.00",
  },
  {
    quantity: 25,
    lineItemLabel: ", 25 seats (excl. tax)",
    lineItem: "€6,250.00",
    discount: { label: "Volume Discount (20%)", amount: "-€1,250.00" },
    subtotal: "€5,000.00",
    taxLabel: "Tax (21%)",
    tax: "€1,050.00",
    total: "€6,050.00",
  },
];

test("editing the quantity updates the price preview", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, { country: "NL" });

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);

  for (const expectation of VOLUME_TIER_CASES) {
    await setQuantity(page, expectation.quantity);

    await expectBreakdown(page, seeded.course.id, {
      ...expectation,
      lineItemLabel: `${seeded.course.name}${expectation.lineItemLabel}`,
    });
  }

  expect(fake.requestCount(STRIPE_ROUTES.createInvoice)).toBe(0);
});

/**
 * The rates and labels of each tax regime belong to the unit tests. This proves
 * the order page takes the regime from the Stripe customer's country and VAT
 * ID: a German consumer pays German VAT, a German business is reverse-charged.
 */
test("the order page applies the tax regime of the customer's country and VAT ID", async ({
  context,
  fake,
  page,
}) => {
  const consumer = await seedOrderableCourse(fake, { country: "DE" });

  await context.addCookies([consumer.sessionCookie]);
  await page.goto(consumer.orderUrl);

  await expect(page.getByLabel("Number of seats")).toHaveValue("2");

  await expectBreakdown(page, consumer.course.id, {
    lineItemLabel: `${consumer.course.name}, 2 seats (excl. tax)`,
    lineItem: "€500.00",
    subtotal: "€500.00",
    taxLabel: "Tax (19%)",
    tax: "€95.00",
    total: "€595.00",
  });
  await expect(page.getByText("Germany", { exact: true })).toBeVisible();

  const business = await seedOrderableCourse(fake, {
    country: "DE",
    vatId: "DE123456789",
  });

  await context.clearCookies();
  await context.addCookies([business.sessionCookie]);
  await page.goto(business.orderUrl);

  await expect(page.getByLabel("Number of seats")).toHaveValue("2");

  await expectBreakdown(page, business.course.id, {
    lineItemLabel: `${business.course.name}, 2 seats`,
    lineItem: "€500.00",
    subtotal: "€500.00",
    taxLabel: "Reverse charge (VAT 0%)",
    tax: "€0.00",
    total: "€500.00",
  });
});

test("no promotion code can be entered while the promo code feature flag is off", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, { country: "NL" });

  const couponId = fake.stripe.seedCoupon({ percentOff: 30, name: "30% off" });
  fake.stripe.seedPromotionCode({ code: "MONEYPATH30", couponId });

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);

  // `config.featureFlags.promoCodeEnabled` is false, so `CreateOrderForm` never
  // renders `PromoCode`. With no way to enter a code, the promo branch of the
  // pricing (and of `createOrderAction`) is unreachable from the browser: the
  // seeded code below is never looked up.
  await expect(page.getByLabel("Promotion Code")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Apply" })).toHaveCount(0);
  expect(fake.requestCount(STRIPE_ROUTES.listPromotionCodes)).toBe(0);
});

test("a failed invoice creation leaves no order, no invoice and no seats", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, { country: "NL" });

  await context.addCookies([seeded.sessionCookie]);
  await page.goto(seeded.orderUrl);
  await setQuantity(page, 5);

  fake.failNext(STRIPE_ROUTES.createInvoice, 1, 500);

  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page.getByText("Failed to create order")).toBeVisible();
  await expect(page).toHaveURL(seeded.orderUrl);
  await expect(
    page.getByRole("heading", { name: /^Order (received|confirmed)$/ }),
  ).toHaveCount(0);

  expect(fake.lastRequest(STRIPE_ROUTES.createInvoice)?.injectedFailure).toBe(
    true,
  );
  expect(fake.requestCount(STRIPE_ROUTES.addInvoiceLines)).toBe(0);
  expect(fake.stripe.listInvoices(seeded.stripeCustomerId)).toHaveLength(0);

  expect(await seatsFor(seeded.organization.id, seeded.course.id)).toHaveLength(
    0,
  );

  await expect(page.getByRole("button", { name: "Place order" })).toBeEnabled();
});

const USD_UNIT_PRICE_CENTS = 30_000;

const DUAL_PRICES: [SeedPrice, ...SeedPrice[]] = [
  { amount: UNIT_PRICE_CENTS, currency: "eur" },
  { amount: USD_UNIT_PRICE_CENTS, currency: "usd" },
];

test("a USD organization orders in dollars and gets the seats on fulfillment", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, {
    country: "US",
    currency: "usd",
    prices: DUAL_PRICES,
  });
  const { course: eurOnly } = await seedStripeCourse(fake, {
    prices: [{ amount: UNIT_PRICE_CENTS, currency: "eur" }],
  });

  await context.addCookies([seeded.sessionCookie]);

  await page.goto("/dashboard/courses");
  await expect(page.locator(`#purchase_${eurOnly.id}`)).toHaveCount(0);
  await page.locator(`#purchase_${seeded.course.id}`).click();
  await expect(page).toHaveURL(seeded.orderUrl);

  await expect(page.getByText("$300.00", { exact: true })).toBeVisible();
  await expectBreakdown(page, seeded.course.id, {
    lineItemLabel: `${seeded.course.name}, 2 seats`,
    lineItem: "$600.00",
    subtotal: "$600.00",
    taxLabel: "Zero-rated (VAT 0%)",
    tax: "$0.00",
    total: "$600.00",
  });

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Order created successfully")).toBeVisible();

  const invoices = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoices).toHaveLength(1);

  const [invoice] = invoices;
  expect(invoice.currency).toBe("usd");
  expect(invoice.payment_method_types).toEqual(["card", "link"]);
  expect(invoice.lines).toHaveLength(1);
  expect(invoice.lines[0].price).toBe(seeded.priceIdIn("usd"));
  expect(invoice.lines[0].unit_amount).toBe(USD_UNIT_PRICE_CENTS);

  const response = await deliverStripeWebhook(
    page.request,
    stripeInvoiceEvent({
      type: "invoice.finalized",
      invoiceId: invoice.id,
      customerId: seeded.stripeCustomerId,
      lines: [
        {
          priceId: seeded.priceIdIn("usd"),
          productId: seeded.productId,
          quantity: 2,
        },
      ],
    }),
  );
  expect(response.status()).toBe(200);

  const seats = await seatsFor(seeded.organization.id, seeded.course.id);
  expect(seats).toHaveLength(2);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoice.id);
  }
});
