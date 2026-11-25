import type { Course, Organization } from "@prisma/client";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  constructInvoice,
  finalizeAndSendInvoiceIfNeeded,
  notifyOrderPlaced,
} from "@/features/billing/core";
import { getCourseByStripeId } from "@/features/courses/db";
import { createOrderAction } from "@/features/orders/actions";
import { resolvePromoDiscountPct } from "@/features/orders/stripe";

const { requestingOrganization } = vi.hoisted(() => ({
  requestingOrganization: { current: undefined as unknown },
}));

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
    activeOrganizationActionClient: makeClient(() => ({
      user: { id: "user_1" },
      organization: requestingOrganization.current,
    })),
    organizationActionClient: makeClient(() => ({
      user: { id: "user_1" },
      organization: requestingOrganization.current,
    })),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/features/billing/core", () => ({
  constructInvoice: vi.fn(),
  finalizeAndSendInvoiceIfNeeded: vi.fn(),
  notifyOrderPlaced: vi.fn(),
}));

vi.mock("@/features/courses/db", () => ({
  getCourseByStripeId: vi.fn(),
}));

vi.mock("@/features/orders/stripe", () => ({
  resolvePromoCode: vi.fn(),
  resolvePromoDiscountPct: vi.fn(),
}));

const mockConstructInvoice = vi.mocked(constructInvoice);
const mockGetCourseByStripeId = vi.mocked(getCourseByStripeId);
const mockResolvePromoDiscountPct = vi.mocked(resolvePromoDiscountPct);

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

const input = { stripeProductId: "prod_1", quantity: 3, reference: "" };

beforeEach(() => {
  vi.clearAllMocks();
  requestingOrganization.current = makeOrganization();
  mockResolvePromoDiscountPct.mockResolvedValue(0);
  mockConstructInvoice.mockResolvedValue({ id: "in_1" } as Stripe.Invoice);
});

describe("createOrderAction", () => {
  it("invoices a USD organization with the course's USD price", async () => {
    requestingOrganization.current = makeOrganization({ currency: "usd" });
    mockGetCourseByStripeId.mockResolvedValue(makeCourse());

    const result = await createOrderAction(input);

    expect(result.data?.invoice.id).toBe("in_1");
    expect(mockConstructInvoice).toHaveBeenCalledWith(
      expect.objectContaining({
        price: {
          stripePriceId: "price_usd",
          amount: 139_900,
          currency: "usd",
        },
        quantity: 3,
      }),
    );
  });

  it("refuses a course without a price in the organization currency before any Stripe call", async () => {
    requestingOrganization.current = makeOrganization({ currency: "usd" });
    mockGetCourseByStripeId.mockResolvedValue(
      makeCourse({
        prices: [
          { stripePriceId: "price_eur", amount: 129_900, currency: "eur" },
        ],
      }),
    );

    const result = await createOrderAction(input);

    expect(result.serverError).toBe("This course is not available in USD");
    expect(mockResolvePromoDiscountPct).not.toHaveBeenCalled();
    expect(mockConstructInvoice).not.toHaveBeenCalled();
    expect(vi.mocked(notifyOrderPlaced)).not.toHaveBeenCalled();
    expect(vi.mocked(finalizeAndSendInvoiceIfNeeded)).not.toHaveBeenCalled();
  });

  it("refuses an unknown course", async () => {
    mockGetCourseByStripeId.mockResolvedValue(null);

    const result = await createOrderAction(input);

    expect(result.serverError).toBe("Course not found");
    expect(mockConstructInvoice).not.toHaveBeenCalled();
  });

  it("resolves promoDiscountPct server-side and ignores any client-supplied discount percentage", async () => {
    mockGetCourseByStripeId.mockResolvedValue(makeCourse());
    mockResolvePromoDiscountPct.mockResolvedValue(15);

    await createOrderAction({
      ...input,
      promoCode: "SAVE15",
      ...({ promoDiscountPct: 99, discountPercentage: 99 } as Record<
        string,
        unknown
      >),
    });

    expect(mockResolvePromoDiscountPct).toHaveBeenCalledWith(
      "SAVE15",
      "cus_123",
    );
    expect(mockConstructInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ promoDiscountPct: 15 }),
    );
  });
});
