import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import type { SeatAccessPolicy } from "@prisma/client";
import type { FakeServices } from "../fakes/fake-services";
import {
  deliverStripeWebhook,
  disconnectTestDb,
  prisma,
  seedCourse,
  seedOrganization,
  stripeInvoiceEvent,
} from "../helpers";
import { expect, test } from "../helpers/fixtures";

/**
 * The money path in a browser: catalog, price preview, invoice, confirmation
 * and the seats the fulfillment webhook grants.
 *
 * The price preview is computed client-side (`buildOrderPricing`) while the
 * invoice is priced server-side (`constructInvoice` picking a Stripe coupon),
 * so every amount here is asserted as a literal string rather than recomputed
 * from the same helpers the app uses: a spec that imported the pricing module
 * would agree with any refactor, including a wrong one.
 *
 * Two details drive the seeding:
 *
 * - the order page reads the billing country from the *Stripe customer*
 *   (`customer.address.country`), not from `Organization.billingAddress`, so
 *   the tax regime is seeded on the fake customer;
 * - the invoice line price comes from the fake product's default price while
 *   the preview uses the course's base-currency price row, so both are seeded
 *   with the same unit amount and currency; a mismatch would show up as a
 *   confirmation total that disagrees with the preview.
 */

test.afterAll(disconnectTestDb);

/** €250.00 per seat. Chosen so every tier's amounts stay exact in cents. */
const UNIT_PRICE_CENTS = 25_000;

/**
 * An approved organization, its Stripe customer, and a course orderable by it,
 * with every id lined up across the database and the fake Stripe server: the
 * order page retrieves the customer by id and the product by the course's
 * `stripeProductId`, and the fulfillment webhook resolves the organization back
 * from the same customer id.
 */
async function seedOrderableCourse(
  fake: FakeServices,
  options: {
    /** Billing country on the Stripe customer; drives the tax regime. */
    country: string;
    seatAccessPolicy?: SeatAccessPolicy;
  },
) {
  const stripeCustomerId = `cus_test_${randomUUID().replace(/-/g, "")}`;

  const seeded = await seedOrganization({
    stripeCustomerId,
    seatAccessPolicy: options.seatAccessPolicy ?? "INVOICE_FINALIZED",
  });

  // The catalog and seats pages open the onboarding tour for an admin who has
  // never seen it, and its overlay swallows clicks. This journey is about the
  // money path, not about onboarding, so the admin arrives having taken both
  // tours already.
  await prisma.user.update({
    where: { id: seeded.admin.id },
    data: { completedOnboardingTours: ["ORDER", "SEAT"] },
  });

  const { course } = await seedCourse({
    prices: [{ amount: UNIT_PRICE_CENTS, currency: "eur" }],
  });

  fake.stripe.seedCustomer({
    id: stripeCustomerId,
    name: seeded.organization.name,
    email: seeded.organization.billingEmail,
    address: {
      line1: "1 Test Street",
      city: "Amsterdam",
      postal_code: "1011AB",
      country: options.country,
    },
  });

  const { priceId } = fake.stripe.seedProduct({
    id: course.stripeProductId,
    name: course.name,
    currency: "eur",
    unitAmount: UNIT_PRICE_CENTS,
  });

  return {
    ...seeded,
    course,
    priceId,
    productId: course.stripeProductId,
    orderUrl: `/dashboard/courses/${course.id}/order`,
    seatsUrl: `/dashboard/courses/${course.id}/seats`,
  };
}

/** The price-breakdown rows, in render order (`price-breakdown.tsx`). */
const BREAKDOWN_ROW = {
  lineItem: 1,
  discount: 2,
  subtotal: 3,
  tax: 4,
  total: 5,
} as const;

function breakdownRow(page: Page, courseId: string, index: number): Locator {
  return page.locator(`#purchase_${courseId}_breakdown > li`).nth(index);
}

