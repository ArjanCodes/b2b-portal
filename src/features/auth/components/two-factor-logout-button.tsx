"use client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";

export const TwoFactorLogoutButton = () => {
  const { execute, isExecuting } = useAction(logoutAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to logout");
    },
  });

  return (
    <Button
      variant="link"
      className="text-muted-foreground"
      disabled={isExecuting}
      onClick={() => execute()}
    >
      {isExecuting ? <Loader2Icon className="animate-spin" /> : null}
      Log out
    </Button>
  );
};
