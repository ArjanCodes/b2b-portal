"use client";
import { Button } from "@/components/ui/button";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { deleteApiKeyAction } from "../../../../actions/organization/api-key";

export const DeleteApiKey = () => {
  const { isExecuting, executeAsync } = useAction(deleteApiKeyAction, {
    onSuccess: () => {
      toast.success("API Key deleted");
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to delete API Key",
      );
    },
  });

  return (
    <Button
      variant="destructive"
      className="w-full"
      onClick={async () => {
        await executeAsync();
      }}
      disabled={isExecuting}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <Trash2Icon className="mr-2 size-4" />
      )}
      Delete API Key
    </Button>
  );
};
