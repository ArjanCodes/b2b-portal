"use client";

import { KeyRound } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { adminSendPasswordResetLinkAction } from "@/features/organizations/actions/admin";

type Props = {
  organizationId: string;
  userId: string;
  email: string;
};

export const ResetUserPassword = (props: Props) => {
  const { organizationId, userId, email } = props;

  const { execute, isExecuting } = useAction(adminSendPasswordResetLinkAction, {
    onSuccess: () => {
      toast.success(`Password reset link sent to ${email}`);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "Failed to send the password reset link",
      );
    },
  });

  return (
    <RowAction
      icon={KeyRound}
      label="Reset password"
      ariaLabel={`Send password reset link to ${email}`}
      disabled={isExecuting}
      onClick={() => execute({ organizationId, userId })}
    />
  );
};
