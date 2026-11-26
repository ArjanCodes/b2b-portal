import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptQuote, retrieveQuote } from "@/features/quotes/stripe";
import stripe from "@/lib/integrations/stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: {
    quotes: {
      accept: vi.fn(),
      retrieve: vi.fn(),
    },
  },
}));

const mockAccept = vi.mocked(stripe.quotes.accept);
const mockRetrieve = vi.mocked(stripe.quotes.retrieve);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("acceptQuote", () => {
  it("expands the generated invoice and the lines so callers can complete and finalize it", async () => {
    await acceptQuote("qt_123");

    expect(mockAccept).toHaveBeenCalledWith("qt_123", {
      expand: ["invoice", "line_items"],
    });
  });
});

describe("retrieveQuote", () => {
  it("returns null when Stripe has no such quote", async () => {
    mockRetrieve.mockRejectedValue(
      new Stripe.errors.StripeInvalidRequestError({
        type: "invalid_request_error",
        code: "resource_missing",
        message: "No such quote",
        statusCode: 404,
      }),
    );

    expect(await retrieveQuote("qt_missing")).toBeNull();
  });

  it("propagates other Stripe errors instead of masking outages as 404", async () => {
    mockRetrieve.mockRejectedValue(
      new Stripe.errors.StripeAPIError({
        type: "api_error",
        message: "Stripe 500",
        statusCode: 500,
      }),
    );

    await expect(retrieveQuote("qt_outage")).rejects.toThrow("Stripe 500");
  });

  it("propagates an invalid request that is not resource_missing", async () => {
    mockRetrieve.mockRejectedValue(
      new Stripe.errors.StripeInvalidRequestError({
        type: "invalid_request_error",
        message: "Invalid quote id",
        statusCode: 400,
      }),
    );

    await expect(retrieveQuote("bad id")).rejects.toThrow("Invalid quote id");
  });
});
