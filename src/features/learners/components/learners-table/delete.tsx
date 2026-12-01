"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteLearnerAction } from "@/features/learners/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import type { Learner } from "./table";

type Props = {
  learner: Learner;
};

export const DeleteLearner = (props: Props) => {
  const { learner } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteLearnerAction,
    {
      successMessage: "Learner deleted successfully",
      errorMessage: "Failed to delete learner",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      stopPropagation
      title="Are you absolutely sure?"
      description={
        <>
          This action cannot be undone. This will delete the learner{" "}
          <span className="font-semibold text-primary">{learner.name}</span>.
          You can only delete a learner if they have not been assigned a seat.
        </>
      }
      confirmLabel="Continue"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ learnerId: learner.id })}
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete learner ${learner.name}`}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={isExecuting}
        >
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
