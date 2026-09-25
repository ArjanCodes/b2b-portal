"use client";

import { EyeIcon, Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { impersonateUser } from "@/features/auth/actions";

export const ImpersonateAdmin = (props: { userId: string }) => {
  const { userId } = props;

  const { execute, isExecuting } = useAction(impersonateUser, {
    onSuccess: () => {
      toast.success("Impersonating admin");
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to impersonate user");
    },
  });

  return (
    <Button
      variant="outline"
      className="rounded-lg"
      disabled={isExecuting}
      onClick={() => execute({ userId })}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <EyeIcon className="mr-2 size-4 text-muted-foreground" />
      )}
      Impersonate admin
    </Button>
  );
};
