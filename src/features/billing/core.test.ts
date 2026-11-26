import type { Organization } from "@prisma/client";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculateDueDate,
  constructInvoice,
  findApplicableCoupon,
  fulfillInvoiceSeats,
  notifyOrderPlaced,
  prepareInvoiceData,
  toInvoiceView,
} from "@/features/billing/core";
import { claimInvoiceLine } from "@/features/billing/db";
import {
  INVOICE_FULFILLED_METADATA_KEY,
  retrieveCoupon,
  retrieveInvoice,
} from "@/features/billing/stripe";
import { STRIPE_ROUTES } from "../../../tests/fakes/routes";
import {
  db,
  fake,
  seedOrganization,
  seedPricedCourse,
  seedUser,
} from "../../../tests/helpers/unit";

vi.mock("@/features/billing/stripe", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/billing/stripe")>();
  return { ...actual, retrieveCoupon: vi.fn(actual.retrieveCoupon) };
});

function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: "org_1",
    stripeCustomerId: "cus_123",
    discountPercentage: 0,
    paymentTermDays: null,
    currency: "eur",
    ...overrides,
  } as Organization;
}

const course = { name: "Pro Course" };

describe("findApplicableCoupon", () => {
  const createdCoupons = () =>
    fake.requests(STRIPE_ROUTES.createCoupon).filter((r) => r.status === 200);

  it("returns undefined when no discount applies", async () => {
    const result = await findApplicableCoupon(makeOrganization(), 1, 0);

    expect(result).toBeUndefined();
    expect(fake.requests()).toEqual([]);
  });

  it("returns an existing coupon without creating one", async () => {
    fake.stripe.seedCoupon({ id: "org-discount-20", percentOff: 20 });

    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: 20 }),
      1,
      0,
    );

    expect(result).toMatchObject({ id: "org-discount-20", percent_off: 20 });
    expect(createdCoupons()).toEqual([]);
  });

  it("creates a deterministic dotted-percentage coupon", async () => {
    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: 12.5 }),
      1,
      0,
    );

    expect(result?.id).toBe("org-discount-12-5");
    expect(fake.stripe.getCoupon("org-discount-12-5")).toMatchObject({
      percent_off: 12.5,
      duration: "forever",
    });
  });

  it.each([
    ["the volume discount over a smaller organization discount", 10, 25, 0, 20],
    ["the promo discount when it is the highest", 10, 25, 25, 25],
    ["the volume discount over a smaller promo", 0, 25, 5, 20],
    ["a promo discount when org and volume give none", 0, 1, 15, 15],
  ])("picks %s", async (_, orgDiscount, quantity, promo, expected) => {
    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: orgDiscount }),
      quantity,
      promo,
    );

    expect(result?.percent_off).toBe(expected);
    expect(fake.stripe.getCoupon(`org-discount-${expected}`)?.percent_off).toBe(
      expected,
    );
  });

  it("recovers the coupon another invoice created after the lookup missed", async () => {
    vi.mocked(retrieveCoupon).mockImplementationOnce(async (id) => {
      fake.stripe.seedCoupon({ id, percentOff: 15, duration: "forever" });
      return null;
    });

    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: 15 }),
      1,
      0,
    );

    expect(result).toMatchObject({ id: "org-discount-15", percent_off: 15 });
    expect(
      fake.requests(STRIPE_ROUTES.createCoupon).map((r) => r.status),
    ).toEqual([400]);
  });

  it("rethrows when the create fails and no raced coupon appears", async () => {
    fake.failNext(STRIPE_ROUTES.createCoupon, 1, 500, "stripe down");

    await expect(
      findApplicableCoupon(makeOrganization({ discountPercentage: 15 }), 1, 0),
    ).rejects.toThrow("stripe down");
    expect(fake.stripe.getCoupon("org-discount-15")).toBeUndefined();
  });
});

