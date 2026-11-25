import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getInvoiceById,
  resolvePromoCode,
  resolvePromoDiscountPct,
} from "@/features/orders/stripe";
import { DomainError } from "@/lib/errors";
import stripe from "@/lib/integrations/stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: {
    promotionCodes: { list: vi.fn() },
    coupons: { retrieve: vi.fn() },
    invoices: { list: vi.fn(), retrieve: vi.fn() },
  },
}));

const mockListPromos = vi.mocked(stripe.promotionCodes.list);
const mockRetrieveCoupon = vi.mocked(stripe.coupons.retrieve);
const mockRetrieveInvoice = vi.mocked(stripe.invoices.retrieve);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("resolvePromoCode", () => {
  it("rejects amount-off coupons instead of returning a silent zero discount", async () => {
    mockListPromos.mockResolvedValue({
      data: [
        {
          code: "FLAT50",
          promotion: { type: "coupon", coupon: "coup_flat" },
        },
      ],
    } as never);
    mockRetrieveCoupon.mockResolvedValue({
      id: "coup_flat",
      valid: true,
      percent_off: null,
      amount_off: 5_000,
    } as never);

    await expect(resolvePromoCode("FLAT50")).rejects.toThrow(DomainError);
  });
});

describe("resolvePromoDiscountPct", () => {
  it("returns 0 when the promo code fails domain validation (e.g. expired)", async () => {
    mockListPromos.mockResolvedValue({ data: [] } as never);

    expect(await resolvePromoDiscountPct("EXPIRED")).toBe(0);
  });

  it("propagates unexpected Stripe errors instead of returning 0", async () => {
    mockListPromos.mockRejectedValue(new Error("Stripe unavailable"));

    await expect(resolvePromoDiscountPct("SAVE20")).rejects.toThrow(
      "Stripe unavailable",
    );
  });
});

describe("getInvoiceById", () => {
  it("returns null on a Stripe 404 invalid request error", async () => {
    mockRetrieveInvoice.mockRejectedValue(
      new Stripe.errors.StripeInvalidRequestError({
        type: "invalid_request_error",
        message: "No such invoice",
        statusCode: 404,
      }),
    );

    expect(await getInvoiceById("in_missing")).toBeNull();
  });

  it("propagates non-404 Stripe errors instead of masking outages as 404", async () => {
    mockRetrieveInvoice.mockRejectedValue(
      new Stripe.errors.StripeAPIError({
        type: "api_error",
        message: "Stripe 500",
        statusCode: 500,
      }),
    );

    await expect(getInvoiceById("in_outage")).rejects.toThrow("Stripe 500");
  });
});
