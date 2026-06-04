"use client";

import { adminDeleteLearnerAction } from "@/features/learners/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Loader2Icon, Trash2Icon } from "lucide-react";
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

  async function handleClickDelete() {
    await executeAsync({
      organizationId,
      email,
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="destructive">
          <Trash2Icon className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete learner</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this learner? This action is
            irreversible.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="ghost">Cancel</Button>
          </AlertDialogCancel>
          <Button
            onClick={handleClickDelete}
            variant="destructive"
            disabled={isExecuting}
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Confirm
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
