import { afterEach, describe, expect, it, vi } from "vitest";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("stripeDashboardUrl", () => {
  it("scopes every resource to the configured account", () => {
    vi.stubEnv("STRIPE_ACCOUNT_ID", "acct_123");

    expect(stripeDashboardUrl("invoices", "in_1")).toBe(
      "https://dashboard.stripe.com/acct_123/invoices/in_1",
    );
    expect(stripeDashboardUrl("customers", "cus_1")).toBe(
      "https://dashboard.stripe.com/acct_123/customers/cus_1",
    );
    expect(stripeDashboardUrl("quotes", "qt_1")).toBe(
      "https://dashboard.stripe.com/acct_123/quotes/qt_1",
    );
  });
});
