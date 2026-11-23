import type Stripe from "stripe";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { listInvoices } from "@/features/billing/stripe";
import { loadOrganizationOpenItems } from "@/features/inbox/load";
import { listQuotes } from "@/features/quotes/stripe";

vi.mock("@/features/billing/stripe", () => ({
  listInvoices: vi.fn(),
}));

vi.mock("@/features/quotes/stripe", () => ({
  listQuotes: vi.fn(),
}));

vi.mock("@/features/organizations/db", () => ({
  getOrganizationsByStatus: vi.fn(),
  getOrganizationsByStripeCustomerIdMap: vi.fn(),
}));

const ACME = { id: "org_acme", name: "Acme", stripeCustomerId: "cus_acme" };
const nowInSeconds = () => Math.floor(Date.now() / 1000);

const invoice = {
  id: "in_1",
  number: null,
  status: "draft",
  total: 125_000,
  currency: "eur",
  due_date: null,
  created: nowInSeconds(),
  lines: { data: [{ quantity: 3, description: "Pro Course" }] },
  customer: "cus_acme",
} as unknown as Stripe.Invoice;

const quote = (overrides: Partial<Stripe.Quote>) =>
  ({
    id: "qt_1",
    number: "QT-1",
    status: "open",
    amount_total: 150_000,
    currency: "eur",
    expires_at: nowInSeconds() + 30 * 24 * 60 * 60,
    created: nowInSeconds(),
    line_items: { data: [{ quantity: 2, description: "Pro Course" }] },
    customer: "cus_acme",
    status_transitions: { finalized_at: nowInSeconds() },
    ...overrides,
  }) as unknown as Stripe.Quote;

describe("loadOrganizationOpenItems", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_test");
  });

  test("returns nothing without calling Stripe when the organization has no customer", async () => {
    const items = await loadOrganizationOpenItems({
      ...ACME,
      stripeCustomerId: null,
    });

    expect(items).toEqual({ draftInvoices: [], openQuotes: [] });
    expect(listInvoices).not.toHaveBeenCalled();
    expect(listQuotes).not.toHaveBeenCalled();
  });

  test("reads the customer's drafts and open quotes", async () => {
    vi.mocked(listInvoices).mockResolvedValue([]);
    vi.mocked(listQuotes).mockResolvedValue([]);

    await loadOrganizationOpenItems(ACME);

    expect(listInvoices).toHaveBeenCalledWith({
      status: "draft",
      customerId: "cus_acme",
    });
    expect(listQuotes).toHaveBeenCalledWith({
      status: "open",
      customerId: "cus_acme",
    });
  });

  test("maps Stripe items into inbox rows with dashboard links", async () => {
    vi.mocked(listInvoices).mockResolvedValue([invoice]);
    vi.mocked(listQuotes).mockResolvedValue([quote({})]);

    const items = await loadOrganizationOpenItems(ACME);

    expect(items.draftInvoices).toEqual([
      expect.objectContaining({
        id: "in_1",
        organizationId: "org_acme",
        organizationName: "Acme",
        lineSummary: "3 × Pro Course",
        href: "/admin/organizations/org_acme",
        dashboardUrl: "https://dashboard.stripe.com/acct_test/invoices/in_1",
      }),
    ]);
    expect(items.openQuotes).toEqual([
      expect.objectContaining({
        id: "qt_1",
        number: "QT-1",
        organizationId: "org_acme",
        dashboardUrl: "https://dashboard.stripe.com/acct_test/quotes/qt_1",
      }),
    ]);
  });

  test("leaves out quotes that have expired", async () => {
    vi.mocked(listInvoices).mockResolvedValue([]);
    vi.mocked(listQuotes).mockResolvedValue([
      quote({ expires_at: nowInSeconds() - 60 }),
    ]);

    const items = await loadOrganizationOpenItems(ACME);

    expect(items.openQuotes).toEqual([]);
  });
});
