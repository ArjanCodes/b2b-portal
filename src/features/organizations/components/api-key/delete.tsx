"use client";
import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteApiKeyAction } from "@/features/organizations/actions/api-keys";
import { useConfirmAction } from "@/hooks/use-confirm-action";

export const DeleteApiKey = () => {
  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteApiKeyAction,
    {
      successMessage: "API Key deleted",
      errorMessage: "Failed to delete API Key",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete the API key?"
      description="Every integration that uses this key stops working at once. You cannot undo this. You can generate a new key afterwards."
      confirmLabel="Delete API Key"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync()}
      trigger={
        <Button variant="destructive" className="w-full" disabled={isExecuting}>
          <Trash2Icon className="mr-2 size-4" />
          Delete API Key
        </Button>
      }
    />
  );
};