/** Asserts a breakdown row's label and its amount, both exactly. */
async function expectRow(row: Locator, label: string, amount: string) {
  await expect(row.locator("span").first()).toHaveText(label);
  await expect(row.locator("span").last()).toHaveText(amount);
}

type BreakdownExpectation = {
  /** Full label of the line-item row, including the `(excl. tax)` suffix. */
  lineItemLabel: string;
  lineItem: string;
  discountLabel: string;
  discount: string;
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
  const row = (index: number) => breakdownRow(page, courseId, index);

  await expectRow(
    row(BREAKDOWN_ROW.lineItem),
    expected.lineItemLabel,
    expected.lineItem,
  );
  await expectRow(
    row(BREAKDOWN_ROW.discount),
    expected.discountLabel,
    expected.discount,
  );
  await expectRow(row(BREAKDOWN_ROW.subtotal), "Subtotal", expected.subtotal);
  await expectRow(row(BREAKDOWN_ROW.tax), expected.taxLabel, expected.tax);
  await expectRow(row(BREAKDOWN_ROW.total), "Total", expected.total);
}

/** Types a quantity into the number field, the way a custom amount is entered. */
async function setQuantity(page: Page, quantity: number) {
  await page.getByLabel("Quantity").fill(String(quantity));
}

test("an approved admin orders seats, is invoiced, and gets the seats on fulfillment", async ({
  context,
  fake,
  page,
}) => {
  const seeded = await seedOrderableCourse(fake, { country: "NL" });
  const reference = `PO-${randomUUID().slice(0, 8)}`;

  await context.addCookies([seeded.sessionCookie]);

  // 1. The catalog is where an order starts.
  await page.goto("/dashboard/courses");
  await page.locator(`#purchase_${seeded.course.id}`).click();
  await expect(page).toHaveURL(seeded.orderUrl);
  await expect(
    page.getByRole("heading", { name: seeded.course.name }),
  ).toBeVisible();

  // 2. The preview reacts to the quantity. Five seats cross the first volume
  // tier, so the unit price is struck through and the saving is shown.
  await page.getByRole("button", { name: "5", exact: true }).click();
  await expect(page.getByLabel("Quantity")).toHaveValue("5");
  await expect(page.getByText("You save €25.00 per unit!")).toBeVisible();

  await expectBreakdown(page, seeded.course.id, {
    lineItemLabel: `${seeded.course.name} x 5 (excl. tax)`,
    lineItem: "€1,250.00",
    discountLabel: "Volume Discount (10%)",
    discount: "-€125.00",
    subtotal: "€1,125.00",
    taxLabel: "Tax (21%)",
    tax: "€236.25",
    total: "€1,361.25",
  });

  // 3. Placing the order is what creates the invoice: the app builds a draft
  // (`POST /v1/invoices`) and then adds the priced line to it.
  await page.getByLabel("Reference").fill(reference);
  await page.getByRole("button", { name: "Place Order" }).click();

  await expect(page.getByText("Order created successfully")).toBeVisible();

  const invoices = fake.stripe.listInvoices(seeded.stripeCustomerId);
  expect(invoices).toHaveLength(1);

  const invoice = invoices[0];
  expect(invoice.status).toBe("draft");
  expect(invoice.description).toBe(`5 x ${seeded.course.name}`);
  expect(invoice.custom_fields).toEqual([
    { name: "Reference", value: reference },
  ]);
  expect(invoice.automatic_tax).toBe(true);
  expect(invoice.lines).toHaveLength(1);
  expect(invoice.lines[0].quantity).toBe(5);
  expect(invoice.lines[0].unit_amount).toBe(UNIT_PRICE_CENTS);
  expect(invoice.lines[0].currency).toBe("eur");

  expect(fake.requestCount("POST /v1/invoices")).toBe(1);
  expect(fake.requestCount("POST /v1/invoices/:id/add_lines")).toBe(1);

  // The server picked the discount independently of the preview; the coupon it
  // attached is what pins the two implementations to the same 10%.
  expect(invoice.coupon).toBe("org-discount-10");
  expect(fake.stripe.getCoupon("org-discount-10")?.percent_off).toBe(10);

  // 4. The confirmation is the invoice, rendered. The fake does not compute
  // VAT (`tax: 0`), so its total is the discounted subtotal the preview showed.
  await expect(page).toHaveURL(
    `${seeded.orderUrl}/confirmation/${invoice.id.replace("in_", "")}`,
  );
  await expect(
    page.getByRole("heading", { name: "Order Confirmed" }),
  ).toBeVisible();
  await expect(page.getByText("in review")).toBeVisible();

  // The invoice is left as a draft (`invoiceFinalizationPolicy: MANUAL`), so
  // Stripe has not assigned a number yet: the row says so rather than showing
  // an empty value.
  expect(invoice.number).toBeNull();
  await expect(
    page
      .getByText("Order number:", { exact: true })
      .locator("xpath=following-sibling::span"),
  ).toHaveText("Pending");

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

  await expect(
    page
      .getByText("Total:", { exact: true })
      .locator("xpath=following-sibling::span"),
  ).toHaveText("€1,125.00");

  // 5. Seats exist only once Stripe reports the invoice finalized, which is
  // this organization's seat access policy.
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

  const seats = await prisma.seat.findMany({
    where: {
      organizationId: seeded.organization.id,
      courseId: seeded.course.id,
    },
  });
  expect(seats).toHaveLength(5);
  for (const seat of seats) {
    expect(seat.stripeInvoiceId).toBe(invoice.id);
    expect(seat.learnerId).toBeNull();
  }

  await page.goto(seeded.seatsUrl);
  await expect(page.getByText("No seats assigned")).toBeVisible();
  await expect(page.getByText("5 seats remaining")).toBeVisible();
});