describe("constructInvoice", () => {
  let prices: Awaited<ReturnType<typeof seedPricedCourse>>["prices"];
  let customerId: string;

  beforeEach(async () => {
    ({ prices } = await seedPricedCourse());
    customerId = fake.stripe.seedCustomer({ name: "Acme Corp" });
  });

  const price = (currency: "eur" | "usd") => ({
    stripePriceId: prices[currency],
    amount: currency === "eur" ? 129_900 : 139_900,
    currency,
  });

  it("creates a draft with the coupon and one line of the ordered quantity", async () => {
    const invoice = await constructInvoice({
      organization: makeOrganization({
        stripeCustomerId: customerId,
        discountPercentage: 20,
      }),
      course,
      price: price("eur"),
      quantity: 25,
      promoDiscountPct: 0,
    });

    expect(fake.stripe.getInvoice(invoice.id)).toMatchObject({
      customer: customerId,
      status: "draft",
      auto_advance: false,
      currency: "eur",
      coupon: "org-discount-20",
      lines: [{ price: prices.eur, quantity: 25 }],
    });
  });

  it("adds the USD price to a USD organization's USD invoice", async () => {
    const invoice = await constructInvoice({
      organization: makeOrganization({
        stripeCustomerId: customerId,
        currency: "usd",
      }),
      course,
      price: price("usd"),
      quantity: 4,
      promoDiscountPct: 0,
    });

    expect(fake.stripe.getInvoice(invoice.id)).toMatchObject({
      currency: "usd",
      coupon: null,
      lines: [{ price: prices.usd, quantity: 4, amount: 4 * 139_900 }],
    });
  });

  it("creates an invoice without discounts when none apply", async () => {
    const invoice = await constructInvoice({
      organization: makeOrganization({ stripeCustomerId: customerId }),
      course,
      price: price("eur"),
      quantity: 1,
      promoDiscountPct: 0,
    });

    expect(fake.stripe.getInvoice(invoice.id)).toMatchObject({
      coupon: null,
      lines: [{ price: prices.eur, quantity: 1 }],
    });
    expect(fake.requests(STRIPE_ROUTES.getCoupon)).toEqual([]);
  });
});

describe("calculateDueDate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("defaults to 30 days (config.stripe.paymentTermsDays) when null", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(calculateDueDate(null)).toBe(now + 30 * 24 * 60 * 60);
  });

  it("honors an explicit payment term", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(calculateDueDate(14)).toBe(now + 14 * 24 * 60 * 60);
  });
});

describe("prepareInvoiceData", () => {
  it("sets send_invoice collection", () => {
    const data = prepareInvoiceData(makeOrganization(), "Pro Course", 3);

    expect(data.collection_method).toBe("send_invoice");
    expect(data.customer).toBe("cus_123");
    expect(data.description).toBe("3 x Pro Course");
  });

  it("invoices a EUR organization in EUR with the full payment method list", () => {
    const data = prepareInvoiceData(makeOrganization(), "Pro Course", 3);

    expect(data.currency).toBe("eur");
    expect(data.payment_settings?.payment_method_types).toEqual([
      "card",
      "bancontact",
      "ideal",
      "sepa_debit",
      "customer_balance",
      "link",
      "revolut_pay",
      "eps",
      "giropay",
      "p24",
    ]);
  });

  it("invoices a USD organization in USD with card and Link only", () => {
    const data = prepareInvoiceData(
      makeOrganization({ currency: "usd" }),
      "Pro Course",
      3,
    );

    expect(data.currency).toBe("usd");
    expect(data.payment_settings?.payment_method_types).toEqual([
      "card",
      "link",
    ]);
  });

  it("omits the Reference custom field when no reference is given", () => {
    const data = prepareInvoiceData(makeOrganization(), "Pro Course", 3);
    expect(data.custom_fields).toBeUndefined();
  });

  it("adds a Reference custom field only when provided", () => {
    const data = prepareInvoiceData(
      makeOrganization(),
      "Pro Course",
      3,
      "PO-42",
    );
    expect(data.custom_fields).toEqual([{ name: "Reference", value: "PO-42" }]);
  });

  it("throws when the organization has no Stripe customer id", () => {
    expect(() =>
      prepareInvoiceData(
        makeOrganization({ stripeCustomerId: null }),
        "Pro Course",
        3,
      ),
    ).toThrow(/no Stripe customer ID/);
  });
});

function makeLine(
  quantity: number | null,
  description: string | null,
): Stripe.InvoiceLineItem {
  return { quantity, description } as Stripe.InvoiceLineItem;
}

function makeStripeInvoice(
  overrides: Partial<Stripe.Invoice> = {},
): Stripe.Invoice {
  return {
    id: "in_1",
    number: "INV-0001",
    status: "open",
    total: 125_000,
    amount_due: 125_000,
    currency: "eur",
    due_date: 1_790_000_000,
    created: 1_780_000_000,
    customer: "cus_123",
    custom_fields: [{ name: "Reference", value: "PO-42" }],
    hosted_invoice_url: "https://pay.example.com/in_1",
    invoice_pdf: "https://pay.example.com/in_1.pdf",
    lines: { data: [makeLine(3, "Pro Course")] },
    ...overrides,
  } as Stripe.Invoice;
}

