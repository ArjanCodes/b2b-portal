import type { OrganizationStatus } from "@prisma/client";
import { DomainError } from "@/lib/errors";

export const organizationStatusActions = [
  "activate",
  "disable",
  "enable",
] as const;

export type OrganizationStatusAction =
  (typeof organizationStatusActions)[number];

type Transition = { status: OrganizationStatus; sendsActivationEmail: boolean };

const transitions: Record<
  OrganizationStatusAction,
  Transition & { from: OrganizationStatus }
> = {
  activate: { from: "PENDING", status: "ACTIVE", sendsActivationEmail: true },
  disable: { from: "ACTIVE", status: "DISABLED", sendsActivationEmail: false },
  enable: { from: "DISABLED", status: "ACTIVE", sendsActivationEmail: false },
};

export function transitionOrganizationStatus(
  current: OrganizationStatus,
  action: OrganizationStatusAction,
): Transition {
  const { from, status, sendsActivationEmail } = transitions[action];

  if (current !== from) {
    throw new DomainError(
      `Cannot ${action} an organization that is ${current.toLowerCase()}`,
    );
  }

  return { status, sendsActivationEmail };
}
