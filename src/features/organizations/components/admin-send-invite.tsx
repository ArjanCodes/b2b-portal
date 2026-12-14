"use client";

import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { activateOrganizationsAndInviteAdminsAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  adminEmail: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const SendInviteToAdmin = (props: Props) => {
  const { organizationId, adminEmail, onOpenChange } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    activateOrganizationsAndInviteAdminsAction,
    {
      successMessage: `Invite sent to ${adminEmail}`,
      errorMessage: `An error occurred sending the invite to ${adminEmail}`,
      closeOn: "settled",
      onSettled: () => onOpenChange?.(false),
    },
  );

  const isControlled = props.open !== undefined;

  return (
    <ConfirmActionDialog
      open={props.open ?? open}
      onOpenChange={onOpenChange ?? setOpen}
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
        isControlled ? undefined : (
          <Button size="icon" variant="outline">
            <Send className="size-4" />
          </Button>
        )
      }
    />
  );
};
