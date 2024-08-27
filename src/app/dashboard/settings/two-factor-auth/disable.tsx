"use client";

import { twoFactorDisableAction } from "@/actions/user/two-factor-auth";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export const DisableTFA = () => {
  const { executeAsync, isExecuting } = useAction(twoFactorDisableAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to disable 2FA.",
      );
    },
    onSuccess: () => {
      toast.success("Two factor authentication disabled");
    },
    onSettled: () => {
      router.refresh();
    },
  });
  const router = useRouter();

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
      Disable 2FA
    </Button>
  );
};
