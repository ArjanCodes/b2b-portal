"use client";

import { unassignSeatFromLearnerAction } from "@/features/learners/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { config } from "@/config";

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

  // Reading the wall clock to decide whether the grace period has elapsed is an
  // intentional render-time check.
  const gracePeriodEnded =
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    // eslint-disable-next-line react-hooks/purity
    Date.now();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    unassignSeatFromLearnerAction,
    {
      successMessage: "Seat unassigned successfully",
      errorMessage: "Failed to unassign seat",
    },
  );

  if (gracePeriodEnded) {
    return null;
  }

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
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