/**
 * Every volume tier plus the quantity just below it. The just-below rows are
 * the ones that catch an off-by-one in the tier boundaries, since a `>` instead
 * of `>=` would still leave the on-threshold rows passing.
 */
const VOLUME_TIER_CASES: ({ quantity: number } & BreakdownExpectation)[] = [
  {
    quantity: 4,
    lineItemLabel: "x 4 (excl. tax)",
    lineItem: "€1,000.00",
    discountLabel: "Discount",
    discount: "-€0.00",
    subtotal: "€1,000.00",
    taxLabel: "Tax (21%)",
    tax: "€210.00",
    total: "€1,210.00",
  },
  {
    quantity: 5,
    lineItemLabel: "x 5 (excl. tax)",
    lineItem: "€1,250.00",
    discountLabel: "Volume Discount (10%)",
    discount: "-€125.00",
    subtotal: "€1,125.00",
    taxLabel: "Tax (21%)",
    tax: "€236.25",
    total: "€1,361.25",
  },
  {
    quantity: 9,
    lineItemLabel: "x 9 (excl. tax)",
    lineItem: "€2,250.00",
    discountLabel: "Volume Discount (10%)",
    discount: "-€225.00",
    subtotal: "€2,025.00",
    taxLabel: "Tax (21%)",
    tax: "€425.25",
    total: "€2,450.25",
  },
  {
    quantity: 10,
    lineItemLabel: "x 10 (excl. tax)",
    lineItem: "€2,500.00",
    discountLabel: "Volume Discount (15%)",
    discount: "-€375.00",
    subtotal: "€2,125.00",
    taxLabel: "Tax (21%)",
    tax: "€446.25",
    total: "€2,571.25",
  },
  {
    quantity: 24,
    lineItemLabel: "x 24 (excl. tax)",
    lineItem: "€6,000.00",
    discountLabel: "Volume Discount (15%)",
    discount: "-€900.00",
    subtotal: "€5,100.00",
    taxLabel: "Tax (21%)",
    tax: "€1,071.00",
    total: "€6,171.00",
  },
  {
    quantity: 25,
    lineItemLabel: "x 25 (excl. tax)",
    lineItem: "€6,250.00",
    discountLabel: "Volume Discount (20%)",
    discount: "-€1,250.00",
    subtotal: "€5,000.00",
    taxLabel: "Tax (21%)",
    tax: "€1,050.00",
    total: "€6,050.00",
  },
];

