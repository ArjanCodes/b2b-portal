"use client";

import { deleteUserAction } from "@/features/organizations/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { Trash2Icon } from "lucide-react";

type Props = {
  organizationId: string;
  email: string;
};

export const DeleteUser = (props: Props) => {
  const { organizationId, email } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteUserAction,
    {
      successMessage: "User deleted successfully",
      errorMessage: "An error occurred while deleting the user",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete user"
      description="Are you sure you want to delete this user? This action is irreversible."
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, email })}
      trigger={
        <Button size="icon" variant="destructive">
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
