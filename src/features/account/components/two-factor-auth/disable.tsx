"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { twoFactorDisableAction } from "@/features/account/actions";

export const DisableTFA = () => {
  const { executeAsync, isExecuting } = useAction(twoFactorDisableAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to disable 2FA.");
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
      Disable 2FA
    </Button>
  );
};
