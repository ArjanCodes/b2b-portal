import type { Course, Organization, Price, Prisma } from "@prisma/client";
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
import {
  claimInvoiceFulfilledMarker,
  claimInvoiceLine,
  ensureInvoiceFulfillment,
  fulfillClaimedInvoiceLine,
} from "@/features/billing/db";
import {
  addInvoiceLine,
  createCoupon,
  createInvoice,
  markInvoiceFulfilled,
  retrieveCoupon,
  retrieveInvoice,
} from "@/features/billing/stripe";
import { getCourseByStripeId } from "@/features/courses/db";
import { retrieveProduct } from "@/features/courses/stripe";
import { recordEvent } from "@/features/events/core";
import { createMissingSeatsForCourse } from "@/features/seats/db";

vi.mock("@/features/billing/stripe", () => ({
  retrieveCoupon: vi.fn(),
  createCoupon: vi.fn(),
  createInvoice: vi.fn(),
  addInvoiceLine: vi.fn(),
  finalizeAndSendInvoice: vi.fn(),
  markInvoiceFulfilled: vi.fn(),
  retrieveInvoice: vi.fn(),
}));

vi.mock("@/features/billing/db", () => ({
  ensureInvoiceFulfillment: vi.fn(),
  claimInvoiceLine: vi.fn(),
  fulfillClaimedInvoiceLine: vi.fn(),
  releaseInvoiceLine: vi.fn(),
  claimInvoiceFulfilledMarker: vi.fn(),
  releaseInvoiceFulfilledMarker: vi.fn(),
}));

vi.mock("@/features/courses/db", () => ({
  getCourseByStripeId: vi.fn(),
}));

vi.mock("@/features/courses/stripe", () => ({
  retrieveProduct: vi.fn(),
}));

vi.mock("@/features/seats/db", () => ({
  createMissingSeatsForCourse: vi.fn(),
}));

vi.mock("@/features/auth/db", () => ({
  getUsersByOrganization: vi
    .fn()
    .mockResolvedValue([{ role: "ADMIN", email: "admin@example.com" }]),
}));

vi.mock("@/lib/integrations/scaleway", () => ({
  sendMail: vi.fn(),
}));

vi.mock("@/features/events/core", () => ({
  recordEvent: vi.fn(),
}));

// The seats-available email touches react-email's renderer and a component
// that imports global CSS; neither is relevant to fulfillment logic.
vi.mock("@/emails/seats-available", () => ({
  default: vi.fn(),
}));
vi.mock("react-email", () => ({
  render: vi.fn().mockResolvedValue("<html></html>"),
}));

const mockRetrieveCoupon = vi.mocked(retrieveCoupon);
const mockCreateCoupon = vi.mocked(createCoupon);
const mockCreateInvoice = vi.mocked(createInvoice);
const mockAddInvoiceLine = vi.mocked(addInvoiceLine);
const mockEnsureInvoiceFulfillment = vi.mocked(ensureInvoiceFulfillment);
const mockClaimInvoiceLine = vi.mocked(claimInvoiceLine);
const mockFulfillClaimedInvoiceLine = vi.mocked(fulfillClaimedInvoiceLine);
const mockClaimInvoiceFulfilledMarker = vi.mocked(claimInvoiceFulfilledMarker);
const mockGetCourseByStripeId = vi.mocked(getCourseByStripeId);
const mockCreateMissingSeatsForCourse = vi.mocked(createMissingSeatsForCourse);
const mockRetrieveProduct = vi.mocked(retrieveProduct);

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

function makeCoupon(
  id: string,
  percentOff: number,
): Stripe.Response<Stripe.Coupon> {
  return {
    id,
    percent_off: percentOff,
  } as unknown as Stripe.Response<Stripe.Coupon>;
}

function makeInvoice(id: string): Stripe.Response<Stripe.Invoice> {
  return { id } as unknown as Stripe.Response<Stripe.Invoice>;
}

const course = { name: "Pro Course" };
const eurPrice: Price = {
  stripePriceId: "price_eur",
  amount: 50_000,
  currency: "eur",
};
const usdPrice: Price = {
  stripePriceId: "price_usd",
  amount: 55_000,
  currency: "usd",
};

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: "course_1",
    stripeProductId: "prod_1",
    ...overrides,
  } as Course;
}

