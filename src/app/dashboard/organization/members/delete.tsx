"use client";
import { uninviteOrganizationMemberAction } from "@/actions/organization/members";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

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
        toast.error(
          error.fetchError || error.serverError || "Failed to uninvite member",
        );
      },
    },
  );

  const handleResend = async () => {
    await executeAsync({ email: props.email });
  };

  return (
    <Button variant="destructive" onClick={handleResend} disabled={isExecuting}>
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Uninvite
    </Button>
  );
};
