import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { FakeServices } from "../../../tests/fakes/fake-services";

let fake: FakeServices;
let loadOrganizationOpenItems: typeof import("@/features/inbox/load").loadOrganizationOpenItems;

const nowInSeconds = () => Math.floor(Date.now() / 1000);

beforeAll(async () => {
  fake = await new FakeServices().start();
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  process.env.STRIPE_API_BASE_URL = fake.stripeUrl;
  process.env.STRIPE_ACCOUNT_ID = "acct_test";
  ({ loadOrganizationOpenItems } = await import("@/features/inbox/load"));
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.reset();
});

const seedCustomerWithOpenItems = (name: string) => {
  const customerId = fake.stripe.seedCustomer({ name });
  const { priceId } = fake.stripe.seedProduct({ name: "Pro Course" });
  const invoiceId = fake.stripe.seedInvoice(customerId, [
    { priceId, quantity: 3 },
  ]);
  const quoteId = fake.stripe.seedQuote({
    customerId,
    status: "open",
    lines: [{ priceId, quantity: 2 }],
  });

  return { customerId, priceId, invoiceId, quoteId };
};

describe("loadOrganizationOpenItems", () => {
  test("returns nothing when the organization has no Stripe customer", async () => {
    seedCustomerWithOpenItems("Acme");

    const items = await loadOrganizationOpenItems({
      id: "org_acme",
      name: "Acme",
      stripeCustomerId: null,
    });

    expect(items).toEqual({ draftInvoices: [], openQuotes: [] });
    expect(fake.requests()).toEqual([]);
  });

  test("shows the customer's draft invoices and open quotes as inbox rows", async () => {
    const acme = seedCustomerWithOpenItems("Acme");

    const items = await loadOrganizationOpenItems({
      id: "org_acme",
      name: "Acme",
      stripeCustomerId: acme.customerId,
    });

    expect(items.draftInvoices).toEqual([
      expect.objectContaining({
        id: acme.invoiceId,
        organizationId: "org_acme",
        organizationName: "Acme",
        lineSummary: "3 × Pro Course",
        href: "/admin/organizations/org_acme",
        dashboardUrl: `https://dashboard.stripe.com/acct_test/invoices/${acme.invoiceId}`,
      }),
    ]);
    expect(items.openQuotes).toEqual([
      expect.objectContaining({
        id: acme.quoteId,
        organizationId: "org_acme",
        lineSummary: "2 × Pro Course",
        dashboardUrl: `https://dashboard.stripe.com/acct_test/quotes/${acme.quoteId}`,
      }),
    ]);
  });

  test("leaves out other customers' items, finalized invoices and non-open quotes", async () => {
    const acme = seedCustomerWithOpenItems("Acme");
    seedCustomerWithOpenItems("Globex");
    fake.stripe.seedInvoice(acme.customerId, [], { status: "open" });
    fake.stripe.seedQuote({ customerId: acme.customerId, status: "draft" });

    const items = await loadOrganizationOpenItems({
      id: "org_acme",
      name: "Acme",
      stripeCustomerId: acme.customerId,
    });

    expect(items.draftInvoices.map((row) => row.id)).toEqual([acme.invoiceId]);
    expect(items.openQuotes.map((row) => row.id)).toEqual([acme.quoteId]);
  });

  test("leaves out open quotes that have expired", async () => {
    const customerId = fake.stripe.seedCustomer({ name: "Acme" });
    fake.stripe.seedQuote({
      customerId,
      status: "open",
      expiresAt: nowInSeconds() - 60,
    });

    const items = await loadOrganizationOpenItems({
      id: "org_acme",
      name: "Acme",
      stripeCustomerId: customerId,
    });

    expect(items.openQuotes).toEqual([]);
  });
});
