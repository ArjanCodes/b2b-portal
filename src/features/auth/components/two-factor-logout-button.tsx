"use client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";

export const TwoFactorLogoutButton = (props: { label?: string }) => {
  const { label = "Back to sign in" } = props;
  const { execute, isExecuting } = useAction(logoutAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to sign out");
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
      {label}
    </Button>
  );
};
