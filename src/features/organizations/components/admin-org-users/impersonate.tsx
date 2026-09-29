"use client";

import { Eye } from "lucide-react";
import { RowAction } from "@/components/admin/row-action";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { impersonateUser } from "@/features/auth/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  userId: string;
  name: string;
};

export const ImpersonateUser = (props: Props) => {
  const { userId, name } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    impersonateUser,
    {
      successMessage: `Impersonating ${name}`,
      errorMessage: "Failed to impersonate user",
    },
  );

  return (
    <>
      <RowAction
        icon={Eye}
        label="Impersonate"
        ariaLabel={`Impersonate ${name}`}
        onClick={() => setOpen(true)}
      />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={`Impersonate ${name}?`}
        description={`This opens the customer portal signed in as ${name}. You act on their behalf until you select End impersonation in the banner at the top.`}
        confirmLabel="Impersonate"
        confirmVariant="default"
        isExecuting={isExecuting}
        onConfirm={() => executeAsync({ userId })}
      />
    </>
  );
};
