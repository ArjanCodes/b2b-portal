"use client";

import { resendEmailVerificationAction } from "@/actions/auth/verify-email";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

export const ResendVerificationCode = () => {
  const { executeAsync, isExecuting } = useAction(
    resendEmailVerificationAction,
    {
      onSuccess: () => {
        toast.success(
          "Successfully resent verification code! Check your email.",
        );
      },
      onError: ({ error }) => {
        toast.error(
          error.fetchError || error.serverError || "Failed to resend",
        );
      },
    },
  );

  return (
    <Button
      onClick={async () => await executeAsync()}
      disabled={isExecuting}
      className="w-fit"
      variant="outline"
      size="lg"
      type="button"
    >
      {isExecuting ? <Loader2Icon className="mr-2 animate-spin" /> : null}
      Resend verification code
    </Button>
  );
};
