"use client";

import { adminDeleteLearnerAction } from "@/features/learners/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  email: string;
};

export const DeleteLearner = (props: Props) => {
  const { email } = props;
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(adminDeleteLearnerAction, {
    onSuccess: () => {
      toast.success("Learner deleted successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while deleting the learner",
      );
    },
  });

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      title="Delete learner"
      description="Are you sure you want to delete this learner? This action is irreversible."
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, email })}
      trigger={
        <Button size="icon" variant="destructive">
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
