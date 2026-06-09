"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteOrganizationAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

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
        // Stop the click from bubbling to the table row's navigation handler.
        <Button
          size="icon"
          variant="destructive"
          onClick={(e) => e.stopPropagation()}
        >
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
