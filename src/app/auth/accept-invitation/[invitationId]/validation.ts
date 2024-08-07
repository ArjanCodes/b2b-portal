import { z } from "zod";

export const acceptInvitationSchema = z.object({
  invitationId: z.string().min(1),
  code: z.string().length(6),
});