test("editing the quantity walks the price preview through every volume tier", async ({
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
      lineItemLabel: `${seeded.course.name} ${expectation.lineItemLabel}`,
    });
  }

  // The preview is derived state, not an order: nothing was sent to Stripe.
  expect(fake.requestCount("POST /v1/invoices")).toBe(0);
});

/**
 * Tax regimes. Only NL is charged VAT; the other two are zero, but they are
 * zero for different reasons and the breakdown has to say which: an EU buyer
 * outside NL is reverse-charged (the invoice must state it), a buyer outside
 * the EU is zero-rated. The tax label below is what tells the two apart, on top
 * of the `(excl. tax)` suffix that NL alone carries on the line item.
 */
const TAX_REGIME_CASES = [
  {
    name: "NL charges 21% VAT on the discounted subtotal",
    country: "NL",
    lineItemSuffix: " (excl. tax)",
    taxLabel: "Tax (21%)",
    tax: "€105.00",
    total: "€605.00",
  },
  {
    name: "another EU country is reverse-charged at zero",
    country: "DE",
    lineItemSuffix: "",
    taxLabel: "Reverse charge (VAT 0%)",
    tax: "€0.00",
    total: "€500.00",
  },
  {
    name: "a country outside the EU is zero-rated",
    country: "US",
    lineItemSuffix: "",
    taxLabel: "Tax (0%)",
    tax: "€0.00",
    total: "€500.00",
  },
];

for (const regime of TAX_REGIME_CASES) {
  test(`tax regime: ${regime.name}`, async ({ context, fake, page }) => {
    const seeded = await seedOrderableCourse(fake, {
      country: regime.country,
    });

    await context.addCookies([seeded.sessionCookie]);
    await page.goto(seeded.orderUrl);

    // The default quantity of two stays under every volume tier, so the tax is
    // the only thing that moves between these three cases.
    await expect(page.getByLabel("Quantity")).toHaveValue("2");

    await expectBreakdown(page, seeded.course.id, {
      lineItemLabel: `${seeded.course.name} x 2${regime.lineItemSuffix}`,
      lineItem: "€500.00",
      discountLabel: "Discount",
      discount: "-€0.00",
      subtotal: "€500.00",
      taxLabel: regime.taxLabel,
      tax: regime.tax,
      total: regime.total,
    });

    await expect(page.getByText(regime.country, { exact: true })).toBeVisible();
  });
}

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
  expect(fake.requestCount("GET /v1/promotion_codes")).toBe(0);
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

  // The draft invoice is the first write of the order; failing it means the
  // line is never added either.
  fake.failNext("POST /v1/invoices", 1, 500);

  await page.getByRole("button", { name: "Place Order" }).click();

  await expect(page.getByText("Failed to create order")).toBeVisible();
  await expect(page).toHaveURL(seeded.orderUrl);
  await expect(
    page.getByRole("heading", { name: "Order Confirmed" }),
  ).toHaveCount(0);

  expect(fake.lastRequest("POST /v1/invoices")?.injectedFailure).toBe(true);
  expect(fake.requestCount("POST /v1/invoices/:id/add_lines")).toBe(0);
  expect(fake.stripe.listInvoices(seeded.stripeCustomerId)).toHaveLength(0);

  const seats = await prisma.seat.findMany({
    where: {
      organizationId: seeded.organization.id,
      courseId: seeded.course.id,
    },
  });
  expect(seats).toHaveLength(0);

  // The button is usable again, so the failure is recoverable rather than a
  // dead end.
  await expect(page.getByRole("button", { name: "Place Order" })).toBeEnabled();
});
