import type { Organization, OrganizationStatus, Role } from "@prisma/client";
import { headers } from "next/headers";
import { DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOrganizationById } from "@/features/organizations/db";
import {
  ORGANIZATION_ADMIN_REQUIRED_MESSAGE,
  ORGANIZATION_NOT_ACTIVE_MESSAGE,
  ORGANIZATION_NOT_FOUND_MESSAGE,
} from "@/lib/auth/policy";
import type { AuthedSession } from "@/lib/auth/session";
import { getCurrentSession } from "@/lib/auth/session";
import { logger } from "@/lib/helpers/logger";
import { CURRENCY_LOCKED_MESSAGE } from "@/lib/integrations/stripe-errors";
import {
  ActionError,
  activeOrganizationActionClient,
  activeOrganizationAdminActionClient,
  authActionClient,
  organizationActionClient,
  organizationAdminActionClient,
  publicActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

vi.mock("@/features/organizations/db", () => ({
  getOrganizationById: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ getCurrentSession: vi.fn() }));

vi.mock("@/lib/helpers/logger", () => ({
  logger: { error: vi.fn(), warning: vi.fn() },
}));

const mockGetCurrentSession = vi.mocked(getCurrentSession);
const mockGetOrganizationById = vi.mocked(getOrganizationById);

const sessionFor = (isSysAdmin: boolean, role: Role = "ADMIN") =>
  ({
    user: {
      id: "user_1",
      emailVerified: true,
      isSysAdmin,
      role,
      organizationId: "org_1",
    },
    session: { id: "session_1", impersonatedBy: null },
  }) as unknown as AuthedSession;

const organizationWith = (status: OrganizationStatus) =>
  ({ id: "org_1", status }) as unknown as Organization;

const stripeError = (message: string) =>
  new Stripe.errors.StripeInvalidRequestError({
    message,
    type: "invalid_request_error",
    code: "parameter_invalid",
    requestId: "req_123",
  });

const throwing = (error: Error) => async () => {
  throw error;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("sysAdminActionClient", () => {
  beforeEach(() => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(true));
  });

  it("returns Stripe's message for a Stripe error and logs it", async () => {
    const action = sysAdminActionClient.action(
      throwing(stripeError("This customer has no attached payment source")),
    );

    const result = await action();

    expect(result?.serverError).toBe(
      "This customer has no attached payment source",
    );
    expect(logger.error).toHaveBeenCalledWith(
      "[req_123] This customer has no attached payment source",
    );
  });

  it("translates Stripe's currency mismatch into the open-item explanation", async () => {
    const action = sysAdminActionClient.action(
      throwing(
        stripeError(
          "The currency of the prices specified on the line items must match the currency of the customer.",
        ),
      ),
    );

    const result = await action();

    expect(result?.serverError).toBe(CURRENCY_LOCKED_MESSAGE);
  });

  it("keeps the generic message for an unexpected error", async () => {
    const action = sysAdminActionClient.action(
      throwing(new Error("database down")),
    );

    const result = await action();

    expect(result?.serverError).toBe(DEFAULT_SERVER_ERROR_MESSAGE);
  });

  it("still rejects a user who is not a sysadmin", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false));
    const handler = vi.fn();

    const result = await sysAdminActionClient.action(handler)();

    expect(result?.serverError).toBe("Unauthorized");
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("customer-facing clients", () => {
  beforeEach(() => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false));
  });

  it("returns the generic message for a Stripe error and logs it", async () => {
    const action = authActionClient.action(
      throwing(stripeError("This customer has no attached payment source")),
    );

    const result = await action();

    expect(result?.serverError).toBe(DEFAULT_SERVER_ERROR_MESSAGE);
    expect(logger.error).toHaveBeenCalledWith(
      "[req_123] This customer has no attached payment source",
    );
  });

  it("returns the message of a domain error", async () => {
    const action = authActionClient.action(
      throwing(new ActionError("Seat limit reached")),
    );

    const result = await action();

    expect(result?.serverError).toBe("Seat limit reached");
  });
});

