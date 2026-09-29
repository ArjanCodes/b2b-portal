"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteOrganizationAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
};

export const DeleteOrganization = (props: Props) => {
  const { organizationId } = props;
  const router = useRouter();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteOrganizationAction,
    {
      successMessage: "Organization deleted successfully",
      errorMessage: "An error occurred while deleting the organization",
      closeOn: "settled",
      onSuccess: () => router.push("/admin/organizations"),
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
        <Button
          variant="outline"
          className="border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          Delete organization
        </Button>
      }
    />
  );
};
