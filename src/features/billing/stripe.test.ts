import { describe, expect, it, vi } from "vitest";
import stripe from "@/lib/integrations/stripe";
import { createInvoice, finalizeAndSendInvoice } from "./stripe";

vi.mock("@/lib/integrations/stripe", () => ({
  default: {
    invoices: {
      create: vi.fn(),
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

describe("createInvoice", () => {
  it("always creates a draft that Stripe will not finalize on its own", async () => {
    await createInvoice({
      customer: "cus_1",
      collection_method: "send_invoice",
    });

    expect(stripe.invoices.create).toHaveBeenCalledWith({
      customer: "cus_1",
      collection_method: "send_invoice",
      auto_advance: false,
    });
  });
});
