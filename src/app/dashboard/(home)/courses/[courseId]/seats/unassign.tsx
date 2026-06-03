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
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { unassignSeatAction } from "@/features/seats/actions";
import { config } from "@/config";
import { Seat } from "./table";

type Props = {
  seat: Seat;
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const params = useParams();

  const gracePeriodEnded =
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    Date.now();

  const { executeAsync, isExecuting } = useAction(unassignSeatAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to unassign seat");
    },
    onSuccess: () => {
      toast.success("Seat unassigned successfully");
      setIsDialogOpen(false);
    },
  });

  const handleClickUnassignSeat = async () => {
    await executeAsync({
      seatId: seat.id,
      courseId: params.courseId as string,
    });
  };

  return (
    <AlertDialog open={isDialogOpen}>
      {gracePeriodEnded ? null : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsDialogOpen(true)}
        >
          Unassign seat
        </Button>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will unassign the seat from{" "}
            <span className="font-semibold text-primary">{seat.name}</span> and
            remove their access to the course.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => setIsDialogOpen(false)}
            disabled={isExecuting}
          >
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleClickUnassignSeat}
            disabled={isExecuting || gracePeriodEnded}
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