describe("toInvoiceView", () => {
  it("maps a finalized invoice to a plain row", () => {
    expect(toInvoiceView(makeStripeInvoice())).toEqual({
      id: "in_1",
      number: "INV-0001",
      status: "open",
      amountTotal: 125_000,
      amountDue: 125_000,
      currency: "eur",
      dueDate: 1_790_000_000,
      createdAt: 1_780_000_000,
      lineSummary: "3 × Pro Course",
      firstLineDescription: "Pro Course",
      reference: "PO-42",
      customerId: "cus_123",
      hostedInvoiceUrl: "https://pay.example.com/in_1",
      invoicePdf: "https://pay.example.com/in_1.pdf",
    });
  });

  it("carries no Stripe class instances across the client boundary", () => {
    const invoice = makeStripeInvoice({
      lines: {
        data: [
          {
            ...makeLine(3, "Pro Course"),
            quantity_decimal: { toJSON: () => "3" },
          } as unknown as Stripe.InvoiceLineItem,
        ],
      } as Stripe.ApiList<Stripe.InvoiceLineItem>,
    });

    expect(JSON.parse(JSON.stringify(toInvoiceView(invoice)))).toEqual(
      toInvoiceView(invoice),
    );
  });

  it.each([
    ["no number yet", { number: null }, { number: "" }],
    ["no status", { status: null }, { status: "draft" }],
    ["paid", { status: "paid" }, { status: "paid" }],
    ["no due date", { due_date: null }, { dueDate: null }],
    ["a zero total", { total: 0 }, { amountTotal: 0 }],
    [
      "an expanded customer",
      { customer: { id: "cus_456" } as Stripe.Customer },
      { customerId: "cus_456" },
    ],
    ["no customer", { customer: null }, { customerId: null }],
    ["no custom fields", { custom_fields: null }, { reference: null }],
    [
      "custom fields without a reference",
      { custom_fields: [{ name: "PO", value: "42" }] },
      { reference: null },
    ],
    [
      "no hosted url yet",
      { hosted_invoice_url: null },
      { hostedInvoiceUrl: null },
    ],
    ["no pdf yet", { invoice_pdf: null }, { invoicePdf: null }],
    [
      "no lines",
      {
        lines: {
          data: [],
        } as unknown as Stripe.ApiList<Stripe.InvoiceLineItem>,
      },
      { firstLineDescription: null },
    ],
  ] satisfies [
    string,
    Partial<Stripe.Invoice>,
    object,
  ][])("maps an invoice with %s", (_, overrides, expected) => {
    expect(toInvoiceView(makeStripeInvoice(overrides))).toMatchObject(expected);
  });

  it.each([
    ["one line", [makeLine(3, "Pro Course")], "3 × Pro Course"],
    [
      "several lines",
      [makeLine(3, "Pro Course"), makeLine(2, "Team Course")],
      "3 × Pro Course, 2 × Team Course",
    ],
    ["a line without description", [makeLine(4, null)], "4 × seats"],
    [
      "a line without quantity",
      [makeLine(null, "Pro Course")],
      "1 × Pro Course",
    ],
    ["no lines", [], "No lines"],
  ])("summarizes %s", (_, lines, lineSummary) => {
    const invoice = makeStripeInvoice({
      lines: { data: lines } as Stripe.ApiList<Stripe.InvoiceLineItem>,
    });

    expect(toInvoiceView(invoice).lineSummary).toBe(lineSummary);
  });
});

