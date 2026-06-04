"use client";

import { sendPasswordResetAction } from "@/features/organizations/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Send } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
  adminEmail: string;
};

export const SendInviteToAdmin = (props: Props) => {
  const { organizationId, adminEmail } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(sendPasswordResetAction, {
    onSuccess: () => {
      toast.success(`Invite sent to ${adminEmail}`);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError ||
          `An error occurred sending the invite to ${adminEmail}`,
      );
    },
    onSettled: () => {
      setIsOpen(false);
    },
  });

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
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
      onConfirm={() => executeAsync({ users: [{ organizationId, adminEmail }] })}
      trigger={
        <Button size="icon" variant="outline">
          <Send className="size-4" />
        </Button>
      }
    />
  );
};
