"use client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { Button } from "@/components/ui/button";
import { reinviteOrganizationMemberAction } from "@/features/organizations/actions/members";
import { runWithFeedback } from "@/hooks/run-with-feedback";

type Props = {
  email: string;
};

export const ResendInvite = (props: Props) => {
  const { executeAsync, isExecuting } = useAction(
    reinviteOrganizationMemberAction,
  );

  const handleResend = () =>
    runWithFeedback(() => executeAsync({ email: props.email }), {
      successMessage: "Invitation resent successfully",
      errorMessage: "Failed to resend invitation",
    });

  return (
    <Button variant="outline" onClick={handleResend} disabled={isExecuting}>
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Resend invitation
    </Button>
  );
};
