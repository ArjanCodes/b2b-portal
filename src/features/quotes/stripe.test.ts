import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptQuote } from "@/features/quotes/stripe";
import stripe from "@/lib/integrations/stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: {
    quotes: {
      accept: vi.fn(),
    },
  },
}));

const mockAccept = vi.mocked(stripe.quotes.accept);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("acceptQuote", () => {
  it("expands the generated invoice so callers can finalize it immediately", async () => {
    await acceptQuote("qt_123");

    expect(mockAccept).toHaveBeenCalledWith("qt_123", { expand: ["invoice"] });
  });
});
