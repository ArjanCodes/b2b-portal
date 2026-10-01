"use client";
import { UserMinusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { uninviteOrganizationMemberAction } from "@/features/organizations/actions/members";

type Props = {
  email: string;
};

export const DeleteInvite = (props: Props) => {
  const { executeAsync, isExecuting } = useAction(
    uninviteOrganizationMemberAction,
    {
      onSuccess: () => {
        toast.success("Invitation deleted successfully");
      },
      onError: ({ error }) => {
        toast.error(error.serverError || "Failed to uninvite member");
      },
    },
  );

  const handleResend = async () => {
    await executeAsync({ email: props.email });
  };

  return (
    <RowAction
      icon={UserMinusIcon}
      label="Uninvite"
      ariaLabel={`Uninvite ${props.email}`}
      danger
      onClick={handleResend}
      disabled={isExecuting}
    />
  );
};
