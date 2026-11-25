import { describe, expect, it } from "vitest";
import { fake } from "../../../tests/helpers/unit-fake";
import { createInvoice, finalizeAndSendInvoice } from "./stripe";

const seedDraft = () => {
  const customerId = fake.stripe.seedCustomer({ name: "Acme Corp" });
  const { priceId } = fake.stripe.seedProduct({ unitAmount: 5000 });
  return fake.stripe.seedInvoice(customerId, [{ priceId, quantity: 2 }]);
};

describe("finalizeAndSendInvoice", () => {
  it("leaves the invoice open, sent, and collected automatically", async () => {
    const invoiceId = seedDraft();

    await finalizeAndSendInvoice(invoiceId);

    const invoice = fake.stripe.getInvoice(invoiceId);
    expect(invoice).toMatchObject({ status: "open", auto_advance: true });
    expect(invoice?.number).toBeTruthy();
    expect(invoice?.sent_at).not.toBeNull();
  });
});

describe("createInvoice", () => {
  it("always creates a draft that Stripe will not finalize on its own", async () => {
    const customer = fake.stripe.seedCustomer({ name: "Acme Corp" });

    const { id } = await createInvoice({
      customer,
      collection_method: "send_invoice",
    });

    expect(fake.stripe.getInvoice(id)).toMatchObject({
      customer,
      status: "draft",
      auto_advance: false,
      collection_method: "send_invoice",
    });
  });
});
