import {
  createInvitation,
  deleteInvitationById,
  getInvitationByEmail,
  getInvitationById,
} from "@/lib/crud/invitations";
import { Invitation } from "@prisma/client";
import { TimeSpan, createDate, isWithinExpirationDate } from "oslo";
import { alphabet, generateRandomString } from "oslo/crypto";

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

  const code = generateRandomString(6, alphabet("0-9"));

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
