"use client";

import { Send } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { adminReinviteUserAction } from "@/features/organizations/actions/admin";

type Props = {
  organizationId: string;
  email: string;
};

export const ReinviteUser = (props: Props) => {
  const { organizationId, email } = props;

  const { execute, isExecuting } = useAction(adminReinviteUserAction, {
    onSuccess: () => {
      toast.success(`Invite sent to ${email}`);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to resend the invite");
    },
  });

  return (
    <RowAction
      icon={Send}
      label="Resend invite"
      ariaLabel={`Resend invite to ${email}`}
      disabled={isExecuting}
      onClick={() => execute({ organizationId, email })}
    />
  );
};
