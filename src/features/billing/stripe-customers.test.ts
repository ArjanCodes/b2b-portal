import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DomainError } from "@/lib/errors";
import { FakeServices } from "../../../tests/fakes/fake-services";

let fake: FakeServices;
let billing: typeof import("@/features/billing/stripe");
let stripe: typeof import("@/lib/integrations/stripe").default;

beforeAll(async () => {
  fake = await new FakeServices().start();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;

  stripe = (await import("@/lib/integrations/stripe")).default;
  billing = await import("@/features/billing/stripe");
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
});

const taxIdValues = async (customerId: string) =>
  (await stripe.customers.listTaxIds(customerId)).data.map((t) => t.value);

describe("updateTaxIdForCustomer", () => {
  it("replaces the existing tax id", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    await billing.updateTaxIdForCustomer(customer.id, "NL001", "NL");

    await billing.updateTaxIdForCustomer(customer.id, "NL002", "NL");

    expect(await taxIdValues(customer.id)).toEqual(["NL002"]);
  });

  it("rejects with a DomainError for a country without tax id types", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });

    await expect(
      billing.updateTaxIdForCustomer(customer.id, "X1", "ZZ"),
    ).rejects.toThrow(DomainError);
  });

  it("rejects instead of adding a second tax id when the old one cannot be removed", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    await billing.updateTaxIdForCustomer(customer.id, "NL001", "NL");
    fake.failNext("DELETE /v1/customers/:customer/tax_ids/:id", 1, 500);

    await expect(
      billing.updateTaxIdForCustomer(customer.id, "NL002", "NL"),
    ).rejects.toThrow(DomainError);
    expect(await taxIdValues(customer.id)).toEqual(["NL001"]);
  });

  it("rejects with a DomainError when Stripe refuses the new tax id", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.failNext("POST /v1/customers/:customer/tax_ids", 1, 400);

    await expect(
      billing.updateTaxIdForCustomer(customer.id, "NL001", "NL"),
    ).rejects.toThrow(DomainError);
  });
});

describe("deleteCustomer", () => {
  it("treats an already deleted customer as deleted", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    await billing.deleteCustomer(customer.id);

    await expect(billing.deleteCustomer(customer.id)).resolves.toBeUndefined();
  });

  it("propagates any other Stripe failure", async () => {
    const customer = await stripe.customers.create({ name: "Acme BV" });
    fake.failNext("DELETE /v1/customers/:id", 1, 500);

    await expect(billing.deleteCustomer(customer.id)).rejects.toThrow();
  });
});
