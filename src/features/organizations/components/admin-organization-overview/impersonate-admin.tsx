"use client";

import { EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { impersonateUser } from "@/features/auth/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

export const ImpersonateAdmin = (props: { userId: string }) => {
  const { userId } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    impersonateUser,
    {
      successMessage: "Impersonating admin",
      errorMessage: "Failed to impersonate user",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Impersonate admin?"
      description="This opens the customer portal signed in as the admin user. You act on their behalf until you select End impersonation in the banner at the top."
      confirmLabel="Impersonate"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ userId })}
      trigger={
        <Button variant="outline" className="rounded-lg">
          <EyeIcon className="mr-2 size-4 text-muted-foreground" />
          Impersonate admin
        </Button>
      }
    />
  );
};
