"use client";

import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { twoFactorEnableAction } from "./actions";

export const EnableTFA = () => {
  const { executeAsync, result, status } = useAction(twoFactorEnableAction);
  return (
    <Button
      className="w-fit"
      onClick={async () => {
        await executeAsync({});

        if (result.data?.error) {
          toast.error(result.data.error);
        }
      }}
      disabled={status === "executing"}
    >
      {status === "executing" ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : null}
      Enable 2FA
    </Button>
  );
};
