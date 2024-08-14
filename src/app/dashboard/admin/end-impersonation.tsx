"use client";

import { Button } from "@/components/ui/button";

import { XCircle } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { endImpersonation } from "./action";

export const EndImpersonation = () => {
  const { executeAsync } = useAction(endImpersonation);

  const handleEndImpersonation = async () => {
    await executeAsync();
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleEndImpersonation}
      className="rounded-full text-destructive-foreground hover:bg-destructive-foreground/20 hover:text-destructive-foreground dark:hover:bg-destructive-foreground/10"
    >
      <XCircle className="h-4 w-4" />
    </Button>
  );
};
