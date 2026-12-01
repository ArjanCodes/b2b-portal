"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { Button } from "@/components/ui/button";
import { twoFactorDisableAction } from "@/features/account/actions";
import { runWithFeedback } from "@/hooks/run-with-feedback";

export const DisableTFA = () => {
  const router = useRouter();
  const { executeAsync, isExecuting } = useAction(twoFactorDisableAction);

  const handleDisable = () =>
    runWithFeedback(() => executeAsync(), {
      successMessage: "Two factor authentication disabled",
      errorMessage: "Failed to disable 2FA.",
      onSettled: () => router.refresh(),
    });

  return (
    <Button
      variant="outline"
      className="w-fit"
      onClick={handleDisable}
      disabled={isExecuting}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Disable 2FA
    </Button>
  );
};
