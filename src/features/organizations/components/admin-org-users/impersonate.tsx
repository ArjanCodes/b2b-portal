"use client";

import { Eye } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { impersonateUser } from "@/features/auth/actions";

type Props = {
  userId: string;
  name: string;
};

export const ImpersonateUser = (props: Props) => {
  const { userId, name } = props;

  const { execute, isExecuting } = useAction(impersonateUser, {
    onSuccess: () => {
      toast.success(`Impersonating ${name}`);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to impersonate user");
    },
  });

  return (
    <RowAction
      icon={Eye}
      label="Impersonate"
      ariaLabel={`Impersonate ${name}`}
      disabled={isExecuting}
      onClick={() => execute({ userId })}
    />
  );
};
