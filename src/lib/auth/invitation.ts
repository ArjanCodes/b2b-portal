import type { Invitation } from "@prisma/client";
import {
  createInvitation,
  deleteInvitationById,
  getInvitationByEmail,
} from "@/features/organizations/db";
import {
  createDate,
  isWithinExpirationDate,
  TimeSpan,
} from "@/lib/helpers/date";
import { readableCode } from "./crypto";

export const INVITATION_TTL_DAYS = 7;

export const generateInvitation = async ({
  name,
  email,
  role,
  organizationId,
}: {
  name: string;
  email: string;
  role: "ADMIN" | "USER";
  organizationId: string;
}): Promise<Invitation> => {
  const existingInvitation = await getInvitationByEmail({
    email,
    organizationId,
  });

  if (
    existingInvitation &&
    isWithinExpirationDate(existingInvitation.expiresAt)
  ) {
    return existingInvitation;
  } else if (existingInvitation) {
    await deleteInvitationById(existingInvitation.id);
  }

  const code = readableCode(8);

  const invitation = await createInvitation({
    name,
    email,
    organizationId,
    code,
    role,
    status: "PENDING",
    expiresAt: createDate(new TimeSpan(INVITATION_TTL_DAYS, "d")),
  });
  return invitation;
};