function makeFulfillableInvoice(options: {
  invoiceId: string;
  lineId: string;
  productId: string;
  quantity: number;
}): Stripe.Invoice {
  return {
    id: options.invoiceId,
    metadata: {},
    lines: {
      data: [
        {
          id: options.lineId,
          quantity: options.quantity,
          pricing: { price_details: { product: options.productId } },
        },
      ],
    },
  } as unknown as Stripe.Invoice;
}

const transaction = {} as Prisma.TransactionClient;

beforeEach(() => {
  vi.clearAllMocks();
  mockEnsureInvoiceFulfillment.mockResolvedValue(undefined);
  mockClaimInvoiceLine.mockResolvedValue({
    status: "claimed",
    claimedAt: new Date(),
  });
  mockFulfillClaimedInvoiceLine.mockImplementation(
    (_key, _lineKey, _claimedAt, createSeats) => createSeats(transaction),
  );
  mockClaimInvoiceFulfilledMarker.mockResolvedValue(null);
  mockGetCourseByStripeId.mockResolvedValue(makeCourse());
  mockCreateMissingSeatsForCourse.mockResolvedValue(0);
});

describe("findApplicableCoupon", () => {
  it("returns undefined when no discount applies", async () => {
    const result = await findApplicableCoupon(makeOrganization(), 1, 0);

    expect(result).toBeUndefined();
    expect(mockRetrieveCoupon).not.toHaveBeenCalled();
    expect(mockCreateCoupon).not.toHaveBeenCalled();
  });

  it("returns an existing coupon without creating one", async () => {
    mockRetrieveCoupon.mockResolvedValue(makeCoupon("org-discount-20", 20));

    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: 20 }),
      1,
      0,
    );

    expect(result?.id).toBe("org-discount-20");
    expect(mockCreateCoupon).not.toHaveBeenCalled();
  });

  it("derives a deterministic dotted-percentage coupon id", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockResolvedValue(makeCoupon("org-discount-12-5", 12.5));

    await findApplicableCoupon(
      makeOrganization({ discountPercentage: 12.5 }),
      1,
      0,
    );

    expect(mockCreateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ id: "org-discount-12-5", percent_off: 12.5 }),
    );
  });

  it("picks the larger of the organization and volume discounts", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockResolvedValue(makeCoupon("org-discount-20", 20));

    // org discount 10 vs volume discount 20 (at quantity 25) -> 20 wins.
    await findApplicableCoupon(
      makeOrganization({ discountPercentage: 10 }),
      25,
      0,
    );

    expect(mockCreateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ id: "org-discount-20", percent_off: 20 }),
    );
  });

  it("recovers the raced coupon when the create loses a concurrent race", async () => {
    mockRetrieveCoupon
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(makeCoupon("org-discount-15", 15));
    mockCreateCoupon.mockRejectedValue(new Error("coupon already exists"));

    const result = await findApplicableCoupon(
      makeOrganization({ discountPercentage: 15 }),
      1,
      0,
    );

    expect(result?.id).toBe("org-discount-15");
    expect(mockRetrieveCoupon).toHaveBeenCalledTimes(2);
  });

  it("lets the promo discount win when it is the highest", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockResolvedValue(makeCoupon("org-discount-25", 25));

    // org 10 vs volume 20 (quantity 25) vs promo 25 -> promo wins.
    await findApplicableCoupon(
      makeOrganization({ discountPercentage: 10 }),
      25,
      25,
    );

    expect(mockCreateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ id: "org-discount-25", percent_off: 25 }),
    );
  });

  it("ignores the promo discount when org or volume is higher", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockResolvedValue(makeCoupon("org-discount-20", 20));

    // volume 20 (quantity 25) beats promo 5.
    await findApplicableCoupon(makeOrganization(), 25, 5);

    expect(mockCreateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ id: "org-discount-20", percent_off: 20 }),
    );
  });

  it("applies a promo discount even when org and volume give none", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockResolvedValue(makeCoupon("org-discount-15", 15));

    await findApplicableCoupon(makeOrganization(), 1, 15);

    expect(mockCreateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ id: "org-discount-15", percent_off: 15 }),
    );
  });

  it("rethrows when the create fails and no raced coupon appears", async () => {
    mockRetrieveCoupon.mockResolvedValue(null);
    mockCreateCoupon.mockRejectedValue(new Error("stripe down"));

    await expect(
      findApplicableCoupon(makeOrganization({ discountPercentage: 15 }), 1, 0),
    ).rejects.toThrow("stripe down");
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

describe("constructInvoice", () => {
  it("wires the coupon into discounts and adds the line item", async () => {
    mockRetrieveCoupon.mockResolvedValue(makeCoupon("org-discount-20", 20));
    mockCreateInvoice.mockResolvedValue(makeInvoice("in_123"));
    mockAddInvoiceLine.mockResolvedValue(
      {} as Awaited<ReturnType<typeof addInvoiceLine>>,
    );

    const invoice = await constructInvoice({
      organization: makeOrganization({ discountPercentage: 20 }),
      course,
      price: eurPrice,
      quantity: 25,
      promoDiscountPct: 0,
    });

    expect(invoice.id).toBe("in_123");
    expect(mockCreateInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ discounts: [{ coupon: "org-discount-20" }] }),
    );
    expect(mockAddInvoiceLine).toHaveBeenCalledWith("in_123", "price_eur", 25);
  });

  it("adds the USD price to a USD organization's USD invoice", async () => {
    mockCreateInvoice.mockResolvedValue(makeInvoice("in_usd"));
    mockAddInvoiceLine.mockResolvedValue(
      {} as Awaited<ReturnType<typeof addInvoiceLine>>,
    );

    await constructInvoice({
      organization: makeOrganization({ currency: "usd" }),
      course,
      price: usdPrice,
      quantity: 4,
      promoDiscountPct: 0,
    });

    expect(mockCreateInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "usd" }),
    );
    expect(mockAddInvoiceLine).toHaveBeenCalledWith("in_usd", "price_usd", 4);
  });

  it("creates an invoice without discounts when none apply", async () => {
    mockCreateInvoice.mockResolvedValue(makeInvoice("in_456"));
    mockAddInvoiceLine.mockResolvedValue(
      {} as Awaited<ReturnType<typeof addInvoiceLine>>,
    );

    await constructInvoice({
      organization: makeOrganization(),
      course,
      price: eurPrice,
      quantity: 1,
      promoDiscountPct: 0,
    });

    expect(mockCreateInvoice).toHaveBeenCalledWith(
      expect.not.objectContaining({ discounts: expect.anything() }),
    );
    expect(mockRetrieveCoupon).not.toHaveBeenCalled();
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
  const organization = makeOrganization();

  it("passes the product's duration_days to seat creation", async () => {
    mockRetrieveProduct.mockResolvedValue({
      id: "prod_1",
      metadata: { duration_days: "365" },
    } as unknown as Stripe.Response<Stripe.Product>);

    const invoice = makeFulfillableInvoice({
      invoiceId: "in_1",
      lineId: "il_1",
      productId: "prod_1",
      quantity: 3,
    });

    await fulfillInvoiceSeats(invoice, organization);

    expect(mockCreateMissingSeatsForCourse).toHaveBeenCalledWith(
      "course_1",
      "org_1",
      3,
      "in_1",
      365,
      transaction,
    );
  });

  it("treats missing duration_days metadata as infinite", async () => {
    mockRetrieveProduct.mockResolvedValue({
      id: "prod_1",
      metadata: {},
    } as unknown as Stripe.Response<Stripe.Product>);

    const invoice = makeFulfillableInvoice({
      invoiceId: "in_2",
      lineId: "il_2",
      productId: "prod_1",
      quantity: 1,
    });

    await fulfillInvoiceSeats(invoice, organization);

    expect(mockCreateMissingSeatsForCourse).toHaveBeenCalledWith(
      "course_1",
      "org_1",
      1,
      "in_2",
      null,
      transaction,
    );
  });

  it("grants seats for a USD invoice like a EUR one", async () => {
    mockRetrieveProduct.mockResolvedValue({
      id: "prod_1",
      metadata: { duration_days: "365" },
    } as unknown as Stripe.Response<Stripe.Product>);

    const invoice = {
      ...makeFulfillableInvoice({
        invoiceId: "in_usd",
        lineId: "il_usd",
        productId: "prod_1",
        quantity: 5,
      }),
      currency: "usd",
    } as Stripe.Invoice;

    await fulfillInvoiceSeats(invoice, makeOrganization({ currency: "usd" }));

    expect(mockGetCourseByStripeId).toHaveBeenCalledWith("prod_1");
    expect(mockCreateMissingSeatsForCourse).toHaveBeenCalledWith(
      "course_1",
      "org_1",
      5,
      "in_usd",
      365,
      transaction,
    );
  });

  it("treats duration_days -1 as infinite", async () => {
    mockRetrieveProduct.mockResolvedValue({
      id: "prod_1",
      metadata: { duration_days: "-1" },
    } as unknown as Stripe.Response<Stripe.Product>);

    const invoice = makeFulfillableInvoice({
      invoiceId: "in_3",
      lineId: "il_3",
      productId: "prod_1",
      quantity: 1,
    });

    await fulfillInvoiceSeats(invoice, organization);

    expect(mockCreateMissingSeatsForCourse).toHaveBeenCalledWith(
      "course_1",
      "org_1",
      1,
      "in_3",
      null,
      transaction,
    );
  });

  it("works the other lines, then fails the delivery when a line is held elsewhere", async () => {
    mockRetrieveProduct.mockResolvedValue({
      id: "prod_1",
      metadata: {},
    } as unknown as Stripe.Response<Stripe.Product>);
    mockClaimInvoiceLine
      .mockResolvedValueOnce({ status: "held" })
      .mockResolvedValueOnce({ status: "claimed", claimedAt: new Date() });

    const invoice = makeFulfillableInvoice({
      invoiceId: "in_held",
      lineId: "il_held",
      productId: "prod_1",
      quantity: 2,
    });
    invoice.lines.data.push({
      ...invoice.lines.data[0],
      id: "il_free",
    });

    await expect(fulfillInvoiceSeats(invoice, organization)).rejects.toThrow(
      "il_held",
    );

    expect(mockCreateMissingSeatsForCourse).toHaveBeenCalledTimes(1);
    expect(mockClaimInvoiceFulfilledMarker).not.toHaveBeenCalled();
    expect(markInvoiceFulfilled).not.toHaveBeenCalled();
  });
});

