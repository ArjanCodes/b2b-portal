"use client";

import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { twoFactorDisableAction } from "./actions";

export const DisableTFA = () => {
  const { executeAsync, status } = useAction(twoFactorDisableAction);

  return (
    <Button
      className="w-fit"
      onClick={async () => {
        const result = await executeAsync({});

        if (result?.data?.error) {
          toast.error(result.data.error);
        }
      }}
      disabled={status === "executing"}
    >
      {status === "executing" ? (
        <Loader2Icon className="size-4 animate-spin mr-2" />
      ) : null}
      Disable 2FA
    </Button>
  );
};
