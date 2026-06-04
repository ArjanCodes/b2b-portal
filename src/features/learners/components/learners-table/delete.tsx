"use client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Loader2Icon, Trash2Icon } from "lucide-react";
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

  const handleClickDeleteLearner = async () => {
    await executeAsync({
      learnerId: learner.id,
    });
  };

  return (
    <AlertDialog open={isDialogOpen}>
      <Button
        variant="destructive"
        size="icon"
        onClick={(e) => {
          e.stopPropagation();
          setIsDialogOpen(true);
        }}
        disabled={isExecuting}
      >
        <Trash2Icon className="size-4" />
      </Button>
      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will delete the learner{" "}
            <span className="font-semibold text-primary">{learner.name}</span>.
            You can only delete a learner if they have not been assigned a seat.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={(e) => {
              e.stopPropagation();
              setIsDialogOpen(false);
            }}
            disabled={isExecuting}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.stopPropagation();
              handleClickDeleteLearner();
            }}
            disabled={isExecuting}
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
