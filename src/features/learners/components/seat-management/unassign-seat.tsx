"use client";

import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { unassignSeatFromLearnerAction } from "@/features/learners/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  learnerName: string;
  seat: {
    id: string;
    course: {
      name: string;
    };
  };
};

export const UnassignSeat = (props: Props) => {
  const { learnerName, seat } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    unassignSeatFromLearnerAction,
    {
      successMessage: "Assignment undone",
      errorMessage: "Failed to undo the assignment",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Undo this assignment?"
      description={
        <>
          <span className="font-semibold text-primary">{learnerName}</span>{" "}
          loses access to{" "}
          <span className="font-semibold">{seat.course.name}</span> and the seat
          is free to assign again.
        </>
      }
      confirmLabel="Undo assignment"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ seatId: seat.id })}
      trigger={
        <Button variant="outline" size="sm">
          Undo
        </Button>
      }
    />
  );
};
