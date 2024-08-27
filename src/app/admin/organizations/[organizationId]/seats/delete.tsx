"use client";

import { deleteSeatsAction } from "@/actions/admin/seats";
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
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
  seats: { id: string; productId: string }[];
  onSettled?: () => void;
};

export const DeleteSeats = (props: Props) => {
  const { organizationId, seats } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(deleteSeatsAction, {
    onSuccess: () => {
      toast.success("Seats deleted successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      console.error(error);
      toast.error(
        error.fetchError ||
          error.serverError ||
          "An error occurred while deleting seats",
      );
    },
    onSettled: props.onSettled,
  });

  async function handleClickDelete() {
    await executeAsync({
      organizationId,
      seats,
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">
          <Trash2Icon className="mr-2 size-4" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete seats</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete these seats? If the seats are
            assigned, their Kajabi access will be revoked. This action is
            irreversible.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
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