describe("notifyOrderPlaced", () => {
  it("retrieves the invoice and records an order_placed event", async () => {
    vi.mocked(retrieveInvoice).mockResolvedValue(
      makeStripeInvoice({
        id: "in_99",
        total: 112_500,
        currency: "eur",
      }) as Stripe.Response<Stripe.Invoice>,
    );

    await notifyOrderPlaced({
      organizationId: "org_1",
      organizationName: "Acme Corp",
      invoiceFinalizationPolicy: "MANUAL",
      invoiceId: "in_99",
      quantity: 5,
      productName: "Pro Course",
    });

    expect(recordEvent).toHaveBeenCalledWith({
      organizationId: "org_1",
      payload: {
        type: "order_placed",
        organizationName: "Acme Corp",
        invoiceId: "in_99",
        productName: "Pro Course",
        quantity: 5,
        invoiceTotal: 112_500,
        currency: "eur",
        invoiceFinalizationPolicy: "MANUAL",
      },
    });
  });

  it("does not fail the caller when retrieving the invoice throws", async () => {
    vi.mocked(retrieveInvoice).mockRejectedValue(new Error("stripe timeout"));

    await expect(
      notifyOrderPlaced({
        organizationId: "org_1",
        organizationName: "Acme Corp",
        invoiceFinalizationPolicy: "AUTOMATIC",
        invoiceId: "in_99",
        quantity: 5,
        productName: "Pro Course",
      }),
    ).resolves.toBeUndefined();
    expect(recordEvent).not.toHaveBeenCalled();
  });
});
