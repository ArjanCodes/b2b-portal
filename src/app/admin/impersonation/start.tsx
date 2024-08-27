"use client";

import { impersonateUser } from "@/actions/admin/impersonation";
import { Button } from "@/components/ui/button";
import { Loader2Icon, UserCheck } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

type Props = {
  userId: string;
};

export const StartImpersonation = (props: Props) => {
  const { userId } = props;

  const { executeAsync, isExecuting } = useAction(impersonateUser, {
    onSuccess: () => {
      toast.success("Impersonating user:" + userId);
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to impersonate user",
      );
    },
  });

  const handleImpersonation = async (userId: string) => {
    await executeAsync({
      userId: userId || "",
    });
  };

  return (
    <Button
      onClick={() => handleImpersonation(userId)}
      disabled={isExecuting}
      className="w-fit"
      size="sm"
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <UserCheck className="mr-2 size-4" />
      )}
      Impersonate User
    </Button>
  );
};
