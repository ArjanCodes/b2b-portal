import { z } from "zod";

export const reinviteOrganizationMemberSchema = z.object({
  email: z.string().email(),
});

export const uninviteOrganizationMemberSchema = z.object({
  email: z.string().email(),
});

export const removeOrganizationMemberSchema = z.object({
  memberUserId: z.string(),
});
