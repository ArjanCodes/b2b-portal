import { z } from "zod";

export const inviteMemberSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  email: z.string().email({ message: "Please provide a valid email address" }),
  role: z.enum(["ADMIN", "USER"]).default("ADMIN").optional(),
});

export const reinviteOrganizationMemberSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const uninviteOrganizationMemberSchema = z.object({
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const removeOrganizationMemberSchema = z.object({
  memberUserId: z.string().min(1, { message: "Member user ID is required" }),
});
