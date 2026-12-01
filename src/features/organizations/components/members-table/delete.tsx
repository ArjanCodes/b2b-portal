"use client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { Button } from "@/components/ui/button";
import { uninviteOrganizationMemberAction } from "@/features/organizations/actions/members";
import { runWithFeedback } from "@/hooks/run-with-feedback";

type Props = {
  email: string;
};

export const DeleteInvite = (props: Props) => {
  const { executeAsync, isExecuting } = useAction(
    uninviteOrganizationMemberAction,
  );

  const handleUninvite = () =>
    runWithFeedback(() => executeAsync({ email: props.email }), {
      successMessage: "Invitation deleted successfully",
      errorMessage: "Failed to uninvite member",
    });

  return (
    <Button variant="danger" onClick={handleUninvite} disabled={isExecuting}>
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Uninvite
    </Button>
  );
};
