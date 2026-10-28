import type { Course, Organization } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { finalizeAndSendInvoiceIfNeeded } from "@/features/billing/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { resetInboxCountMemo } from "@/features/inbox/load";
import { resolvePromoDiscountPct } from "@/features/orders/stripe";
import { getOrganizationById } from "@/features/organizations/db";
import {
  acceptQuoteAction,
  cancelQuoteAction,
  createQuoteAction,
  requestQuoteAction,
} from "@/features/quotes/actions";
import { buildQuoteParams, generatedInvoiceOf } from "@/features/quotes/core";
import {
  acceptQuote,
  cancelQuote,
  createQuote,
  finalizeQuote,
} from "@/features/quotes/stripe";
import { logger } from "@/lib/helpers/logger";
import { notifyQuoteRequested } from "@/lib/integrations/teams";
import { ActionError } from "@/lib/safe-action";

/**
 * No existing action-test prior art; this file establishes the pattern: mock
 * `@/lib/safe-action` with pass-through clients (auth is the client's own
 * concern, covered by the api specs) and mock `@/config` to control flags.
 */

const { flags, requestingOrganization } = vi.hoisted(() => ({
  flags: { quoteRequestEnabled: false },
  requestingOrganization: {
    current: undefined as unknown,
  },
}));

// Based on the real module: the unmocked slice of @/features/orders/stripe
// transitively loads the logger, which needs the `environment` export.
vi.mock("@/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config")>();

  return {
    ...actual,
    config: {
      ...actual.config,
      featureFlags: flags,
      stripe: {
        ...actual.config.stripe,
        paymentTermsDays: 30,
      },
    },
  };
});

vi.mock("@/lib/safe-action", async () => {
  const { DomainError } =
    await vi.importActual<typeof import("@/lib/errors")>("@/lib/errors");

  class ActionError extends DomainError {}

  type Handler = (args: {
    parsedInput: unknown;
    ctx: Record<string, unknown>;
  }) => Promise<unknown>;

  const makeClient = (ctx: () => Record<string, unknown>) => ({
    inputSchema: (schema: { parse: (value: unknown) => unknown }) => ({
      action: (handler: Handler) => async (input: unknown) => {
        const parsedInput = schema.parse(input);
        try {
          return { data: await handler({ parsedInput, ctx: ctx() }) };
        } catch (error) {
          if (error instanceof DomainError) {
            return { serverError: error.message };
          }
          throw error;
        }
      },
    }),
  });

  return {
    ActionError,
    sysAdminActionClient: makeClient(() => ({
      user: { id: "admin_1", isSysAdmin: true },
    })),
    activeOrganizationActionClient: makeClient(() => ({
      user: { id: "user_1" },
      organization: requestingOrganization.current,
    })),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/features/quotes/core", () => ({
  buildQuoteParams: vi.fn(),
  toQuoteView: vi.fn(),
  generatedInvoiceOf: vi.fn(),
}));

vi.mock("@/features/quotes/stripe", () => ({
  createQuote: vi.fn(),
  finalizeQuote: vi.fn(),
  acceptQuote: vi.fn(),
  cancelQuote: vi.fn(),
  listQuotes: vi.fn(),
  retrieveQuote: vi.fn(),
}));

vi.mock("@/features/orders/stripe", () => ({
  resolvePromoDiscountPct: vi.fn(),
}));

vi.mock("@/features/organizations/db", () => ({
  getOrganizationById: vi.fn(),
}));

vi.mock("@/features/courses/db", () => ({
  getCourseByStripeId: vi.fn(),
}));

vi.mock("@/features/billing/core", () => ({
  finalizeAndSendInvoiceIfNeeded: vi.fn(),
}));

vi.mock("@/lib/integrations/teams", () => ({
  notifyQuoteRequested: vi.fn(),
}));

