"use client";

import { unassignSeatFromLearnerAction } from "@/features/learners/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { config } from "@/config";
import { Loader2 } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  seat: {
    id: string;
    course: {
      id: string;
      name: string;
    };
    assignedAt: Date;
  };
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const gracePeriodEnded =
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    Date.now();

  const [removingSeatId, setRemovingSeatId] = useState<string | null>(null);

  const { execute: unassignSeat, isExecuting: isUnassigning } = useAction(
    unassignSeatFromLearnerAction,
    {
      onSuccess: () => {
        toast.success("Seat unassigned successfully");
        setRemovingSeatId(null);
      },
      onError: ({ error }) => {
        toast.error(error.serverError || "Failed to unassign seat");
        setRemovingSeatId(null);
      },
    },
  );

  const handleUnassignSeat = (seatId: string) => {
    setRemovingSeatId(seatId);
    unassignSeat({ seatId });
  };

  if (gracePeriodEnded) {
    return null;
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={isUnassigning && removingSeatId === seat.id}
        >
          {isUnassigning && removingSeatId === seat.id ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          Unassign seat
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will unassign the seat from the
            course{" "}
            <span className="font-semibold text-primary">
              {seat.course.name}
            </span>
            .
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => handleUnassignSeat(seat.id)}
            disabled={gracePeriodEnded}
          >
            {isUnassigning && removingSeatId === seat.id ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : null}
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
