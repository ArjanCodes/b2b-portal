import { describe, expect, test } from "vitest";
import { transitionOrganizationStatus } from "@/features/organizations/status";
import { DomainError } from "@/lib/errors";

describe("transitionOrganizationStatus", () => {
  test.each([
    ["PENDING", "activate", "ACTIVE", true],
    ["ACTIVE", "disable", "DISABLED", false],
    ["DISABLED", "enable", "ACTIVE", false],
  ] as const)(
    "%s + %s moves to %s (activation email: %s)",
    (current, action, status, sendsActivationEmail) => {
      expect(transitionOrganizationStatus(current, action)).toEqual({
        status,
        sendsActivationEmail,
      });
    },
  );

  test.each([
    ["ACTIVE", "activate"],
    ["DISABLED", "activate"],
    ["PENDING", "disable"],
    ["DISABLED", "disable"],
    ["PENDING", "enable"],
    ["ACTIVE", "enable"],
  ] as const)("rejects %s + %s", (current, action) => {
    const transition = () => transitionOrganizationStatus(current, action);

    expect(transition).toThrow(DomainError);
    expect(transition).toThrow(
      `Cannot ${action} an organization that is ${current.toLowerCase()}`,
    );
  });
});
