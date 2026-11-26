import { Currency, type Organization } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listCurrencyLocks } from "@/features/billing/stripe";
import { setOrganizationCurrencyAction } from "@/features/organizations/actions/members";
import { updateOrganizationById } from "@/features/organizations/db";

const { activeOrganization } = vi.hoisted(() => ({
  activeOrganization: { current: undefined as unknown },
}));

vi.mock("@/lib/safe-action", async () => {
  const { DomainError } =
    await vi.importActual<typeof import("@/lib/errors")>("@/lib/errors");

  class ActionError extends DomainError {}

  type Handler = (args: {
    parsedInput: unknown;
    ctx: Record<string, unknown>;
  }) => Promise<unknown>;

  const makeClient = (ctx: () => Record<string, unknown>) => ({
    inputSchema: (schema: { parse: (value: unknown) => unknown }) => ({
      action: (handler: Handler) => async (input: unknown) => {
        const parsedInput = schema.parse(input);
        try {
          return { data: await handler({ parsedInput, ctx: ctx() }) };
        } catch (error) {
          if (error instanceof DomainError) {
            return { serverError: error.message };
          }
          throw error;
        }
      },
    }),
  });

  const organizationContext = () => ({
    user: { id: "user_1" },
    organization: activeOrganization.current,
  });

  return {
    ActionError,
    organizationActionClient: makeClient(organizationContext),
    organizationAdminActionClient: makeClient(organizationContext),
    activeOrganizationActionClient: makeClient(organizationContext),
    activeOrganizationAdminActionClient: makeClient(organizationContext),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/db", () => ({}));
vi.mock("@/features/organizations/db", () => ({
  updateOrganizationById: vi.fn(),
}));
vi.mock("@/features/organizations/invitations", () => ({}));
vi.mock("@/features/billing/stripe", () => ({ listCurrencyLocks: vi.fn() }));
vi.mock("@/lib/integrations/scaleway", () => ({}));

const mockListCurrencyLocks = vi.mocked(listCurrencyLocks);
const mockUpdateOrganizationById = vi.mocked(updateOrganizationById);

const noLocks = { quotes: [], invoices: [], invoiceItems: [] };

beforeEach(() => {
  vi.clearAllMocks();
  activeOrganization.current = {
    id: "org_1",
    currency: Currency.eur,
    stripeCustomerId: "cus_1",
  } as Organization;
  mockListCurrencyLocks.mockResolvedValue(noLocks);
});

describe("setOrganizationCurrencyAction", () => {
  it("switches the currency when nothing blocks it", async () => {
    const result = await setOrganizationCurrencyAction({
      currency: Currency.usd,
    });

    expect(result).toEqual({ data: { currency: Currency.usd } });
    expect(mockListCurrencyLocks).toHaveBeenCalledWith("cus_1");
    expect(mockUpdateOrganizationById).toHaveBeenCalledWith("org_1", {
      currency: Currency.usd,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard", "layout");
  });

  it("refuses the switch and names the blocker", async () => {
    mockListCurrencyLocks.mockResolvedValue({
      ...noLocks,
      invoiceItems: [{ id: "ii_1", invoice: null } as Stripe.InvoiceItem],
    });

    const result = await setOrganizationCurrencyAction({
      currency: Currency.usd,
    });

    expect(result).toEqual({
      serverError:
        "A pending invoice item in EUR blocks the switch. Remove it before switching to USD.",
    });
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });

  it("rejects an unknown currency", async () => {
    await expect(
      setOrganizationCurrencyAction({ currency: "gbp" as Currency }),
    ).rejects.toThrow();
    expect(mockUpdateOrganizationById).not.toHaveBeenCalled();
  });
});
