"use client";
import { SendIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { reinviteOrganizationMemberAction } from "@/features/organizations/actions/members";

type Props = {
  email: string;
};

export const ResendInvite = (props: Props) => {
  const { executeAsync, isExecuting } = useAction(
    reinviteOrganizationMemberAction,
    {
      onSuccess: () => {
        toast.success("Invitation resent successfully");
      },
      onError: ({ error }) => {
        toast.error(error.serverError || "Failed to resend invitation");
      },
    },
  );

  const handleResend = async () => {
    await executeAsync({ email: props.email });
  };

  return (
    <RowAction
      icon={SendIcon}
      label="Resend invitation"
      ariaLabel={`Resend invitation to ${props.email}`}
      onClick={handleResend}
      disabled={isExecuting}
    />
  );
};
