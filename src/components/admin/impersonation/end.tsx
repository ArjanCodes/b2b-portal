"use client";

import { endImpersonation } from "@/actions/admin/impersonation";
import { Button } from "@/components/ui/button";
import { Loader2Icon, XCircle } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

export const EndImpersonation = () => {
  const { executeAsync, isExecuting } = useAction(endImpersonation, {
    onSuccess: () => {
      toast.success("Ended impersonation successfully");
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to end impersonation",
      );
    },
  });

  const handleEndImpersonation = async () => {
    await executeAsync();
  };

  return (
    <Button
      variant="ghost"
      onClick={handleEndImpersonation}
      className="text-destructive-foreground hover:bg-destructive-foreground/20 hover:text-destructive-foreground dark:hover:bg-destructive-foreground/10"
      disabled={isExecuting}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <XCircle className="mr-2 size-4" />
      )}
      End impersonation
    </Button>
  );
};