vi.mock("@/lib/helpers/logger", () => ({
  logger: { error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("@/features/inbox/load", () => ({
  resetInboxCountMemo: vi.fn(),
}));

const mockBuildQuoteParams = vi.mocked(buildQuoteParams);
const mockGeneratedInvoiceOf = vi.mocked(generatedInvoiceOf);
const mockCreateQuote = vi.mocked(createQuote);
const mockFinalizeQuote = vi.mocked(finalizeQuote);
const mockAcceptQuote = vi.mocked(acceptQuote);
const mockCancelQuote = vi.mocked(cancelQuote);
const mockResolvePromoDiscountPct = vi.mocked(resolvePromoDiscountPct);
const mockGetOrganizationById = vi.mocked(getOrganizationById);
const mockGetCourseByStripeId = vi.mocked(getCourseByStripeId);
const mockFinalizeAndSendInvoiceIfNeeded = vi.mocked(
  finalizeAndSendInvoiceIfNeeded,
);
const mockNotifyQuoteRequested = vi.mocked(notifyQuoteRequested);

function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: "org_1",
    name: "Acme Corp",
    stripeCustomerId: "cus_123",
    discountPercentage: 0,
    paymentTermDays: null,
    invoiceFinalizationPolicy: "AUTOMATIC",
    currency: "eur",
    ...overrides,
  } as Organization;
}

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: "course_1",
    name: "Test Course",
    stripeProductId: "prod_1",
    archived: false,
    prices: [
      { stripePriceId: "price_eur", amount: 129_900, currency: "eur" },
      { stripePriceId: "price_usd", amount: 139_900, currency: "usd" },
    ],
    ...overrides,
  } as Course;
}

function makeQuote(
  overrides: Partial<Stripe.Quote> = {},
): Stripe.Response<Stripe.Quote> {
  return {
    id: "qt_1",
    object: "quote",
    status: "draft",
    customer: "cus_123",
    invoice: null,
    ...overrides,
  } as Stripe.Response<Stripe.Quote>;
}

beforeEach(() => {
  vi.clearAllMocks();
  flags.quoteRequestEnabled = false;
  requestingOrganization.current = makeOrganization();
  mockResolvePromoDiscountPct.mockResolvedValue(0);
  mockGetOrganizationById.mockResolvedValue(makeOrganization());
  mockGetCourseByStripeId.mockResolvedValue(makeCourse());
  mockBuildQuoteParams.mockResolvedValue({ customer: "cus_123" });
  mockCreateQuote.mockResolvedValue(makeQuote());
  mockFinalizeQuote.mockResolvedValue(makeQuote({ status: "open" }));
});

