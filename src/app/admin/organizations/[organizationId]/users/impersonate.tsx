"use client";

import { impersonateUser } from "@/actions/admin/impersonation";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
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
      toast.success("Impersonating user:" + user);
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
    <Button onClick={handleImpersonation} disabled={isExecuting}>
      {isExecuting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
      Impersonate
    </Button>
  );
};
