"use client";

import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { twoFactorEnableAction } from "@/features/account/actions";

export const EnableTFA = () => {
  const { executeAsync, isExecuting } = useAction(twoFactorEnableAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to enable 2FA.");
    },
  });
  return (
    <Button
      variant="outline"
      className="w-fit"
      onClick={async () => {
        await executeAsync();
      }}
      disabled={isExecuting}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Enable 2FA
    </Button>
  );
};