describe("createQuoteAction", () => {
  const input = {
    organizationId: "org_1",
    stripeProductId: "prod_1",
    quantity: 10,
    expiresInDays: 30,
  };

  it("builds params with the EUR price for a EUR organization, creates and finalizes the quote", async () => {
    const organization = makeOrganization();
    mockGetOrganizationById.mockResolvedValue(organization);
    const params = { customer: "cus_123" };
    mockBuildQuoteParams.mockResolvedValue(params);

    const result = await createQuoteAction({ ...input, reference: "PO-42" });

    expect(result?.serverError).toBeUndefined();
    expect(mockBuildQuoteParams).toHaveBeenCalledWith(
      expect.objectContaining({
        organization,
        priceId: "price_eur",
        quantity: 10,
        reference: "PO-42",
        promoDiscountPct: 0,
        expiresInDays: 30,
      }),
    );
    expect(mockCreateQuote).toHaveBeenCalledWith(params);
    expect(mockFinalizeQuote).toHaveBeenCalledWith("qt_1");
  });

  it("quotes the USD price for a USD organization", async () => {
    mockGetOrganizationById.mockResolvedValue(
      makeOrganization({ currency: "usd" }),
    );

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(mockBuildQuoteParams).toHaveBeenCalledWith(
      expect.objectContaining({ priceId: "price_usd" }),
    );
  });

  it("refuses a course without a price in the organization's currency", async () => {
    mockGetOrganizationById.mockResolvedValue(
      makeOrganization({ currency: "usd" }),
    );
    mockGetCourseByStripeId.mockResolvedValue(
      makeCourse({
        prices: [
          { stripePriceId: "price_eur", amount: 129_900, currency: "eur" },
        ],
      }),
    );

    const result = await createQuoteAction({ ...input, promoCode: "SAVE25" });

    expect(result?.serverError).toBe("This course has no price in USD");
    expect(mockResolvePromoDiscountPct).not.toHaveBeenCalled();
    expect(mockBuildQuoteParams).not.toHaveBeenCalled();
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });

  it("resolves the promo code server-side against the org's customer", async () => {
    mockResolvePromoDiscountPct.mockResolvedValue(25);

    await createQuoteAction({ ...input, promoCode: "SAVE25" });

    expect(mockResolvePromoDiscountPct).toHaveBeenCalledWith(
      "SAVE25",
      "cus_123",
    );
    expect(mockBuildQuoteParams).toHaveBeenCalledWith(
      expect.objectContaining({ promoDiscountPct: 25 }),
    );
  });

  it("passes the one-time discount on as the promo percentage", async () => {
    await createQuoteAction({ ...input, discountPct: 15 });

    expect(mockBuildQuoteParams).toHaveBeenCalledWith(
      expect.objectContaining({ promoDiscountPct: 15 }),
    );
  });

  it.each([
    [25, 15, 25],
    [10, 30, 30],
  ])("keeps the higher of promo %i%% and one-time %i%%", async (promo, discountPct, expected) => {
    mockResolvePromoDiscountPct.mockResolvedValue(promo);

    await createQuoteAction({ ...input, promoCode: "SAVE", discountPct });

    expect(mockBuildQuoteParams).toHaveBeenCalledWith(
      expect.objectContaining({ promoDiscountPct: expected }),
    );
  });

  it("rejects a one-time discount above 100%", async () => {
    await expect(
      createQuoteAction({ ...input, discountPct: 101 }),
    ).rejects.toThrow();
    expect(mockBuildQuoteParams).not.toHaveBeenCalled();
  });

  it("fails when the organization does not exist", async () => {
    mockGetOrganizationById.mockResolvedValue(null);

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeTruthy();
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });

  it("fails when the organization has no Stripe customer", async () => {
    mockGetOrganizationById.mockResolvedValue(
      makeOrganization({ stripeCustomerId: null }),
    );

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBeTruthy();
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });

  it("fails when the course is archived", async () => {
    mockGetCourseByStripeId.mockResolvedValue(makeCourse({ archived: true }));

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Course is not available for quotes");
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });

  it("cancels the draft and reports the finalize error when finalize fails", async () => {
    mockFinalizeQuote.mockRejectedValue(new ActionError("Finalize rejected"));

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Finalize rejected");
    expect(mockCancelQuote).toHaveBeenCalledWith("qt_1");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reports the finalize error and logs when cancelling the draft also fails", async () => {
    mockFinalizeQuote.mockRejectedValue(new ActionError("Finalize rejected"));
    mockCancelQuote.mockRejectedValue(new Error("Cancel rejected"));

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Finalize rejected");
    expect(mockCancelQuote).toHaveBeenCalledWith("qt_1");
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Cancel rejected"),
    );
  });

  it("fails when no course matches the product", async () => {
    mockGetCourseByStripeId.mockResolvedValue(null);

    const result = await createQuoteAction(input);

    expect(result?.serverError).toBe("Course is not available for quotes");
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });
});

