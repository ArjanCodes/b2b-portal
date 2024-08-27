"use client";

import { twoFactorEnableAction } from "@/actions/user/two-factor-auth";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

export const EnableTFA = () => {
  const { executeAsync, isExecuting } = useAction(twoFactorEnableAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to enable 2FA.",
      );
    },
  });
  return (
    <Button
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