describe("organizationActionClient", () => {
  beforeEach(() => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false));
  });

  it("rejects when the user's organization does not exist", async () => {
    mockGetOrganizationById.mockResolvedValue(null);
    const handler = vi.fn();

    const result = await organizationActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_FOUND_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("allows a pending organization and attaches it to ctx", async () => {
    const org = organizationWith("PENDING");
    mockGetOrganizationById.mockResolvedValue(org);

    const result = await organizationActionClient.action(async ({ ctx }) => ({
      orgId: ctx.organization.id,
    }))();

    expect(result?.data).toEqual({ orgId: "org_1" });
  });
});

describe("activeOrganizationActionClient", () => {
  beforeEach(() => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false));
  });

  it("rejects a pending organization", async () => {
    mockGetOrganizationById.mockResolvedValue(organizationWith("PENDING"));
    const handler = vi.fn();

    const result = await activeOrganizationActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects a disabled organization", async () => {
    mockGetOrganizationById.mockResolvedValue(organizationWith("DISABLED"));
    const handler = vi.fn();

    const result = await activeOrganizationActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("allows an active organization", async () => {
    mockGetOrganizationById.mockResolvedValue(organizationWith("ACTIVE"));

    const result = await activeOrganizationActionClient.action(
      async ({ ctx }) => ({
        orgId: ctx.organization.id,
      }),
    )();

    expect(result?.data).toEqual({ orgId: "org_1" });
  });
});

describe("organizationAdminActionClient", () => {
  it("rejects a user-role member without running the handler", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "USER"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("ACTIVE"));
    const handler = vi.fn();

    const result = await organizationAdminActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("allows an admin on a pending organization", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "ADMIN"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("PENDING"));

    const result = await organizationAdminActionClient.action(
      async ({ ctx }) => ({
        orgId: ctx.organization.id,
      }),
    )();

    expect(result?.data).toEqual({ orgId: "org_1" });
  });
});

describe("activeOrganizationAdminActionClient", () => {
  it("rejects a user-role member on an active organization", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "USER"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("ACTIVE"));
    const handler = vi.fn();

    const result = await activeOrganizationAdminActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects a user-role member on a pending organization with the admin error", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "USER"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("PENDING"));
    const handler = vi.fn();

    const result = await activeOrganizationAdminActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_ADMIN_REQUIRED_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects an admin on a pending organization", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "ADMIN"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("PENDING"));
    const handler = vi.fn();

    const result = await activeOrganizationAdminActionClient.action(handler)();

    expect(result?.serverError).toBe(ORGANIZATION_NOT_ACTIVE_MESSAGE);
    expect(handler).not.toHaveBeenCalled();
  });

  it("allows an admin on an active organization", async () => {
    mockGetCurrentSession.mockResolvedValue(sessionFor(false, "ADMIN"));
    mockGetOrganizationById.mockResolvedValue(organizationWith("ACTIVE"));

    const result = await activeOrganizationAdminActionClient.action(
      async ({ ctx }) => ({
        orgId: ctx.organization.id,
      }),
    )();

    expect(result?.data).toEqual({ orgId: "org_1" });
  });
});

describe("publicActionClient", () => {
  const requestFrom = (xForwardedFor: string | null) =>
    vi
      .mocked(headers)
      .mockResolvedValue(
        new Headers(
          xForwardedFor ? { "x-forwarded-for": xForwardedFor } : {},
        ) as unknown as Awaited<ReturnType<typeof headers>>,
      );

  const ping = publicActionClient.action(async () => ({ ok: true }));

  it("refuses the 11th call in a minute from the same client IP", async () => {
    requestFrom("203.0.113.7, 10.0.0.1");

    for (let i = 0; i < 10; i++) {
      expect((await ping())?.data).toEqual({ ok: true });
    }
    const refused = await ping();

    expect(refused?.data).toBeUndefined();
    expect(refused?.serverError).toBe(
      "Too many requests. Please try again in a minute.",
    );
  });

  it("counts each client IP separately", async () => {
    requestFrom("203.0.113.8, 10.0.0.1");
    for (let i = 0; i < 10; i++) await ping();

    requestFrom("203.0.113.9, 10.0.0.1");

    expect((await ping())?.data).toEqual({ ok: true });
  });

  it("does not limit a request without a forwarded client IP", async () => {
    requestFrom(null);

    for (let i = 0; i < 15; i++) {
      expect((await ping())?.data).toEqual({ ok: true });
    }
  });
});
