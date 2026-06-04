"use client";

import { revokeSeatAction } from "@/features/seats/actions";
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
import { Loader2Icon, UserMinus2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  seatId: string;
  courseName: string;
};

export const RevokeSeat = (props: Props) => {
  const { seatId, courseName } = props;

  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(revokeSeatAction, {
    onSuccess: () => {
      toast.success("Seat revoked successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while revoking the seat",
      );
    },
  });

  async function handleClickRevoke() {
    await executeAsync({ seatId });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="outline" title={`Revoke ${courseName}`}>
          <UserMinus2Icon className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke seat</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to revoke access to{" "}
            <strong>{courseName}</strong>? The learner will lose access and the
            seat will become available for reassignment.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="ghost">Cancel</Button>
          </AlertDialogCancel>
          <Button
            onClick={handleClickRevoke}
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
