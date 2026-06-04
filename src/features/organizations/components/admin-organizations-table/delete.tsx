"use client";

import { deleteOrganizationAction } from "@/features/organizations/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { Trash2Icon } from "lucide-react";

type Props = {
  organizationId: string;
};

export const DeleteOrganization = (props: Props) => {
  const { organizationId } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteOrganizationAction,
    {
      successMessage: "Organization deleted successfully",
      errorMessage: "An error occurred while deleting the organization",
      closeOn: "settled",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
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