describe("acceptQuoteAction", () => {
  const input = { organizationId: "org_1", quoteId: "qt_1" };

  it("accepts the quote and finalizes the generated draft invoice per policy", async () => {
    const organization = makeOrganization();
    mockGetOrganizationById.mockResolvedValue(organization);
    const invoice = { id: "in_9", object: "invoice" } as Stripe.Invoice;
    const accepted = makeQuote({ status: "accepted", invoice });
    mockAcceptQuote.mockResolvedValue(accepted);
    mockGeneratedInvoiceOf.mockReturnValue(invoice);

    const result = await acceptQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(mockAcceptQuote).toHaveBeenCalledWith("qt_1");
    expect(mockGeneratedInvoiceOf).toHaveBeenCalledWith(accepted);
    expect(mockFinalizeAndSendInvoiceIfNeeded).toHaveBeenCalledWith(
      invoice,
      organization,
    );
  });

  it("fails when the organization does not exist", async () => {
    mockGetOrganizationById.mockResolvedValue(null);

    const result = await acceptQuoteAction(input);

    expect(result?.serverError).toBeTruthy();
    expect(mockAcceptQuote).not.toHaveBeenCalled();
  });
});

describe("cancelQuoteAction", () => {
  it("cancels the quote and refreshes the Inbox", async () => {
    mockCancelQuote.mockResolvedValue(makeQuote({ status: "canceled" }));

    const result = await cancelQuoteAction({
      organizationId: "org_1",
      quoteId: "qt_1",
    });

    expect(result?.serverError).toBeUndefined();
    expect(mockCancelQuote).toHaveBeenCalledWith("qt_1");
    expect(resetInboxCountMemo).toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });
});

describe("requestQuoteAction", () => {
  const input = { stripeProductId: "prod_1", quantity: 5 };

  it("is rejected while the feature flag is off", async () => {
    const result = await requestQuoteAction(input);

    expect(result?.serverError).toBe("Quote requests are not available.");
    expect(mockCreateQuote).not.toHaveBeenCalled();
    expect(mockNotifyQuoteRequested).not.toHaveBeenCalled();
  });

  it("creates an unpriced draft quote and notifies Teams when the flag is on", async () => {
    flags.quoteRequestEnabled = true;
    mockCreateQuote.mockResolvedValue(makeQuote({ id: "qt_req" }));

    const result = await requestQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(mockCreateQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: "cus_123",
        line_items: [{ price: "price_eur", quantity: 5 }],
      }),
    );
    expect(mockCreateQuote).not.toHaveBeenCalledWith(
      expect.objectContaining({ discounts: expect.anything() }),
    );
    expect(mockFinalizeQuote).not.toHaveBeenCalled();
    expect(mockNotifyQuoteRequested).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationName: "Acme Corp",
        courseName: "Test Course",
        quantity: 5,
        quoteId: "qt_req",
      }),
    );
  });

  it("fails when the organization has no Stripe customer", async () => {
    flags.quoteRequestEnabled = true;
    requestingOrganization.current = makeOrganization({
      stripeCustomerId: null,
    });

    const result = await requestQuoteAction(input);

    expect(result?.serverError).toBeTruthy();
    expect(mockCreateQuote).not.toHaveBeenCalled();
  });

  it("requests the USD price for a USD organization", async () => {
    flags.quoteRequestEnabled = true;
    requestingOrganization.current = makeOrganization({ currency: "usd" });

    const result = await requestQuoteAction(input);

    expect(result?.serverError).toBeUndefined();
    expect(mockCreateQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        line_items: [{ price: "price_usd", quantity: 5 }],
      }),
    );
  });

  it("refuses a course without a price in the organization's currency", async () => {
    flags.quoteRequestEnabled = true;
    requestingOrganization.current = makeOrganization({ currency: "usd" });
    mockGetCourseByStripeId.mockResolvedValue(
      makeCourse({
        prices: [
          { stripePriceId: "price_eur", amount: 129_900, currency: "eur" },
        ],
      }),
    );

    const result = await requestQuoteAction(input);

    expect(result?.serverError).toBe("This course has no price in USD");
    expect(mockCreateQuote).not.toHaveBeenCalled();
    expect(mockNotifyQuoteRequested).not.toHaveBeenCalled();
  });
});
