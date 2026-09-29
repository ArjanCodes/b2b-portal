"use client";

import { useRouter } from "next/navigation";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteOrganizationAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const DeleteOrganization = (props: Props) => {
  const { organizationId, organizationName, open, onOpenChange } = props;
  const router = useRouter();

  const { executeAsync, isExecuting } = useConfirmAction(
    deleteOrganizationAction,
    {
      successMessage: "Organization deleted successfully",
      errorMessage: "An error occurred while deleting the organization",
      onSuccess: () => router.push("/admin/organizations"),
      onSettled: () => onOpenChange(false),
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${organizationName}?`}
      description="This permanently deletes the organization with its users and learners. This action is irreversible."
      confirmLabel="Delete"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId })}
    />
  );
};
