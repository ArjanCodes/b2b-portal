"use client";

import { impersonateUser } from "@/actions/admin/impersonation";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Loader2, UserCheck } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { TableUser } from "./table";

type Props = {
  user: TableUser;
};

export const ImpersonateUser = (props: Props) => {
  const { user } = props;
  const { executeAsync, isExecuting } = useAction(impersonateUser, {
    onSuccess: () => {
      toast.success("Impersonating user:" + user.name);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to impersonate user");
    },
  });

  const handleImpersonation = async () => {
    await executeAsync({
      userId: user?.id || "",
    });
  };
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={handleImpersonation}
            disabled={isExecuting}
            size="icon"
          >
            {isExecuting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserCheck className="size-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Impersonate user</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
