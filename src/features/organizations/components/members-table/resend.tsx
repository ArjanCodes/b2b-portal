"use client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
    <Button variant="outline" onClick={handleResend} disabled={isExecuting}>
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Resend invitation
    </Button>
  );
};
