"use client";

import { Trash2 } from "lucide-react";
import { RowAction } from "@/components/admin/row-action";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteUserAction } from "@/features/organizations/actions/admin";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  organizationName: string;
  email: string;
  name: string;
};

export const RemoveUser = (props: Props) => {
  const { organizationId, organizationName, email, name } = props;
  const person = name || email;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteUserAction,
    {
      successMessage: "User removed",
      errorMessage: "An error occurred while removing the user",
    },
  );

  return (
    <>
      <RowAction
        icon={Trash2}
        label="Remove"
        ariaLabel={`Remove ${person}`}
        danger
        onClick={() => setOpen(true)}
      />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Remove user"
        description={`Remove ${person} from ${organizationName}? Their learner seats stay assigned.`}
        confirmLabel="Remove"
        isExecuting={isExecuting}
        onConfirm={() => executeAsync({ organizationId, email })}
      />
    </>
  );
};
