"use client";

import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

import { deleteLearnerAction } from "@/features/learners/actions";
import { Learner } from "./table";

type Props = {
  learner: Learner;
};

export const DeleteLearner = (props: Props) => {
  const { learner } = props;

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(deleteLearnerAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to delete learner");
    },
    onSuccess: () => {
      toast.success("Learner deleted successfully");
      setIsDialogOpen(false);
    },
  });

  return (
    <ConfirmActionDialog
      open={isDialogOpen}
      onOpenChange={setIsDialogOpen}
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
        <Button variant="destructive" size="icon" disabled={isExecuting}>
          <Trash2Icon className="size-4" />
        </Button>
      }
    />
  );
};
