"use client";

import { unassignSeatFromLearnerAction } from "@/features/learners/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { config } from "@/config";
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

  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(unassignSeatFromLearnerAction, {
    onSuccess: () => {
      toast.success("Seat unassigned successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to unassign seat");
    },
  });

  if (gracePeriodEnded) {
    return null;
  }

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      title="Are you absolutely sure?"
      description={
        <>
          This action cannot be undone. This will unassign the seat from the
          course{" "}
          <span className="font-semibold text-primary">{seat.course.name}</span>
          .
        </>
      }
      confirmLabel="Continue"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ seatId: seat.id })}
      trigger={
        <Button variant="outline" size="sm">
          Unassign seat
        </Button>
      }
    />
  );
};
