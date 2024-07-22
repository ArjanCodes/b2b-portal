"use client";

import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { twoFactorDisableAction } from "../actions";

export const DisableTFA = () => {
  const { executeAsync, isExecuting } = useAction(twoFactorDisableAction);
  const router = useRouter();

  return (
    <Button
      className="w-fit"
      onClick={async () => {
        const result = await executeAsync({});

        if (result?.serverError) {
          toast.error(result?.serverError);
          return;
        } else {
          toast.success("Two factor authentication disabled");
        }

        router.refresh();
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
