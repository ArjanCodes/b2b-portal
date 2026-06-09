"use client";

import { Trash2Icon } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { adminDeleteLearnerAction } from "@/features/learners/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  email: string;
};

export const DeleteLearner = (props: Props) => {
  const { email } = props;
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    adminDeleteLearnerAction,
    {
      successMessage: "Learner deleted successfully",
      errorMessage: "An error occurred while deleting the learner",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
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
