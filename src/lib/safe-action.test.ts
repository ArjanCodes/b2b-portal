import { DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthedSession } from "@/lib/auth/session";
import { getCurrentSession } from "@/lib/auth/session";
import { logger } from "@/lib/helpers/logger";
import { CURRENCY_LOCKED_MESSAGE } from "@/lib/integrations/stripe-errors";
import {
  ActionError,
  authActionClient,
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

const sessionFor = (isSysAdmin: boolean) =>
  ({
    user: { id: "user_1", emailVerified: true, isSysAdmin },
    session: { id: "session_1", impersonatedBy: null },
  }) as unknown as AuthedSession;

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
      "This customer has no attached payment source",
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
      "This customer has no attached payment source",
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
