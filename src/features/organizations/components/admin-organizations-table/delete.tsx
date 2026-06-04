"use client";

import { deleteOrganizationAction } from "@/features/organizations/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
};

export const DeleteOrganization = (props: Props) => {
  const { organizationId } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(deleteOrganizationAction, {
    onSuccess: () => {
      toast.success("Organization deleted successfully");
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError ||
          "An error occurred while deleting the organization",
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
      title="Delete organization"
      description="Are you sure you want to delete this organization? This action is irreversible."
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId })}
      trigger={
        <Button size="icon" variant="destructive">
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
