"use client";

import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { sendPasswordResetAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  adminEmail: string;
};

export const SendInviteToAdmin = (props: Props) => {
  const { organizationId, adminEmail } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    sendPasswordResetAction,
    {
      successMessage: `Invite sent to ${adminEmail}`,
      errorMessage: `An error occurred sending the invite to ${adminEmail}`,
      closeOn: "settled",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Send invite to admin"
      description={
        <>
          You will be sending an invite to the admin of this organization. Make
          sure you have the correct email address:{" "}
          <span className="font-medium text-primary">{adminEmail}</span>
        </>
      }
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() =>
        executeAsync({ users: [{ organizationId, adminEmail }] })
      }
      trigger={
        <Button size="icon" variant="outline">
          <Send className="size-4" />
        </Button>
      }
    />
  );
};
