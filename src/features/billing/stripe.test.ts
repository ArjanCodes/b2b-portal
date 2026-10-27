import { describe, expect, it, vi } from "vitest";
import stripe from "@/lib/integrations/stripe";
import { finalizeAndSendInvoice } from "./stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: {
    invoices: {
      finalizeInvoice: vi.fn(),
      update: vi.fn(),
      sendInvoice: vi.fn(),
    },
  },
}));

describe("finalizeAndSendInvoice", () => {
  it("finalizes, enables auto_advance, then sends", async () => {
    const calls: string[] = [];
    vi.mocked(stripe.invoices.finalizeInvoice).mockImplementation(async () => {
      calls.push("finalize");
      return {} as never;
    });
    vi.mocked(stripe.invoices.update).mockImplementation(async () => {
      calls.push("update");
      return {} as never;
    });
    vi.mocked(stripe.invoices.sendInvoice).mockImplementation(async () => {
      calls.push("send");
      return {} as never;
    });

    await finalizeAndSendInvoice("in_1");

    expect(calls).toEqual(["finalize", "update", "send"]);
    expect(stripe.invoices.update).toHaveBeenCalledWith("in_1", {
      auto_advance: true,
    });
  });
});
