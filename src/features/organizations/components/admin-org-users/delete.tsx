"use client";

import { deleteUserAction } from "@/features/organizations/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
  email: string;
};

export const DeleteUser = (props: Props) => {
  const { organizationId, email } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(deleteUserAction, {
    onSuccess: () => {
      toast.success("User deleted successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while deleting the user",
      );
    },
  });

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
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