describe("fulfillInvoiceSeats", () => {
  let organization: Organization;
  let admin: { email: string };

  beforeEach(async () => {
    organization = await seedOrganization({
      stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
    });
    admin = await seedUser({ organizationId: organization.id, role: "ADMIN" });
  });

  const paidInvoiceFor = async (
    metadata: Record<string, string>,
    quantities: number[],
    currency: "eur" | "usd" = "eur",
  ) => {
    const { course, prices } = await seedPricedCourse(
      ["eur", "usd"],
      {},
      metadata,
    );
    const invoiceId = fake.stripe.seedInvoice(
      organization.stripeCustomerId ?? "",
      quantities.map((quantity) => ({ priceId: prices[currency], quantity })),
      { status: "paid" },
    );

    return { course, invoice: await retrieveInvoice(invoiceId) };
  };

  const seatsFor = (invoice: Stripe.Invoice) =>
    db.seat.findMany({ where: { stripeInvoiceId: invoice.id } });

  const markedFulfilled = (invoice: Stripe.Invoice) =>
    fake.stripe.getInvoice(invoice.id)?.metadata[
      INVOICE_FULFILLED_METADATA_KEY
    ];

  it.each([
    ["365", 365],
    ["-1", null],
  ])("creates empty seats with duration_days %s", async (raw, durationDays) => {
    const { course, invoice } = await paidInvoiceFor(
      { duration_days: raw },
      [3],
    );

    await fulfillInvoiceSeats(invoice, organization);

    const seats = await seatsFor(invoice);
    expect(seats).toHaveLength(3);
    expect(seats).toEqual(
      Array(3).fill(
        expect.objectContaining({
          organizationId: organization.id,
          courseId: course.id,
          durationDays,
          learnerId: null,
          assignedAt: null,
          expiresAt: null,
        }),
      ),
    );
    expect(markedFulfilled(invoice)).toBe("true");
    expect(fake.scaleway.emailsTo(admin.email)).toHaveLength(1);
  });

  it("treats missing duration_days metadata as infinite", async () => {
    const { invoice } = await paidInvoiceFor({}, [1]);

    await fulfillInvoiceSeats(invoice, organization);

    expect(await seatsFor(invoice)).toMatchObject([{ durationDays: null }]);
  });

  it("grants seats for a USD invoice like a EUR one", async () => {
    await db.organization.update({
      where: { id: organization.id },
      data: { currency: "usd" },
    });
    const { invoice } = await paidInvoiceFor(
      { duration_days: "365" },
      [5],
      "usd",
    );

    await fulfillInvoiceSeats(invoice, { ...organization, currency: "usd" });

    expect(await seatsFor(invoice)).toHaveLength(5);
  });

  it("creates no extra seats when the same invoice is delivered again", async () => {
    const { invoice } = await paidInvoiceFor({}, [2]);

    await fulfillInvoiceSeats(invoice, organization);
    await fulfillInvoiceSeats(invoice, organization);

    expect(await seatsFor(invoice)).toHaveLength(2);
    expect(fake.scaleway.emailsTo(admin.email)).toHaveLength(1);
  });

  it("works the other lines, then fails the delivery when a line is held elsewhere", async () => {
    const { invoice } = await paidInvoiceFor({}, [2, 3]);
    const [held, free] = invoice.lines.data;
    await claimInvoiceLine(
      { organizationId: organization.id, stripeInvoiceId: invoice.id },
      held.id,
    );

    await expect(fulfillInvoiceSeats(invoice, organization)).rejects.toThrow(
      held.id,
    );

    expect(await seatsFor(invoice)).toHaveLength(free.quantity ?? 0);
    expect(markedFulfilled(invoice)).toBeUndefined();
  });

  it("fails the delivery without seats when a line has no id", async () => {
    const { invoice } = await paidInvoiceFor({}, [2]);
    const [line] = invoice.lines.data;
    const idless = {
      ...invoice,
      lines: { ...invoice.lines, data: [{ ...line, id: "" }] },
    };

    await expect(fulfillInvoiceSeats(idless, organization)).rejects.toThrow(
      "has no id",
    );

    expect(await seatsFor(invoice)).toHaveLength(0);
    expect(markedFulfilled(invoice)).toBeUndefined();
  });
});

describe("notifyOrderPlaced", () => {
  const seedOrder = async () => {
    const organization = await seedOrganization({
      name: "Acme Corp",
      stripeCustomerId: fake.stripe.seedCustomer({ name: "Acme Corp" }),
    });
    const { prices } = await seedPricedCourse();
    const invoiceId = fake.stripe.seedInvoice(
      organization.stripeCustomerId ?? "",
      [{ priceId: prices.eur, quantity: 5 }],
    );

    return { organization, invoiceId };
  };

  it("records an order_placed event with the invoice total", async () => {
    const { organization, invoiceId } = await seedOrder();
    const invoice = await retrieveInvoice(invoiceId);

    await notifyOrderPlaced({
      organizationId: organization.id,
      organizationName: "Acme Corp",
      invoiceFinalizationPolicy: "MANUAL",
      invoiceId,
      quantity: 5,
      productName: "Pro Course",
    });

    expect(
      await db.event.findMany({ where: { organizationId: organization.id } }),
    ).toMatchObject([
      {
        type: "order_placed",
        payload: {
          type: "order_placed",
          organizationName: "Acme Corp",
          invoiceId,
          productName: "Pro Course",
          quantity: 5,
          invoiceTotal: invoice.total,
          currency: "eur",
          invoiceFinalizationPolicy: "MANUAL",
        },
      },
    ]);
  });

  it("does not fail the caller when retrieving the invoice throws", async () => {
    const { organization, invoiceId } = await seedOrder();
    fake.failNext(STRIPE_ROUTES.getInvoice, 1, 500, "stripe timeout");

    await expect(
      notifyOrderPlaced({
        organizationId: organization.id,
        organizationName: "Acme Corp",
        invoiceFinalizationPolicy: "AUTOMATIC",
        invoiceId,
        quantity: 5,
        productName: "Pro Course",
      }),
    ).resolves.toBeUndefined();
    expect(await db.event.count()).toBe(0);
  });
});
