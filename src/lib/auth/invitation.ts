import { generateRandomString } from "@oslojs/crypto/random";
import type { Invitation } from "@prisma/client";
import {
  createInvitation,
  deleteInvitationById,
  getInvitationByEmail,
  getInvitationById,
} from "@/features/organizations/db";
import {
  createDate,
  isWithinExpirationDate,
  TimeSpan,
} from "@/lib/helpers/date";
import { alphabet } from "@/lib/helpers/random";
import { random } from "./crypto";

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

  const code = generateRandomString(random, alphabet("0-9"), 6);

  const invitation = await createInvitation({
    name,
    email,
    organizationId,
    code,
    role,
    status: "PENDING",
    expiresAt: createDate(new TimeSpan(7, "d")),
  });
  return invitation;
};

export const verifyInvitationCode = async (
  invitationId: string,
  code: string,
): Promise<boolean> => {
  const invitation = await getInvitationById(invitationId);

  if (!invitation || invitation.code !== code) {
    return false;
  }

  if (!isWithinExpirationDate(invitation.expiresAt)) {
    return false;
  }

  return true;
};
